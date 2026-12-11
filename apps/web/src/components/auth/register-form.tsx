"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { safeNext } from "@/lib/auth-client";
import { EMPTY_DRAFT, saveProfile, validateDraft, type ProfileDraft } from "@/lib/profile";
import { useAuthClient } from "./auth-provider";
import { AuthCard, CheckboxField, Field, FormMessage, SubmitButton, describeError, type FieldErrors } from "./form-parts";
import { ProfileFields } from "./profile-fields";

export function RegisterForm() {
  const client = useAuthClient();
  const router = useRouter();
  const next = safeNext(useSearchParams().get("next"));
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [draft, setDraft] = useState<ProfileDraft>(EMPTY_DRAFT);
  const [terms, setTerms] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fields, setFields] = useState<FieldErrors>({});
  const [form, setForm] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    const local: Record<string, string> = validateDraft(draft, new Date());
    if (!fullName.trim()) local.fullName = "Enter your name.";
    if (!email.trim()) local.email = "Enter your email.";
    if (password.length < 10) local.password = "Use at least 10 characters.";
    if (!terms) local.acceptedTerms = "Please accept the terms to create your account.";
    setFields(local);
    setForm(null);
    if (Object.keys(local).length > 0) return;
    setBusy(true);
    try {
      await client.register(email, password, fullName);
    } catch (error) {
      const d = describeError(error);
      setFields(d.fields);
      setForm(d.form);
      setBusy(false);
      return;
    }
    // The account exists now. Saving the study details is a second step: if it fails the learner can finish it on the profile page.
    try {
      await saveProfile(client, { ...draft, fullName }, true);
      router.replace(next);
    } catch {
      router.replace(`/profile?finish=1&next=${encodeURIComponent(next)}`);
    }
  }

  return (
    <AuthCard title="Create your account" intro="Free. Your progress and bookmarks are saved to your account.">
      <form onSubmit={submit} noValidate className="space-y-4">
        <Field label="Name" name="fullName" autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} error={fields.fullName} />
        <Field label="Email" type="email" name="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} error={fields.email} />
        <Field
          label="Password"
          type="password"
          name="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={fields.password}
          hint="At least 10 characters. Avoid common passwords and your email name."
        />
        <section aria-labelledby="studies" className="space-y-4 rounded-lg border border-border p-4">
          <div className="space-y-1">
            <h2 id="studies" className="font-semibold">
              About your studies <span className="font-normal text-muted">(optional)</span>
            </h2>
            <p className="text-sm text-muted">Helps us tailor your learning. You can change or remove any of it later on your profile.</p>
          </div>
          <ProfileFields draft={draft} onChange={setDraft} errors={fields} now={new Date()} />
        </section>
        <CheckboxField checked={terms} onChange={setTerms} error={fields.acceptedTerms} name="acceptedTerms">
          I have read and accept the{" "}
          <Link href="/terms" target="_blank" className="font-medium text-accent underline">
            terms and privacy notice
          </Link>
          .
        </CheckboxField>
        {form && <FormMessage tone="error">{form}</FormMessage>}
        <SubmitButton busy={busy}>Create account</SubmitButton>
      </form>
      <p className="text-sm">
        Already registered?{" "}
        <Link href={next === "/dashboard" ? "/login" : `/login?next=${encodeURIComponent(next)}`} className="font-medium text-accent underline">
          Sign in
        </Link>
      </p>
    </AuthCard>
  );
}
