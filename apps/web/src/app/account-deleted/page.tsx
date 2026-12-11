import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Account deleted", robots: { index: false, follow: false } };

export default function Page() {
  return (
    <div className="mx-auto max-w-xl space-y-4 text-center">
      <h1 className="text-3xl font-bold tracking-tight">Your account has been deleted</h1>
      <p className="text-muted">
        Your profile, progress, bookmarks and certificate links are gone, and any certificate link you shared no longer works. You can keep learning without an account at any time.
      </p>
      <Link href="/" className="inline-flex min-h-11 items-center rounded-lg bg-accent px-6 font-semibold text-accent-fg hover:opacity-90">
        Back to home
      </Link>
    </div>
  );
}
