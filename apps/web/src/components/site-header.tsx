import Link from "next/link";
import { brand } from "../../brand.config";
import { Logo } from "./brand/logo";
import { UserMenu } from "./auth/user-menu";
import { HeaderSearch } from "./header-search";
import { MobileMenu } from "./mobile-menu";
import { NavLinks } from "./nav-links";
import type { CatalogCard } from "@/lib/catalog-cards";

function GearIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" />
    </svg>
  );
}

export function SiteHeader({ cards }: { cards: CatalogCard[] }) {
  return (
    <header className="relative border-b border-border bg-surface">
      <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5 sm:px-6 lg:px-8">
        <Link href="/" className="mr-2 flex items-center gap-2 text-lg font-bold tracking-tight">
          <Logo size={32} />
          {brand.name}
        </Link>
        <NavLinks />
        <div className="order-last w-full lg:order-none lg:ml-auto lg:w-56 xl:w-64">
          <HeaderSearch cards={cards} />
        </div>
        <div className="ml-auto flex items-center gap-2 lg:ml-0">
          <Link href="/settings" aria-label="Settings" title="Settings" className="hidden size-10 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-fg lg:grid">
            <GearIcon />
          </Link>
          <div className="hidden lg:block">
            <UserMenu />
          </div>
          <MobileMenu />
        </div>
      </div>
    </header>
  );
}
