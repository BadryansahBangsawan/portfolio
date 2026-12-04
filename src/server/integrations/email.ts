import "server-only";

import { getCloudflareContext } from "@opennextjs/cloudflare";

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Escapes and keeps line breaks. */
const paragraphs = (value: string) => escapeHtml(value).replace(/\r?\n/g, "<br>");

/**
 * Minimal branded HTML email. Every dynamic value is escaped here, so callers
 * pass plain text only.
 */
export const renderEmail = ({
  heading,
  intro,
  quote,
  meta = [],
  cta,
}: {
  heading: string;
  intro: string;
  quote?: string;
  meta?: [string, string][];
  cta?: { label: string; href: string };
}) => `<!doctype html><html><body style="margin:0;background:#f5f4f0;font-family:Inter,Segoe UI,Helvetica,Arial,sans-serif;color:#111113">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" style="max-width:560px;background:#ffffff;border:1px solid #dedbd3;border-radius:16px;overflow:hidden">
<tr><td style="padding:28px 32px;border-bottom:1px solid #dedbd3">
<span style="display:inline-block;width:10px;height:10px;border-radius:3px;background:#f04a0e;margin-right:8px"></span>
<span style="font-family:JetBrains Mono,Menlo,monospace;font-size:12px;letter-spacing:1px;color:#4f4f57">BADRYANSAHBANGSAWAN.MY.ID</span>
</td></tr>
<tr><td style="padding:32px">
<h1 style="margin:0 0 12px;font-size:22px;line-height:1.3">${escapeHtml(heading)}</h1>
<p style="margin:0 0 20px;font-size:15px;line-height:1.6;color:#4f4f57">${paragraphs(intro)}</p>
${meta.length ? `<table role="presentation" style="margin:0 0 20px;font-size:14px">${meta
  .map(([k, v]) => `<tr><td style="padding:2px 16px 2px 0;color:#86868e;font-family:JetBrains Mono,Menlo,monospace;font-size:12px">${escapeHtml(k)}</td><td style="padding:2px 0">${escapeHtml(v)}</td></tr>`)
  .join("")}</table>` : ""}
${quote ? `<div style="margin:0 0 24px;padding:16px 18px;border-left:3px solid #f04a0e;background:#f5f4f0;border-radius:8px;font-size:15px;line-height:1.6">${paragraphs(quote)}</div>` : ""}
${cta ? `<a href="${escapeHtml(cta.href)}" style="display:inline-block;padding:12px 20px;border-radius:999px;background:#f04a0e;color:#ffffff;text-decoration:none;font-weight:600;font-size:14px">${escapeHtml(cta.label)}</a>` : ""}
</td></tr></table>
<p style="margin:16px 0 0;font-family:JetBrains Mono,Menlo,monospace;font-size:11px;color:#86868e">Badryansah Bangsawan · Serui, Papua, Indonesia</p>
</td></tr></table></body></html>`;

/** Sends through Cloudflare Email Service. Returns false instead of throwing. */
export const sendEmail = async (message: {
  to: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
  fromName?: string;
}) => {
  const { env } = getCloudflareContext();
  try {
    await env.EMAIL.send({
      from: { email: env.EMAIL_FROM, name: message.fromName ?? "Badryansah Bangsawan" },
      to: message.to,
      subject: message.subject.replace(/[\r\n]+/g, " ").slice(0, 200),
      html: message.html,
      text: message.text,
      replyTo: message.replyTo,
    });
    return true;
  } catch (error) {
    console.error("[email] send failed", error);
    return false;
  }
};
