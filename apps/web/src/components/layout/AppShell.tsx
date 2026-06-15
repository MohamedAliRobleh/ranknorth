// Authenticated layout: sidebar navigation + topbar with the Clerk org switcher
// and user button, plus a trial-status banner driven by the API `/me` context.

import type { ReactNode } from "react";
import { NavLink } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { OrganizationSwitcher, UserButton } from "@clerk/clerk-react";
import {
  LayoutDashboard,
  Search,
  FileSearch,
  FileText,
  Settings,
} from "lucide-react";
import { useMe } from "@/hooks/useApi";
import { ProjectSelector } from "@/components/projects/ProjectSelector";

const NAV = [
  { to: "/", key: "dashboard", icon: LayoutDashboard, end: true },
  { to: "/keywords", key: "keywords", icon: Search, end: false },
  { to: "/audit", key: "audit", icon: FileSearch, end: false },
  { to: "/reports", key: "reports", icon: FileText, end: false },
  { to: "/settings", key: "settings", icon: Settings, end: false },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const { data: me } = useMe();

  return (
    <div className="flex min-h-full">
      <aside className="hidden w-60 shrink-0 flex-col border-r border-border bg-surface/50 p-4 md:flex">
        <div className="px-2 py-3">
          <span className="text-lg font-semibold tracking-tight">
            Rank<span className="text-primary">North</span>
          </span>
        </div>
        <nav className="mt-4 flex flex-col gap-1">
          {NAV.map(({ to, key, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
                  isActive
                    ? "bg-primary/15 text-text-1"
                    : "text-text-2 hover:bg-surface hover:text-text-1"
                }`
              }
            >
              <Icon size={18} />
              {t(`nav.${key}`)}
            </NavLink>
          ))}
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between gap-4 border-b border-border px-6 py-3">
          <div className="flex items-center gap-3">
            <OrganizationSwitcher
              hidePersonal
              afterSelectOrganizationUrl="/"
              afterCreateOrganizationUrl="/"
            />
            <ProjectSelector />
          </div>
          <div className="flex items-center gap-4">
            {me && <PlanBadge plan={me.organization.plan} />}
            <UserButton />
          </div>
        </header>

        {me?.organization.subscriptionStatus === "TRIALING" &&
          me.organization.trialEndsAt && (
            <TrialBanner endsAt={me.organization.trialEndsAt} />
          )}

        <main className="flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}

function PlanBadge({ plan }: { plan: string }) {
  return (
    <span className="rounded-full border border-border bg-surface px-3 py-1 font-mono text-xs text-text-2">
      {plan}
    </span>
  );
}

function TrialBanner({ endsAt }: { endsAt: string }) {
  const days = Math.max(
    0,
    Math.ceil((new Date(endsAt).getTime() - Date.now()) / (24 * 60 * 60 * 1000)),
  );
  return (
    <div className="border-b border-warning/30 bg-warning/10 px-6 py-2 text-sm text-warning">
      Essai gratuit · {days} jour{days > 1 ? "s" : ""} restant{days > 1 ? "s" : ""}
    </div>
  );
}
