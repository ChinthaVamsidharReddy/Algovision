import type { Metadata } from "next";
import { Suspense } from "react";
import { ProfilePage } from "@/components/profile/profile-page";

export const metadata: Metadata = { title: "My profile", robots: { index: false } };

export default function Page() {
  return (
    <Suspense fallback={<p role="status" className="text-center text-muted">Loading…</p>}>
      <ProfilePage />
    </Suspense>
  );
}
