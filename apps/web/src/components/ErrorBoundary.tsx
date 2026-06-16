// Top-level error boundary with an on-brand fallback page.
import { Component, type ReactNode } from "react";

type Props = { children: ReactNode };
type State = { hasError: boolean };

export class ErrorBoundary extends Component<Props, State> {
  override state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  override componentDidCatch(error: unknown) {
    console.error("Unhandled UI error:", error);
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-full flex-col items-center justify-center gap-4 px-6 text-center">
          <div className="glass rounded-2xl px-10 py-12">
            <p className="font-mono text-sm uppercase tracking-[0.3em] text-danger">
              Erreur
            </p>
            <h1 className="mt-3 text-2xl font-semibold">
              Une erreur inattendue est survenue
            </h1>
            <p className="mt-2 text-text-2">
              An unexpected error occurred. Please reload the page.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="mt-6 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover"
            >
              Recharger / Reload
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
