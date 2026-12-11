import { apiJson } from "./api";
import type { AuthClient } from "./auth-client";

export const TERMS_VERSION = "2026-12";
export const MIN_AGE = 13;

export const EDUCATION_LEVELS = [
  { id: "HIGH_SCHOOL", label: "High school" },
  { id: "DIPLOMA", label: "Diploma" },
  { id: "BACHELORS", label: "Bachelor's degree" },
  { id: "MASTERS", label: "Master's degree" },
  { id: "PHD", label: "PhD" },
  { id: "OTHER", label: "Other" },
] as const;

export type ScoreKind = "CGPA" | "PERCENTAGE";

/** What the API returns. Fields the learner never gave are missing. */
export interface ProfileView {
  email: string;
  fullName: string;
  educationLevel?: string;
  college?: string;
  branch?: string;
  dateOfBirth?: string;
  graduationYear?: number;
  scoreKind?: ScoreKind;
  score?: number;
  termsVersion?: string;
  termsAcceptedAt?: string;
}

/** The form's working copy: everything is text until it is sent. */
export interface ProfileDraft {
  fullName: string;
  educationLevel: string;
  college: string;
  branch: string;
  dateOfBirth: string;
  graduationYear: string;
  scoreKind: "" | ScoreKind;
  score: string;
}

export const EMPTY_DRAFT: ProfileDraft = {
  fullName: "",
  educationLevel: "",
  college: "",
  branch: "",
  dateOfBirth: "",
  graduationYear: "",
  scoreKind: "",
  score: "",
};

export function toDraft(p: ProfileView): ProfileDraft {
  return {
    fullName: p.fullName,
    educationLevel: p.educationLevel ?? "",
    college: p.college ?? "",
    branch: p.branch ?? "",
    dateOfBirth: p.dateOfBirth ?? "",
    graduationYear: p.graduationYear === undefined ? "" : String(p.graduationYear),
    scoreKind: p.scoreKind ?? "",
    score: p.score === undefined ? "" : String(p.score),
  };
}

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Latest birth date that is old enough (used as the date input's max). */
export function latestBirthDate(now: Date): string {
  return iso(new Date(now.getFullYear() - MIN_AGE, now.getMonth(), now.getDate()));
}

/** The same rules the server applies, so most mistakes are caught before anything is sent. Keys match the API's field names. */
export function validateDraft(d: ProfileDraft, now: Date): Record<string, string> {
  const errors: Record<string, string> = {};
  if (d.college.trim().length > 120) errors.college = "College name can be up to 120 characters.";
  if (d.branch.trim().length > 80) errors.branch = "Branch can be up to 80 characters.";
  if (d.dateOfBirth) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d.dateOfBirth) || Number.isNaN(Date.parse(d.dateOfBirth))) errors.dateOfBirth = "Enter a date like 2003-05-21.";
    else if (d.dateOfBirth < "1940-01-01" || d.dateOfBirth > latestBirthDate(now)) errors.dateOfBirth = `You must be at least ${MIN_AGE} years old to use AlgoMigo.`;
  }
  if (d.graduationYear) {
    const y = Number(d.graduationYear);
    const max = now.getFullYear() + 8;
    if (!/^\d{4}$/.test(d.graduationYear) || y < 1980 || y > max) errors.graduationYear = `Enter a year between 1980 and ${max}.`;
  }
  if (!d.scoreKind !== !d.score.trim()) {
    errors.score = "Give both the kind (CGPA or percentage) and the score, or neither.";
  } else if (d.scoreKind) {
    const n = Number(d.score);
    const max = d.scoreKind === "CGPA" ? 10 : 100;
    if (!Number.isFinite(n) || n < 0 || n > max) errors.score = d.scoreKind === "CGPA" ? "CGPA must be between 0 and 10." : "Percentage must be between 0 and 100.";
  }
  return errors;
}

/** The request body for PUT /me/profile. Blank fields are sent as absent, which clears them. */
export function toBody(d: ProfileDraft, acceptedTerms?: boolean) {
  const t = (s: string) => (s.trim() === "" ? undefined : s.trim());
  return {
    fullName: t(d.fullName),
    educationLevel: t(d.educationLevel),
    college: t(d.college),
    branch: t(d.branch),
    dateOfBirth: t(d.dateOfBirth),
    graduationYear: d.graduationYear.trim() === "" ? undefined : Number(d.graduationYear),
    scoreKind: d.scoreKind === "" ? undefined : d.scoreKind,
    score: d.score.trim() === "" ? undefined : Number(d.score),
    ...(acceptedTerms === undefined ? {} : { acceptedTerms }),
  };
}

export function educationLabel(id: string | undefined): string {
  return EDUCATION_LEVELS.find((l) => l.id === id)?.label ?? "";
}

export function scoreLabel(p: Pick<ProfileView, "scoreKind" | "score">): string {
  if (p.scoreKind === undefined || p.score === undefined) return "";
  return p.scoreKind === "CGPA" ? `${p.score.toFixed(2)} CGPA` : `${p.score.toFixed(2)}%`;
}

/** Up to two capital letters for the avatar: "Grace Hopper" -> "GH". */
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = Array.from(parts[0]!)[0] ?? "?";
  const last = parts.length > 1 ? (Array.from(parts[parts.length - 1]!)[0] ?? "") : "";
  return (first + last).toUpperCase();
}

/** How much of the optional profile is filled in, as a whole percent. */
export function completeness(p: ProfileView): number {
  const have = [p.educationLevel, p.college, p.branch, p.dateOfBirth, p.graduationYear, p.score].filter((v) => v !== undefined && v !== "").length;
  return Math.round((have / 6) * 100);
}

type Requester = Pick<AuthClient, "request">;

export const getProfile = (c: Requester) => c.request<ProfileView>("/api/v1/me/profile");

export const saveProfile = (c: Requester, d: ProfileDraft, acceptedTerms?: boolean) =>
  c.request<ProfileView>("/api/v1/me/profile", { method: "PUT", body: toBody(d, acceptedTerms) });

// ---- public certificate links ----

export interface ShareView {
  token: string;
  kind: "JOURNEY" | "PATH";
  ref: string;
  title: string;
  details: string[];
  completedOn: string;
  showName: boolean;
}

export interface PublishInput {
  kind: "JOURNEY" | "PATH";
  ref: string;
  title: string;
  details: string[];
  completedOn: string;
  showName: boolean;
  steps?: string[];
}

export const JOURNEY_REF = "story-journey";

export const listShares = async (c: Requester): Promise<ShareView[]> => (await c.request<{ shares?: ShareView[] }>("/api/v1/me/certificates")).shares ?? [];

export const publishShare = (c: Requester, input: PublishInput) => c.request<ShareView>("/api/v1/me/certificates", { method: "PUT", body: input });

export const revokeShare = (c: Requester, token: string) => c.request(`/api/v1/me/certificates/${encodeURIComponent(token)}`, { method: "DELETE" });

export interface PublicCertificate {
  kind: "JOURNEY" | "PATH";
  title: string;
  details: string[];
  completedOn: string;
  name?: string;
}

export const getPublicCertificate = (token: string) =>
  apiJson<PublicCertificate>(`/api/v1/public/certificates/${encodeURIComponent(token)}`, { retries: 2 });

const TOKEN = /^[A-Za-z0-9_-]{22}$/;
export const isToken = (s: string | null | undefined): s is string => !!s && TOKEN.test(s);

export function shareUrl(origin: string, token: string): string {
  return `${origin}/shared-certificate?c=${encodeURIComponent(token)}`;
}
