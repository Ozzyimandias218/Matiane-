import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  override componentDidCatch(error: Error): void {
    console.error('Application error caught by ErrorBoundary:', error.message);
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#17112b] text-[#f8f1e2] flex items-center justify-center p-6">
          <div className="artifact-manuscript max-w-md w-full p-6 flex flex-col gap-3">
            <h1 className="text-lg font-extrabold text-[#8c1d32]">
              Chronicle Interrupted
            </h1>
            <p className="text-sm text-[#231814]">
              Something unexpected interrupted this page. Reload to return to today&apos;s chronicle.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-btn bg-[#8c1d32] text-[#f8f1e2] font-bold px-4 py-2 text-sm cursor-pointer self-start"
            >
              Reload
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
