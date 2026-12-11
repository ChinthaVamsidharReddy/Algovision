"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { safeNext } from "@/lib/auth-client";
import { completeness, educationLabel, getProfile, initials, saveProfile, scoreLabel, toDraft, validateDraft, type ProfileDraft, type ProfileView } from "@/lib/profile";
import { useAuthClient } from "../auth/auth-provider";
import { CheckboxField, Field, FormMessage, SubmitButton, describeError, type FieldErrors } from "../auth/form-parts";
import { ProfileFields } from "../auth/profile-fields";
import { RequireAuth } from "../auth/require-auth";

export function ProfilePage() {
  return (
    <RequireAuth returnTo="/profile" what="your profile">
      <Inner />
    </RequireAuth>
  );
}

function Inner() {
  const client = useAuthClient();
  const router = useRouter();
  const params = useSearchParams();
  const finishing = params.get("finish") === "1";
  const next = safeNext(params.get("next"));
  const [profile, setProfile] = useState<ProfileView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(finishing);
  const [saved, setSaved] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    try {
      setProfile(await getProfile(client));
    } catch (e) {
      setError(describeError(e).form ?? "Could not load your profile.");
    }
  }, [client]);
  useEffect(() => void load(), [load]);

  if (error) {
    return (
      <div role="alert" className="space-y-3 rounded-xl border border-danger p-5">
        <p className="font-medium text-danger">{error}</p>
        <button type="button" onClick={() => void load()} className="min-h-11 rounded-lg bg-accent px-5 font-semibold text-accent-fg">
          Try again
        </button>
      </div>
    );
  }
  if (!profile) {
    return (
      <div role="status" aria-live="polite" className="space-y-3">
        <div className="h-24 animate-pulse rounded-xl bg-surface-2" />
        <div className="h-48 animate-pulse rounded-xl bg-surface-2" />
        <span className="sr-only">Loading your profile…</span>
      </div>
    );
  }
  const needsTerms = !profile.termsAcceptedAt;
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-3xl font-bold tracking-tight">My profile</h1>
      {finishing && !saved && (
        <FormMessage tone="success">Your account is ready. Add your study details below to finish setting up, or skip this for now.</FormMessage>
      )}
      {saved && <FormMessage tone="success">Profile saved.</FormMessage>}
      {editing ? (
        <EditForm
          profile={profile}
          needsTerms={needsTerms}
          onCancel={() => (finishing ? router.replace(next) : setEditing(false))}
          onSaved={(p) => {
            client.updateName(p.fullName);
            setProfile(p);
            setSaved(true);
            if (finishing) router.replace(next);
            else setEditing(false);
          }}
        />
      ) : (
        <Summary profile={profile} onEdit={() => (setSaved(false), setEditing(true))} />
      )}
    </div>
  );
}

function Summary({ profile, onEdit }: { profile: ProfileView; onEdit: () => void }) {
  const rows: Array<[string, string]> = [
    ["Education level", educationLabel(profile.educationLevel)],
    ["College or school", profile.college ?? ""],
    ["Branch or course", profile.branch ?? ""],
    ["Date of birth", profile.dateOfBirth ?? ""],
    ["Graduation year", profile.graduationYear === undefined ? "" : String(profile.graduationYear)],
    ["Result", scoreLabel(profile)],
  ];
  const pct = completeness(profile);
  return (
    <div className="space-y-5">
      <section className="flex items-center gap-4 rounded-xl border border-border bg-surface p-5">
        <span aria-hidden="true" className="grid size-16 shrink-0 place-items-center rounded-full bg-accent text-xl font-bold text-accent-fg">
          {initials(profile.fullName)}
        </span>
        <div className="min-w-0">
          <p data-testid="profile-name" className="truncate text-xl font-bold">
            {profile.fullName}
          </p>
          <p data-testid="profile-email" className="truncate text-muted">
            {profile.email}
          </p>
        </div>
      </section>
      <section aria-labelledby="details" className="space-y-3 rounded-xl border border-border bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="details" className="text-lg font-bold">
            Study details
          </h2>
          <span className="text-sm text-muted" data-testid="profile-complete">
            {pct}% complete
          </span>
        </div>
        <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
          {rows.map(([label, value]) => (
            <div key={label}>
              <dt className="text-sm text-muted">{label}</dt>
              <dd className="font-medium">{value || <span className="font-normal text-muted">Not added</span>}</dd>
            </div>
          ))}
        </dl>
        <p className="text-xs text-muted">Only you can see these details. They never appear on certificates or public links.</p>
        <button type="button" onClick={onEdit} data-testid="profile-edit" className="min-h-11 rounded-lg bg-accent px-5 font-semibold text-accent-fg hover:opacity-90">
          Edit profile
        </button>
      </section>
      <p className="text-sm text-muted">
        Terms accepted {profile.termsAcceptedAt ? `on ${new Date(profile.termsAcceptedAt).toLocaleDateString("en", { year: "numeric", month: "long", day: "numeric" })}` : "— not yet"}.{" "}
        <Link href="/terms" className="font-medium text-accent underline">
          Read the terms
        </Link>
        . <Link href="/settings" className="font-medium text-accent underline">Settings</Link>
      </p>
    </div>
  );
}

function EditForm({ profile, needsTerms, onCancel, onSaved }: { profile: ProfileView; needsTerms: boolean; onCancel: () => void; onSaved: (p: ProfileView) => void }) {
  const client = useAuthClient();
  const [draft, setDraft] = useState<ProfileDraft>(() => toDraft(profile));
  const [terms, setTerms] = useState(false);
  const [fields, setFields] = useState<FieldErrors>({});
  const [form, setForm] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    const local: Record<string, string> = validateDraft(draft, new Date());
    if (!draft.fullName.trim()) local.fullName = "Enter your name.";
    if (needsTerms && !terms) local.acceptedTerms = "Please accept the terms to continue.";
    setFields(local);
    setForm(null);
    if (Object.keys(local).length > 0) return;
    setBusy(true);
    try {
      onSaved(await saveProfile(client, draft, needsTerms ? true : undefined));
    } catch (error) {
      const d = describeError(error);
      setFields(d.fields);
      setForm(d.form);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4 rounded-xl border border-border bg-surface p-5" aria-label="Edit profile">
      <Field label="Name" name="fullName" autoComplete="name" maxLength={120} value={draft.fullName} onChange={(e) => setDraft({ ...draft, fullName: e.target.value })} error={fields.fullName} />
      <p className="text-sm text-muted">Email: {profile.email} (cannot be changed here)</p>
      <ProfileFields draft={draft} onChange={setDraft} errors={fields} now={new Date()} />
      {needsTerms && (
        <CheckboxField checked={terms} onChange={setTerms} error={fields.acceptedTerms} name="acceptedTerms">
          I have read and accept the{" "}
          <Link href="/terms" target="_blank" className="font-medium text-accent underline">
            terms and privacy notice
          </Link>
          .
        </CheckboxField>
      )}
      {form && <FormMessage tone="error">{form}</FormMessage>}
      <div className="flex flex-wrap gap-3">
        <div className="min-w-40 flex-1">
          <SubmitButton busy={busy}>Save profile</SubmitButton>
        </div>
        <button type="button" onClick={onCancel} className="min-h-11 rounded-lg border border-border px-5 font-semibold hover:bg-surface-2">
          Cancel
        </button>
      </div>
    </form>
  );
}
