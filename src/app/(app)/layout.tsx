"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { LayoutDashboard, FileStack, Database, Search, Settings, Circle } from "lucide-react";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "@/components/theme-toggle";
import { Input } from "@/components/ui/input";
import { getHealth } from "@/lib/api";

const nav = [
  { href: "/", label: "Dashboard", Icon: LayoutDashboard },
  { href: "/documents", label: "Documents", Icon: FileStack },
  { href: "/vector", label: "Vector DB", Icon: Database },
  { href: "/settings", label: "Settings", Icon: Settings },
];

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [globalSearch, setGlobalSearch] = useState("");
  const [apiHealthy, setApiHealthy] = useState<boolean | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    getHealth().then(() => setApiHealthy(true)).catch(() => setApiHealthy(false));
  }, []);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "/" && !["INPUT", "TEXTAREA"].includes((e.target as HTMLElement)?.tagName)) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
      if (e.key === "n" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        router.push("/documents?tab=upload");
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [router]);

  const handleGlobalSearch = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      const q = globalSearch.trim();
      if (!q) return;
      router.push(`/documents?tab=list&search=${encodeURIComponent(q)}`);
      setGlobalSearch("");
    },
    [globalSearch, router]
  );

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 flex h-14 shrink-0 items-center gap-4 border-b border-[var(--navbar-border)] bg-[var(--navbar)] px-4">
        <Link href="/" className="flex shrink-0 items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded bg-primary">
            <span className="text-xs font-bold text-primary-foreground">DR</span>
          </div>
          <span className="hidden font-semibold text-foreground sm:inline">Doc Refiner</span>
        </Link>
        <nav className="flex flex-1 items-center gap-1">
          {nav.map((item) => {
            const isActive = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-2 rounded px-3 py-2 text-sm font-medium",
                  isActive ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                <item.Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <form onSubmit={handleGlobalSearch} className="hidden flex-1 max-w-xs sm:block">
          <Input
            ref={searchInputRef}
            placeholder="Search documents (/)"
            value={globalSearch}
            onChange={(e) => setGlobalSearch(e.target.value)}
            className="h-8 bg-muted/50"
          />
        </form>
        <div className="flex items-center gap-2">
          <span title={apiHealthy === null ? "Checking…" : apiHealthy ? "API healthy" : "API unreachable"} className="flex items-center gap-1 text-muted-foreground">
            <Circle
              className={cn(
                "h-2 w-2 fill-current",
                apiHealthy === null && "animate-pulse",
                apiHealthy === true && "text-green-500",
                apiHealthy === false && "text-destructive"
              )}
            />
          </span>
          <ThemeToggle />
        </div>
      </header>
      <main className="min-h-0 flex-1 overflow-auto bg-background">
        {children}
      </main>
    </div>
  );
}
