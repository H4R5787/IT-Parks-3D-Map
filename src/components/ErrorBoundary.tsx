import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Unexpected rendering error occurred.',
    };
  }

  override componentDidCatch(error: Error) {
    console.error('Campus3D Atlas runtime error:', error);
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleResetStorage = () => {
    try {
      window.localStorage.clear();
    } catch {
      // Ignore storage access restrictions
    }
    window.location.reload();
  };

  override render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex min-h-screen w-full items-center justify-center bg-slate-50 p-6 text-slate-900">
        <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h1 className="text-base font-bold tracking-tight text-slate-950">
            Unable to render Campus3D Atlas
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-slate-600">
            {this.state.message}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={this.handleReload}
              className="h-9 cursor-pointer rounded-lg bg-slate-900 px-4 text-xs font-semibold text-white transition-colors hover:bg-slate-800"
            >
              Reload app
            </button>
            <button
              type="button"
              onClick={this.handleResetStorage}
              className="h-9 cursor-pointer rounded-lg border border-slate-200 bg-white px-4 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              Clear saved data &amp; reload
            </button>
          </div>
        </div>
      </div>
    );
  }
}
