"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  BarChart3,
  Database,
  Download,
  Search,
  Sparkles,
  FolderKanban,
  ClipboardList,
  MessageSquareText,
  Brain,
  MessageCircle,
  PanelLeftOpen,
  PanelLeftClose,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/", label: "Dashboard", icon: BarChart3 },
  { href: "/surveys", label: "Surveys", icon: ClipboardList },
  { href: "/responses", label: "Responses", icon: MessageSquareText },
  { href: "/insights", label: "AI Insights", icon: Brain },
  { href: "/assistant", label: "AI Chat", icon: MessageCircle },
  { href: "/ingest", label: "Data Ingestion", icon: Database },
  { href: "/clusters", label: "Cluster Review", icon: FolderKanban },
  { href: "/search", label: "Search / Explore", icon: Search },
  { href: "/exports", label: "Exports", icon: Download },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isPublicSurvey = pathname.startsWith("/s/");
  const isLogin = pathname.startsWith("/login");
  const [sidebarOpen, setSidebarOpen] = useState(() => {
    if (typeof window === "undefined") {
      return false;
    }
    return window.localStorage.getItem("sidebar_open") === "1";
  });

  if (isPublicSurvey || isLogin) {
    return <>{children}</>;
  }

  function toggleSidebar() {
    setSidebarOpen((prev) => {
      const next = !prev;
      window.localStorage.setItem("sidebar_open", next ? "1" : "0");
      return next;
    });
  }

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--fg)]">
      <header className="border-b border-[var(--border)] bg-white/90 backdrop-blur-sm">
        <div className="mx-auto flex w-full max-w-7xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleSidebar}
              className="rounded-md border border-[var(--border)] p-1.5 text-[var(--muted)] hover:bg-[var(--surface)]"
              aria-label={sidebarOpen ? "Collapse navigation" : "Expand navigation"}
            >
              {sidebarOpen ? (
                <PanelLeftClose className="h-4 w-4" />
              ) : (
                <PanelLeftOpen className="h-4 w-4" />
              )}
            </button>
            <div className="flex items-center gap-2 font-semibold">
              <Sparkles className="h-4 w-4 text-[var(--accent)]" />
              Insight Cockpit
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="hidden text-xs text-[var(--muted)] sm:block">
              Structured customer research
            </div>
            <button
              type="button"
              onClick={() => signOut({ callbackUrl: "/login" })}
              className="rounded-md border border-[var(--border)] px-2 py-1 text-xs text-[var(--muted)] hover:bg-[var(--surface)]"
            >
              Sign out
            </button>
          </div>
        </div>
      </header>

      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/25"
          onClick={() => setSidebarOpen(false)}
        >
          <aside
            className="h-full w-72 border-r border-[var(--border)] bg-white p-3 shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <div className="font-semibold">Navigation</div>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="rounded-md border border-[var(--border)] p-1 text-[var(--muted)]"
                aria-label="Close navigation"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <nav className="space-y-1">
              {LINKS.map(({ href, label, icon: Icon }) => (
                <Link
                  key={href}
                  href={href}
                  onClick={() => setSidebarOpen(false)}
                  className={cn(
                    "flex items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors",
                    pathname === href || (href !== "/" && pathname.startsWith(href))
                      ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                      : "text-[var(--fg)] hover:bg-[var(--surface)]",
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </Link>
              ))}
            </nav>
          </aside>
        </div>
      )}

      <div className="mx-auto w-full max-w-7xl px-4 py-6">
        <main className="min-w-0">{children}</main>
      </div>
    </div>
  );
}
