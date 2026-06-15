// Phase 1 shell. Routing, Clerk auth, i18n and the dashboard land in later phases.

export default function App() {
  return (
    <div className="flex min-h-full flex-col items-center justify-center gap-6 px-6 text-center">
      <div className="glass rounded-2xl px-10 py-12">
        <p className="font-mono text-sm uppercase tracking-[0.3em] text-text-2">
          SEO Intelligence
        </p>
        <h1 className="mt-3 text-4xl font-semibold text-text-1">
          Rank<span className="text-primary">North</span>
        </h1>
        <p className="mt-4 max-w-md text-text-2">
          Plateforme SEO multi-tenant pour le marché canadien. Infrastructure prête —
          dashboard et moteurs en cours de construction.
        </p>
        <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-success/30 bg-success/10 px-3 py-1 font-mono text-xs text-success">
          <span className="h-2 w-2 rounded-full bg-success" />
          Phase 1 · Infrastructure
        </div>
      </div>
    </div>
  );
}
