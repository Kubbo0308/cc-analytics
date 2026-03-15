"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useEffect, useCallback } from "react";
import {
  AlertTriangle,
  BarChart3,
  Brain,
  Cpu,
  GitBranch,
  Hammer,
  FolderOpen,
  Clock,
  LayoutDashboard,
  Activity,
  Tag,
  Menu,
  X,
  List,
} from "lucide-react";
import { cn } from "@/lib/utils";

const navItems = [
  { href: "/", label: "Overview", icon: LayoutDashboard, badgeKey: null },
  { href: "/sessions", label: "Sessions", icon: List, badgeKey: "sessionCount" as const },
  { href: "/models", label: "Models", icon: Cpu, badgeKey: null },
  { href: "/skills", label: "Skills", icon: Brain, badgeKey: null },
  { href: "/subagents", label: "Subagents", icon: BarChart3, badgeKey: null },
  { href: "/tools", label: "Tools", icon: Hammer, badgeKey: null },
  { href: "/errors", label: "Errors", icon: AlertTriangle, badgeKey: null },
  { href: "/workspaces", label: "Workspaces", icon: FolderOpen, badgeKey: null },
  { href: "/branches", label: "Branches", icon: GitBranch, badgeKey: null },
  { href: "/versions", label: "Versions", icon: Tag, badgeKey: null },
  { href: "/timeline", label: "Timeline", icon: Clock, badgeKey: null },
];

type BadgeCounts = {
  sessionCount?: number;
};

function NavLinks({
  onNavigate,
  badges,
}: {
  onNavigate?: () => void;
  badges: BadgeCounts;
}) {
  const pathname = usePathname();

  return (
    <nav className="flex-1 overflow-y-auto px-2 py-3 space-y-0.5">
      {navItems.map(({ href, label, icon: Icon, badgeKey }) => {
        const isActive =
          href === "/"
            ? pathname === "/"
            : pathname === href || pathname.startsWith(`${href}/`);
        const badgeValue = badgeKey ? badges[badgeKey] : undefined;
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            className={cn(
              "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
              isActive
                ? "bg-zinc-800 text-zinc-100"
                : "text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200"
            )}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span className="flex-1">{label}</span>
            {badgeValue !== undefined && badgeValue > 0 && (
              <span className="rounded-full bg-zinc-700 px-1.5 py-0.5 text-xs text-zinc-300 tabular-nums leading-none">
                {badgeValue > 9999 ? "9999+" : badgeValue}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

export function Sidebar({ sessionCount }: BadgeCounts) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const closeMobile = useCallback(() => setMobileOpen(false), []);

  useEffect(() => {
    if (!mobileOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeMobile();
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [mobileOpen, closeMobile]);

  const logoArea = (
    <div className="flex items-center gap-2 px-4 py-5 border-b border-zinc-800">
      <Activity className="h-5 w-5 text-blue-400 shrink-0" />
      <span className="text-sm font-semibold text-zinc-100 tracking-tight">
        CC Analytics
      </span>
    </div>
  );

  return (
    <>
      {/* Mobile hamburger button — visible only on small screens */}
      <button
        type="button"
        aria-label="Open navigation menu"
        onClick={() => setMobileOpen(true)}
        className="fixed top-4 left-4 z-40 flex items-center justify-center rounded-md p-2 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 transition-colors sm:hidden"
      >
        <Menu className="h-5 w-5" />
      </button>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 sm:hidden"
          onClick={closeMobile}
          aria-hidden="true"
        />
      )}

      {/* Mobile drawer */}
      <aside
        role="dialog"
        aria-modal={mobileOpen ? "true" : undefined}
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex h-screen w-56 flex-col border-r border-zinc-800 bg-zinc-950 transition-transform duration-200 sm:hidden",
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        )}
        aria-label="Mobile navigation"
      >
        <div className="flex items-center justify-between border-b border-zinc-800 pr-3">
          {logoArea}
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={closeMobile}
            className="rounded-md p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <NavLinks onNavigate={closeMobile} badges={{ sessionCount }} />
      </aside>

      {/* Desktop sidebar — always visible on sm+ */}
      <aside
        className="hidden sm:flex h-screen w-56 flex-col border-r border-zinc-800 bg-zinc-950"
        aria-label="Main navigation"
      >
        {logoArea}
        <NavLinks badges={{ sessionCount }} />
      </aside>
    </>
  );
}
