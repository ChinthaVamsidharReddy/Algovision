import type { Metadata } from "next";
import Link from "next/link";
import { brand } from "../../../brand.config";
import { TERMS_VERSION } from "@/lib/profile";

export const metadata: Metadata = {
  title: "Terms and privacy",
  description: `The terms of use and privacy notice for ${brand.name}.`,
};

export default function Page() {
  return (
    <article className="mx-auto max-w-2xl space-y-6 leading-relaxed">
      <header className="space-y-1">
        <h1 className="text-3xl font-bold tracking-tight">Terms and privacy</h1>
        <p className="text-sm text-muted">Version {TERMS_VERSION}. Written in plain language.</p>
      </header>
      <section className="space-y-2">
        <h2 className="text-xl font-bold">Using {brand.name}</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>{brand.name} is a free learning site for data structures and algorithms. Use it for learning, and be kind to other people and to the service.</li>
          <li>You must be at least 13 years old to create an account.</li>
          <li>Keep your password private. You are responsible for what happens on your account.</li>
          <li>Do not try to break, overload or misuse the service. Do not post anything unlawful or harmful in notes or profile fields.</li>
          <li>The service is provided as it is, without promises that it is always available or error free. Free hosting means it may be slow to wake up.</li>
        </ul>
      </section>
      <section className="space-y-2">
        <h2 className="text-xl font-bold">Certificates</h2>
        <p>
          Certificates and share cards record your study on {brand.name} only. They are not an official or accredited qualification. A public certificate
          link is created only when you choose to; anyone who has the link can see it until you stop sharing.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="text-xl font-bold">What we keep</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>Your name, email and a hashed password (we never store the password itself).</li>
          <li>Optional study details you add: education level, college, branch, date of birth, graduation year, and a CGPA or percentage.</li>
          <li>Your learning progress: algorithms completed, bookmarks, stories watched and quizzes passed.</li>
        </ul>
        <p>We use this to run your account, save your progress across devices and show your own profile and certificates. We do not sell your data and we do not show advertising.</p>
      </section>
      <section className="space-y-2">
        <h2 className="text-xl font-bold">What other people can see</h2>
        <p>
          Nothing, unless you publish a certificate link. A public link shows the certificate title, what you completed, the date and, only if you tick the
          box, your name. It never shows your email, date of birth, college, branch or results.
        </p>
      </section>
      <section className="space-y-2">
        <h2 className="text-xl font-bold">Your choices</h2>
        <ul className="list-disc space-y-1 pl-5">
          <li>All study details are optional. You can change or clear any of them on your <Link href="/profile" className="font-medium text-accent underline">profile</Link> at any time.</li>
          <li>You can stop sharing a certificate at any time from its certificate page; the link stops working straight away.</li>
          <li>You can delete your account yourself from <Link href="/settings" className="font-medium text-accent underline">Settings</Link>. It removes your profile, progress, bookmarks and certificate links for good, and cannot be undone.</li>
          <li>Your theme, story view and language choices are kept only in your browser.</li>
        </ul>
        {brand.contactEmail ? (
          <p>
            For anything else, write to <a className="font-medium text-accent underline" href={`mailto:${brand.contactEmail}`}>{brand.contactEmail}</a>.
          </p>
        ) : null}
      </section>
      <p className="text-sm text-muted">We may update these terms; the version above changes when we do, and you will be asked to accept important changes.</p>
    </article>
  );
}
