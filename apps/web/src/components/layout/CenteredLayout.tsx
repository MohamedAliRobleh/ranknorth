import type { ReactNode } from "react";

export function CenteredLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-full flex-col items-center justify-center gap-8 px-6 py-12">
      <div className="text-center">
        <h1 className="text-3xl font-semibold tracking-tight">
          Rank<span className="text-primary">North</span>
        </h1>
        <p className="mt-1 font-mono text-xs uppercase tracking-[0.3em] text-text-2">
          SEO Intelligence
        </p>
      </div>
      {children}
    </div>
  );
}
