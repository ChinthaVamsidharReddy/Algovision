"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { initials } from "@/lib/profile";
import { useAuth, useAuthClient } from "./auth-provider";

const ACCOUNT_LINKS = [
  { href: "/profile", label: "My profile" },
  { href: "/dashboard", label: "My learning" },
  { href: "/bookmarks", label: "Bookmarks" },
  { href: "/settings", label: "Settings" },
] as const;

/** Header account area: sign in / sign up for guests; a profile avatar with a menu for members. */
export function UserMenu({ stacked = false }: { stacked?: boolean }) {
  const auth = useAuth();
  const client = useAuthClient();
  const router = useRouter();
  const pathname = usePathname();
  const [signingOut, setSigningOut] = useState(false);
  const [open, setOpen] = useState(false);
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    const onClick = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, [open]);

  if (auth.status === "loading") {
    return <span aria-hidden="true" className="inline-block h-9 w-20 animate-pulse rounded-md bg-surface-2" />;
  }
  const wrap = stacked ? "flex flex-col items-stretch gap-1" : "flex items-center gap-2";
  const link = stacked
    ? "flex min-h-11 items-center rounded-md px-3 text-base font-medium hover:bg-surface-2"
    : "rounded-md px-3 py-2 text-sm font-medium text-muted hover:text-fg";
  if (auth.status === "anonymous") {
    return (
      <span className={wrap}>
        {auth.restoreFailed && (
          <button type="button" onClick={() => void client.retryRestore()} className={`rounded-md px-2 py-2 text-sm font-medium text-danger underline ${stacked ? "min-h-11 text-left" : ""}`}>
            Retry sign-in
          </button>
        )}
        <Link href="/login" className={link}>
          Sign in
        </Link>
        <Link href="/register" className={`rounded-md bg-accent px-3 py-2 text-sm font-semibold text-accent-fg hover:opacity-90 ${stacked ? "flex min-h-11 items-center justify-center" : ""}`}>
          Sign up
        </Link>
      </span>
    );
  }

  const user = auth.user;
  const signOut = async () => {
    setSigningOut(true);
    await client.logout();
    router.replace("/");
    setSigningOut(false);
  };
  const signOutButton = (
    <button
      type="button"
      disabled={signingOut}
      onClick={() => void signOut()}
      className={`rounded-md border border-border px-3 py-2 text-sm font-medium hover:bg-surface-2 disabled:opacity-60 ${stacked ? "min-h-11 text-base" : "w-full text-left"}`}
    >
      Sign out
    </button>
  );

  if (stacked) {
    return (
      <span className={wrap}>
        <span className="px-3 py-2 text-sm text-muted" title={user.email}>
          Signed in as {user.fullName}
        </span>
        {ACCOUNT_LINKS.filter((l) => l.href !== "/settings").map((l) => (
          <Link key={l.href} href={l.href} className={link}>
            {l.label}
          </Link>
        ))}
        {signOutButton}
      </span>
    );
  }

  return (
    <div ref={box} className="relative">
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={id}
        aria-label={`Account menu for ${user.fullName}`}
        data-testid="account-menu-button"
        onClick={() => setOpen((o) => !o)}
        className="grid size-10 place-items-center rounded-full bg-accent text-sm font-bold text-accent-fg ring-offset-2 hover:opacity-90"
      >
        {initials(user.fullName)}
      </button>
      {open && (
        <div id={id} className="absolute right-0 top-full z-50 mt-2 w-64 rounded-xl border border-border bg-surface p-2 shadow-lg">
          <div className="border-b border-border px-3 pb-2 pt-1">
            <p className="truncate font-semibold">{user.fullName}</p>
            <p className="truncate text-sm text-muted">{user.email}</p>
          </div>
          <ul className="py-1">
            {ACCOUNT_LINKS.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="flex min-h-11 items-center rounded-lg px-3 text-sm font-medium hover:bg-surface-2">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="border-t border-border pt-2">{signOutButton}</div>
        </div>
      )}
    </div>
  );
}
