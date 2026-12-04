import { getCloudflareContext } from "@opennextjs/cloudflare";
import { NextResponse } from "next/server";
import { z } from "zod";

import { logActivity } from "@/server/activity";
import { getDb, schema } from "@/server/db";
import { renderEmail, sendEmail } from "@/server/integrations/email";
import { clientIp, rateLimit, verifyTurnstile } from "@/server/security";
import { getSetting } from "@/server/settings";

const ContactInput = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.email().max(160),
  subject: z.string().trim().max(120).optional(),
  message: z.string().trim().min(10).max(4000),
  token: z.string().optional(),
  // Honeypot: real visitors never fill this.
  website: z.string().max(0).optional(),
});

export const POST = async (request: Request) => {
  const ip = clientIp(request);
  if (!(await rateLimit("CONTACT_LIMITER", `contact:${ip}`))) {
    return NextResponse.json({ error: "rate_limited" }, { status: 429 });
  }

  const parsed = ContactInput.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid", issues: z.flattenError(parsed.error).fieldErrors }, { status: 400 });
  }
  const { name, email, message, token } = parsed.data;
  const subject = parsed.data.subject || message.split(/\s+/).slice(0, 6).join(" ");

  if (!(await verifyTurnstile(token, ip))) {
    return NextResponse.json({ error: "captcha" }, { status: 403 });
  }

  const [row] = await getDb()
    .insert(schema.inboxMessages)
    .values({ name, email: email.toLowerCase(), subject, message })
    .returning({ id: schema.inboxMessages.id });

  const { env, ctx } = getCloudflareContext();
  const profile = await getSetting("profile");
  ctx.waitUntil(
    Promise.all([
      logActivity(name, "Contact form", subject),
      sendEmail({
        to: profile.email,
        replyTo: email,
        fromName: `${name} via portfolio`,
        subject: `Contact: ${subject}`,
        text: `${name} <${email}> wrote:\n\n${message}\n\nReply directly to this email or open ${env.SITE_URL}/admin/inbox`,
        html: renderEmail({
          heading: "New message from your portfolio",
          intro: "Someone used the contact form. Reply to this email to answer them directly.",
          meta: [
            ["Name", name],
            ["Email", email],
            ["Subject", subject],
          ],
          quote: message,
          cta: { label: "Open inbox", href: `${env.SITE_URL}/admin/inbox?id=${row.id}` },
        }),
      }),
    ]),
  );

  return NextResponse.json({ ok: true });
};
