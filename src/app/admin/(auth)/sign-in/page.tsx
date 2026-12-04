import type { Metadata } from "next";
import { redirect } from "next/navigation";

import BrandMark from "@/components/brand/BrandMark";
import { GoogleSignInButton } from "@/features/auth/GoogleSignInButton";
import { getSessionUser } from "@/server/auth/session";

export const metadata: Metadata = { title: "Sign in" };
export const dynamic = "force-dynamic";

export default async function AdminSignInPage({
  searchParams,
}: PageProps<"/admin/sign-in">) {
  const { error } = await searchParams;
  const user = await getSessionUser();
  if (user?.isAdmin) redirect("/admin");

  const forbidden = error === "forbidden" || (user && !user.isAdmin);

  return (
    <main className="grid min-h-dvh place-items-center bg-bg px-4">
      <div className="w-full max-w-sm rounded-[16px] border border-border bg-surface p-8">
        <BrandMark size={40} className="text-text" />
        <h1 className="mt-6 font-display text-[26px] font-semibold tracking-[-0.6px] text-text">
          Portfolio Admin
        </h1>
        <p className="mt-2 text-[14px] leading-[1.55] text-text-2">
          Sign in with a Google account listed in{" "}
          <code className="font-mono text-[12px] text-text">ADMIN_EMAILS</code>.
        </p>
        {forbidden && (
          <p
            role="alert"
            className="mt-4 rounded-[10px] border border-accent/40 bg-accent-soft px-3 py-2 text-[13px] text-text"
          >
            {user?.email ?? "That account"} is not allowed into the admin.
          </p>
        )}
        <GoogleSignInButton callbackURL="/admin" className="mt-6 w-full" />
      </div>
    </main>
  );
}
