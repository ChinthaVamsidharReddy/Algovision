import type { Metadata } from "next";
import { Suspense } from "react";
import { SharedCertificate } from "@/components/shared-certificate";

// The link carries a secret token, so it is kept out of search results and out of the Referer header.
export const metadata: Metadata = { title: "Shared certificate", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default function Page() {
  return (
    <Suspense fallback={<p role="status" className="text-center text-muted">Loading…</p>}>
      <SharedCertificate />
    </Suspense>
  );
}
