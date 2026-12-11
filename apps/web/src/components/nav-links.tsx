"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";

export const PRIMARY_LINKS = [
  { href: "/home", label: "Home" },
  { href: "/algorithms", label: "Algorithms" },
  { href: "/paths", label: "Paths" },
  { href: "/stories", label: "Stories" },
  { href: "/practice", label: "Practice" },
] as const;

export const MORE_LINKS = [
  { href: "/review", label: "Review" },
  { href: "/compare", label: "Compare" },
  { href: "/cheatsheet", label: "Cheat sheet" },
] as const;

const isActive = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

/** The desktop navigation: a few main links, the rest under "More", and the current page marked. */
export function NavLinks() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const moreActive = MORE_LINKS.some((l) => isActive(pathname, l.href));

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

  const item = (active: boolean) =>
    `rounded-md px-3 py-2 text-sm font-medium ${active ? "bg-surface-2 text-fg" : "text-muted hover:bg-surface-2 hover:text-fg"}`;

  return (
    <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
      {PRIMARY_LINKS.map((l) => {
        const active = isActive(pathname, l.href);
        return (
          <Link key={l.href} href={l.href} aria-current={active ? "page" : undefined} className={item(active)}>
            {l.label}
          </Link>
        );
      })}
      <div ref={box} className="relative">
        <button
          ref={button}
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen((o) => !o)}
          className={`${item(moreActive)} inline-flex items-center gap-1`}
        >
          More
          <span aria-hidden="true" className="text-xs">
            ▾
          </span>
        </button>
        {open && (
          <ul id={id} className="absolute left-0 top-full z-50 mt-2 w-48 rounded-xl border border-border bg-surface p-1 shadow-lg">
            {MORE_LINKS.map((l) => (
              <li key={l.href}>
                <Link href={l.href} aria-current={isActive(pathname, l.href) ? "page" : undefined} className="flex min-h-11 items-center rounded-lg px-3 text-sm font-medium hover:bg-surface-2">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </nav>
  );
}
