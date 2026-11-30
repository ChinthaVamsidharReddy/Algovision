import Link from "next/link";
import { brand } from "../../brand.config";
import { Logo } from "./brand/logo";
import { ThemeToggle } from "./theme-toggle";
import { UserMenu } from "./auth/user-menu";
import { HeaderSearch } from "./header-search";
import { MobileMenu } from "./mobile-menu";
import type { CatalogCard } from "@/lib/catalog-cards";

export function SiteHeader({ cards }: { cards: CatalogCard[] }) {
  return (
    <header className="relative border-b border-border bg-surface">
      <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2 text-lg font-bold tracking-tight">
          <Logo size={32} />
          {brand.name}
        </Link>
        <div className="order-last w-full lg:order-none lg:w-auto lg:flex-1 lg:max-w-xs">
          <HeaderSearch cards={cards} />
        </div>
        <MobileMenu />
        <nav aria-label="Main" className="hidden items-center gap-3 lg:flex">
          <Link href="/home" className="rounded-md px-3 py-2 text-sm font-medium text-muted hover:text-fg">
            Home
          </Link>
          <Link href="/algorithms" className="rounded-md px-3 py-2 text-sm font-medium text-muted hover:text-fg">
            Algorithms
          </Link>
          <Link href="/paths" className="rounded-md px-3 py-2 text-sm font-medium text-muted hover:text-fg">
            Paths
          </Link>
          <Link href="/stories" className="rounded-md px-3 py-2 text-sm font-medium text-muted hover:text-fg">
            Stories
          </Link>
          <Link href="/practice" className="rounded-md px-3 py-2 text-sm font-medium text-muted hover:text-fg">
            Practice
          </Link>
          <Link href="/review" className="rounded-md px-3 py-2 text-sm font-medium text-muted hover:text-fg">
            Review
          </Link>
          <Link href="/compare" className="rounded-md px-3 py-2 text-sm font-medium text-muted hover:text-fg">
            Compare
          </Link>
          <ThemeToggle />
          <UserMenu />
        </nav>
      </div>
    </header>
  );
}
