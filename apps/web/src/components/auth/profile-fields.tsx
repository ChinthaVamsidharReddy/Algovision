"use client";

import { EDUCATION_LEVELS, latestBirthDate, type ProfileDraft } from "@/lib/profile";
import { Field, SelectField, type FieldErrors } from "./form-parts";

/** The optional study details, shared by the sign-up form and the profile page. */
export function ProfileFields({
  draft,
  onChange,
  errors,
  now,
}: {
  draft: ProfileDraft;
  onChange: (next: ProfileDraft) => void;
  errors: FieldErrors;
  now: Date;
}) {
  const set = <K extends keyof ProfileDraft>(key: K, value: ProfileDraft[K]) => onChange({ ...draft, [key]: value });
  return (
    <div className="space-y-4">
      <SelectField
        label="Education level"
        name="educationLevel"
        value={draft.educationLevel}
        onChange={(v) => set("educationLevel", v)}
        options={EDUCATION_LEVELS}
        placeholder="Choose (optional)"
        error={errors.educationLevel}
      />
      <Field label="College or school" name="college" autoComplete="organization" maxLength={120} value={draft.college} onChange={(e) => set("college", e.target.value)} error={errors.college} />
      <Field label="Branch or course" name="branch" maxLength={80} value={draft.branch} onChange={(e) => set("branch", e.target.value)} error={errors.branch} hint="For example Computer Science." />
      <Field
        label="Date of birth"
        type="date"
        name="dateOfBirth"
        autoComplete="bday"
        min="1940-01-01"
        max={latestBirthDate(now)}
        value={draft.dateOfBirth}
        onChange={(e) => set("dateOfBirth", e.target.value)}
        error={errors.dateOfBirth}
        hint="Private. Never shown on certificates or public pages."
      />
      <Field
        label="Graduation year"
        type="number"
        inputMode="numeric"
        name="graduationYear"
        min={1980}
        max={now.getFullYear() + 8}
        value={draft.graduationYear}
        onChange={(e) => set("graduationYear", e.target.value)}
        error={errors.graduationYear}
      />
      <fieldset className="space-y-2">
        <legend className="text-sm font-semibold">Result</legend>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <SelectField
            label="Kind of result"
            name="scoreKind"
            value={draft.scoreKind}
            onChange={(v) => set("scoreKind", v === "CGPA" || v === "PERCENTAGE" ? v : "")}
            options={[
              { id: "CGPA", label: "CGPA (out of 10)" },
              { id: "PERCENTAGE", label: "Percentage" },
            ]}
            placeholder="Choose (optional)"
            error={errors.scoreKind}
          />
          <Field
            label={draft.scoreKind === "PERCENTAGE" ? "Percentage" : "CGPA"}
            type="number"
            inputMode="decimal"
            name="score"
            step="0.01"
            min={0}
            max={draft.scoreKind === "PERCENTAGE" ? 100 : 10}
            value={draft.score}
            onChange={(e) => set("score", e.target.value)}
            error={errors.score}
          />
        </div>
      </fieldset>
    </div>
  );
}
