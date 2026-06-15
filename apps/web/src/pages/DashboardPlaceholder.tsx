// Temporary landing inside the authenticated shell. Confirms the full
// auth → tenant → /me data flow works. Replaced by the real dashboard in Phase 6.

import { useMe } from "@/hooks/useApi";

export function DashboardPlaceholder() {
  const { data: me, isLoading, error } = useMe();

  if (isLoading) return <p className="text-text-2">Chargement…</p>;
  if (error || !me)
    return <p className="text-danger">Impossible de charger le contexte.</p>;

  const cards: Array<{ label: string; used: number; max: number | null }> = [
    { label: "Sites", used: me.usage.projects, max: me.limits.maxProjects },
    { label: "Mots-clés", used: me.usage.keywords, max: me.limits.maxKeywords },
    { label: "Utilisateurs", used: me.usage.users, max: me.limits.maxUsers },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">{me.organization.name}</h1>
        <p className="text-sm text-text-2">
          Plan {me.organization.plan} · {me.organization.subscriptionStatus}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {cards.map((c) => (
          <div key={c.label} className="glass rounded-xl p-5">
            <p className="text-sm text-text-2">{c.label}</p>
            <p className="mt-2 font-mono text-2xl">
              {c.used}
              <span className="text-base text-text-2">
                {" "}
                / {c.max ?? "∞"}
              </span>
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
