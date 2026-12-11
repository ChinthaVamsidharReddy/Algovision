/**
 * A tiny in-memory stand-in for the Spring Boot API, implementing the same HTTP contract (auth, catalog-free
 * learning endpoints, password reset, the Origin + X-AlgoVision-Client check, refresh-token rotation with reuse
 * detection). It lets the web app be exercised end to end where the real API cannot run (no Maven or Docker).
 * It is NOT the real backend and proves nothing about it.
 *
 *   node e2e/stub-api.mjs [port]      (default 8099)
 * Build the web app with API_INTERNAL_URL=http://127.0.0.1:8099 so /api/* is proxied here.
 * Reset links are printed to the console, like the real console mailer.
 */
import { createServer } from "node:http";
import { randomBytes, randomUUID, createHash } from "node:crypto";

const port = Number(process.argv[2] ?? 8099);
const ALLOWED = new Set(["http://localhost:3100", "http://127.0.0.1:3100", "http://localhost:3000", "http://127.0.0.1:3000"]);
// The real API knows every catalog algorithm; the stub knows a few, or all of them when STUB_ALL_SLUGS=1 (engagement E2E).
const ALL = process.env.STUB_ALL_SLUGS === "1";
const KNOWN = new Set(["linked-list-insert-head", "linear-search", "binary-search", "bubble-sort", "stack-push-pop", "queue-enqueue-dequeue", "binary-tree-inorder", "selection-sort", "insertion-sort", "linked-list-insert-tail"]);
const SLUGS = { has: (slug) => ALL ? /^[a-z0-9-]+$/.test(slug) : KNOWN.has(slug) };
const users = new Map(); // email -> user
const refresh = new Map(); // hash -> {userId, family, rotated, revoked}
const resets = new Map(); // hash -> {userId, used, expires}
const access = new Map(); // token -> {userId, exp}
const progress = new Map(); // userId -> Map(slug -> entry)
const bookmarks = new Map(); // userId -> Set(slug)
const profiles = new Map(); // userId -> profile fields + terms
const shares = new Map(); // token -> share
const stories = new Map(); // userId -> { watched:Set, chapters:Set, finishedOn }
const GRACE_MS = 10_000; // mirrors auth.refresh-grace in the real API
const sha = (s) => createHash("sha256").update(s).digest("hex");
export const log = [];

const send = (res, status, body, headers = {}) => {
  res.writeHead(status, { "Content-Type": status >= 400 ? "application/problem+json" : "application/json", "Cache-Control": "no-store", ...headers });
  res.end(body === undefined ? undefined : JSON.stringify(body));
};
const problem = (res, status, code, detail, extra = {}, headers = {}) => send(res, status, { status, code, detail, ...extra }, headers);
const cookie = (value, maxAge) => `av_refresh=${value}; HttpOnly; SameSite=Lax; Path=/api/v1/auth; Max-Age=${maxAge}`;

function issue(res, status, user, family = randomUUID()) {
  const raw = randomBytes(32).toString("base64url");
  refresh.set(sha(raw), { userId: user.id, family, rotated: false, revoked: false });
  const token = "av1." + randomBytes(24).toString("base64url");
  const exp = Date.now() + (Number(process.env.STUB_ACCESS_MS) || 15 * 60_000);
  access.set(token, { userId: user.id, exp });
  send(res, status, { user: view(user), accessToken: token, accessTokenExpiresAt: new Date(exp).toISOString() }, { "Set-Cookie": cookie(raw, 14 * 86400) });
}
const view = (u) => ({ id: u.id, email: u.email, fullName: u.fullName, roles: ["ROLE_STUDENT"] });
const readCookie = (req) => /(?:^|;\s*)av_refresh=([^;]+)/.exec(req.headers.cookie ?? "")?.[1];
const authed = (req) => {
  const m = /^Bearer (.+)$/i.exec(req.headers.authorization ?? "");
  const a = m && access.get(m[1]);
  return a && a.exp > Date.now() ? [...users.values()].find((u) => u.id === a.userId) : null;
};
function passwordError(pw, email) {
  if (typeof pw !== "string" || pw.length < 10) return "Use at least 10 characters.";
  const local = email.split("@")[0];
  if (local.length >= 4 && pw.toLowerCase().includes(local)) return "Your password should not contain your email name.";
  return null;
}

createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  const path = url.pathname;
  let body = {};
  if (req.method !== "GET") {
    const origin = req.headers.origin;
    if (!origin || !ALLOWED.has(origin) || req.headers["x-algovision-client"] !== "web") {
      return problem(res, 403, "ORIGIN_NOT_ALLOWED", "This request did not come from an allowed origin.");
    }
    const chunks = [];
    for await (const c of req) chunks.push(c);
    try { body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString()) : {}; } catch { return problem(res, 400, "BAD_JSON", "Malformed JSON."); }
  }
  if (path === "/__stub/log") return send(res, 200, { log });
  if (path === "/api/v1/health") return send(res, 200, { status: "UP", service: "stub-api" });
  const pubm = /^\/api\/v1\/public\/certificates\/([^/]+)$/.exec(path);
  if (pubm) {
    const sh = shares.get(pubm[1]);
    if (!/^[A-Za-z0-9_-]{22}$/.test(pubm[1]) || !sh) return problem(res, 404, "NOT_FOUND", "That certificate link does not exist.");
    const owner = [...users.values()].find((u) => u.id === sh.userId);
    return send(res, 200, { kind: sh.kind, title: sh.title, details: sh.details, completedOn: sh.completedOn, ...(sh.showName ? { name: owner.fullName } : {}) });
  }

  if (path === "/api/v1/auth/register" && req.method === "POST") {
    const email = String(body.email ?? "").trim().toLowerCase();
    const errors = [];
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) errors.push({ field: "email", message: "Enter a valid email address." });
    const pe = passwordError(body.password, email);
    if (pe) errors.push({ field: "password", message: pe });
    if (!String(body.fullName ?? "").trim()) errors.push({ field: "fullName", message: "Enter your name." });
    if (errors.length) return problem(res, 400, "INVALID_INPUT", "Please fix the highlighted fields.", { errors });
    if (users.has(email)) return problem(res, 409, "EMAIL_TAKEN", "An account with this email already exists.");
    const user = { id: randomUUID(), email, fullName: body.fullName.trim(), password: body.password };
    users.set(email, user);
    return issue(res, 201, user);
  }
  if (path === "/api/v1/auth/login" && req.method === "POST") {
    const user = users.get(String(body.email ?? "").trim().toLowerCase());
    if (!user || user.password !== body.password) return problem(res, 401, "INVALID_CREDENTIALS", "The email or password is not correct.");
    return issue(res, 200, user);
  }
  if (path === "/api/v1/auth/refresh" && req.method === "POST") {
    const raw = readCookie(req);
    const rec = raw && refresh.get(sha(raw));
    if (!rec || rec.revoked) return problem(res, 401, "TOKEN_INVALID", "The session is not valid. Please sign in again.", {}, { "Set-Cookie": cookie("", 0) });
    if (rec.rotated && Date.now() - rec.rotated < GRACE_MS) {
      return issue(res, 200, [...users.values()].find((u) => u.id === rec.userId), rec.family);
    }
    if (rec.rotated) {
      for (const r of refresh.values()) if (r.family === rec.family) r.revoked = true;
      log.push("REUSE DETECTED");
      return problem(res, 401, "TOKEN_REUSED", "The session is not valid. Please sign in again.", {}, { "Set-Cookie": cookie("", 0) });
    }
    rec.rotated = Date.now();
    return issue(res, 200, [...users.values()].find((u) => u.id === rec.userId), rec.family);
  }
  if (path === "/api/v1/auth/logout" && req.method === "POST") {
    const raw = readCookie(req);
    const rec = raw && refresh.get(sha(raw));
    if (rec) for (const r of refresh.values()) if (r.family === rec.family) r.revoked = true;
    return send(res, 204, undefined, { "Set-Cookie": cookie("", 0) });
  }
  if (path === "/api/v1/auth/delete-account" && req.method === "POST") {
    const user = authed(req);
    if (!user) return problem(res, 401, "TOKEN_INVALID", "The session is not valid. Please sign in again.");
    if (typeof body.password !== "string" || user.password !== body.password) {
      user.wrong = (user.wrong ?? 0) + 1;
      if (user.wrong > 5) return problem(res, 429, "TOO_MANY_ATTEMPTS", "Too many attempts. Please wait a few minutes and try again.");
      return problem(res, 403, "WRONG_PASSWORD", "That password is not correct.");
    }
    for (const [k, r] of refresh) if (r.userId === user.id) refresh.delete(k);
    for (const [k, a] of access) if (a.userId === user.id) access.delete(k);
    for (const [k, sh] of shares) if (sh.userId === user.id) shares.delete(k);
    for (const m of [progress, bookmarks, profiles, stories]) m.delete(user.id);
    users.delete(user.email);
    log.push("ACCOUNT DELETED " + user.email);
    return send(res, 204, undefined, { "Set-Cookie": cookie("", 0) });
  }
  if (path === "/api/v1/auth/forgot-password" && req.method === "POST") {
    const user = users.get(String(body.email ?? "").trim().toLowerCase());
    if (user) {
      const raw = randomBytes(32).toString("base64url");
      resets.set(sha(raw), { userId: user.id, used: false, expires: Date.now() + 30 * 60_000 });
      console.log(`[console mailer] reset link for ${user.email}: http://localhost:3100/reset-password?token=${raw}`);
    }
    return send(res, 202, { message: "If an account exists for that email, a reset link has been sent." });
  }
  if (path === "/api/v1/auth/reset-password" && req.method === "POST") {
    const rec = resets.get(sha(String(body.token ?? "")));
    if (!rec || rec.used || rec.expires < Date.now()) return problem(res, 400, "RESET_TOKEN_INVALID", "This reset link is invalid or has expired. Request a new one.");
    const user = [...users.values()].find((u) => u.id === rec.userId);
    const pe = passwordError(body.password, user.email);
    if (pe) return problem(res, 400, "INVALID_INPUT", "Please fix the highlighted fields.", { errors: [{ field: "password", message: pe }] });
    rec.used = true;
    user.password = body.password;
    for (const r of refresh.values()) if (r.userId === user.id) r.revoked = true;
    return send(res, 204, undefined, { "Set-Cookie": cookie("", 0) });
  }

  const user = authed(req);
  if (path.startsWith("/api/v1/me/") || /^\/api\/v1\/algorithms\/[^/]+\/(view|complete)$/.test(path) || path === "/api/v1/auth/me") {
    if (!user) return problem(res, 401, "TOKEN_INVALID", "Sign in to continue.");
    const mine = progress.get(user.id) ?? progress.set(user.id, new Map()).get(user.id);
    const marks = bookmarks.get(user.id) ?? bookmarks.set(user.id, new Set()).get(user.id);
    if (path === "/api/v1/auth/me") return send(res, 200, view(user));
    if (path === "/api/v1/me/profile") {
      const pr = profiles.get(user.id) ?? profiles.set(user.id, {}).get(user.id);
      if (req.method === "PUT") {
        const errors = [];
        const today = new Date();
        const maxDob = new Date(today.getFullYear() - 13, today.getMonth(), today.getDate()).toISOString().slice(0, 10);
        if (body.fullName !== undefined && !String(body.fullName).trim()) errors.push({ field: "fullName", message: "Enter your name (up to 120 characters)." });
        if (body.educationLevel !== undefined && !["HIGH_SCHOOL", "DIPLOMA", "BACHELORS", "MASTERS", "PHD", "OTHER"].includes(body.educationLevel)) errors.push({ field: "educationLevel", message: "Choose one of the listed levels." });
        if (body.dateOfBirth !== undefined && !(/^\d{4}-\d{2}-\d{2}$/.test(body.dateOfBirth) && body.dateOfBirth >= "1940-01-01" && body.dateOfBirth <= maxDob)) errors.push({ field: "dateOfBirth", message: "You must be at least 13 years old to use AlgoMigo." });
        if (body.graduationYear !== undefined && !(Number.isInteger(body.graduationYear) && body.graduationYear >= 1980 && body.graduationYear <= today.getFullYear() + 8)) errors.push({ field: "graduationYear", message: "Enter a valid year." });
        if ((body.scoreKind === undefined) !== (body.score === undefined)) errors.push({ field: "score", message: "Give both the kind (CGPA or percentage) and the score, or neither." });
        else if (body.scoreKind !== undefined && !(["CGPA", "PERCENTAGE"].includes(body.scoreKind) && typeof body.score === "number" && body.score >= 0 && body.score <= (body.scoreKind === "CGPA" ? 10 : 100))) errors.push({ field: "score", message: "Enter a valid score." });
        if (!pr.termsAcceptedAt && body.acceptedTerms === false) errors.push({ field: "acceptedTerms", message: "Please accept the terms to continue." });
        if (errors.length) return problem(res, 400, "INVALID_INPUT", "Please fix the highlighted fields.", { errors });
        if (body.fullName !== undefined) user.fullName = String(body.fullName).trim().replace(/\s+/g, " ");
        const termsAcceptedAt = pr.termsAcceptedAt ?? (body.acceptedTerms === true ? new Date().toISOString() : undefined);
        const next = { termsAcceptedAt, termsVersion: termsAcceptedAt ? "2026-12" : undefined };
        for (const k of ["educationLevel", "college", "branch", "dateOfBirth", "graduationYear", "scoreKind", "score"]) if (body[k] !== undefined && body[k] !== "") next[k] = body[k];
        profiles.set(user.id, next);
      }
      return send(res, 200, { email: user.email, fullName: user.fullName, ...profiles.get(user.id) });
    }
    if (path === "/api/v1/me/certificates" && req.method === "GET") return send(res, 200, { shares: [...shares.entries()].filter(([, v]) => v.userId === user.id).map(([token, v]) => ({ token, ...v, userId: undefined })) });
    if (path === "/api/v1/me/certificates" && req.method === "PUT") {
      const kind = body.kind;
      const ref = kind === "JOURNEY" ? "story-journey" : body.ref;
      const title = String(body.title ?? "").trim();
      if (!["JOURNEY", "PATH"].includes(kind) || !/^[a-z0-9][a-z0-9-]{0,79}$/.test(String(ref)) || !title || title.length > 120 || !/^\d{4}-\d{2}-\d{2}$/.test(String(body.completedOn)) || (body.details ?? []).length > 3) return problem(res, 400, "INVALID_INPUT", "Please fix the request.");
      const earned = kind === "JOURNEY" ? !!stories.get(user.id)?.finishedOn : Array.isArray(body.steps) && body.steps.length > 0 && body.steps.every((sl) => mine.get(sl)?.status === "COMPLETED");
      if (!earned) return problem(res, 422, "NOT_EARNED", "This certificate has not been earned on your account yet.");
      const existing = [...shares.entries()].find(([, v]) => v.userId === user.id && v.kind === kind && v.ref === ref);
      const token = existing ? existing[0] : randomUUID().replace(/-/g, "").slice(0, 22).padEnd(22, "x");
      const rec = { userId: user.id, kind, ref, title, details: body.details ?? [], completedOn: body.completedOn, showName: body.showName === true };
      shares.set(token, rec);
      return send(res, 200, { token, ...rec, userId: undefined });
    }
    const delm = /^\/api\/v1\/me\/certificates\/([^/]+)$/.exec(path);
    if (delm && req.method === "DELETE") {
      const sh = shares.get(delm[1]);
      if (!sh || sh.userId !== user.id) return problem(res, 404, "NOT_FOUND", "That certificate link does not exist.");
      shares.delete(delm[1]);
      res.writeHead(204, { "Cache-Control": "no-store" });
      return res.end();
    }
    if (path === "/api/v1/me/progress") return send(res, 200, { progress: [...mine.values()] });
    if (path === "/api/v1/me/bookmarks" && req.method === "GET") return send(res, 200, { bookmarks: [...marks].map((s) => ({ algorithmSlug: s, name: s, createdAt: new Date().toISOString() })) });
    if (path === "/api/v1/me/stories") {
      const mineS = stories.get(user.id) ?? stories.set(user.id, { watched: new Set(), chapters: new Set(), finishedOn: null }).get(user.id);
      if (req.method === "PUT") {
        const okId = (x) => typeof x === "string" && /^[a-z][a-z0-9-]{0,99}$/.test(x);
        const okCh = (x) => typeof x === "string" && /^[A-Za-z0-9][A-Za-z0-9 ,&'()/+.-]{0,79}$/.test(x);
        const w = body.watched ?? [];
        const c = body.chaptersPassed ?? [];
        const d = body.finishedOn ?? null;
        const dayOk = d === null || (/^\d{4}-\d{2}-\d{2}$/.test(d) && d >= "2020-01-01" && d <= new Date(Date.now() + 86400000).toISOString().slice(0, 10));
        if (!Array.isArray(w) || !Array.isArray(c) || !w.every(okId) || !c.every(okCh) || !dayOk || new Set(w).size > 500 || new Set(c).size > 100) return problem(res, 400, "INVALID_INPUT", "Please fix the highlighted fields.");
        w.forEach((x) => mineS.watched.add(x));
        c.forEach((x) => mineS.chapters.add(x));
        if (d && (!mineS.finishedOn || d < mineS.finishedOn)) mineS.finishedOn = d;
      }
      return send(res, 200, { watched: [...mineS.watched], chaptersPassed: [...mineS.chapters], finishedOn: mineS.finishedOn });
    }
    let m = /^\/api\/v1\/me\/bookmarks\/([^/]+)$/.exec(path);
    if (m) {
      if (!SLUGS.has(m[1])) return problem(res, 404, "ALGORITHM_NOT_FOUND", "That algorithm does not exist.");
      if (req.method === "PUT") marks.add(m[1]);
      else if (req.method === "DELETE") marks.delete(m[1]);
      return send(res, 204);
    }
    m = /^\/api\/v1\/algorithms\/([^/]+)\/(view|complete)$/.exec(path);
    if (m) {
      if (!SLUGS.has(m[1])) return problem(res, 404, "ALGORITHM_NOT_FOUND", "That algorithm does not exist.");
      const now = new Date().toISOString();
      const old = mine.get(m[1]);
      const e = old ?? { algorithmSlug: m[1], status: "IN_PROGRESS", lastLanguage: null, firstViewedAt: now, lastViewedAt: now, completedAt: null };
      e.lastViewedAt = now;
      if (body.language) e.lastLanguage = body.language;
      if (m[2] === "complete") { e.status = "COMPLETED"; e.completedAt ??= now; }
      mine.set(m[1], e);
      return send(res, 204);
    }
  }
  return problem(res, 404, "NOT_FOUND", "No such endpoint.");
}).listen(port, "127.0.0.1", () => console.log(`stub api on http://127.0.0.1:${port}`));
