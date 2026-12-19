import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred while loading the store.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('Application render error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F7F9F7] px-4 text-[#16211A]">
          <div className="max-w-md w-full bg-white border border-[#E1E8E3] rounded-2xl p-8 text-center shadow-sm">
            <h1 className="text-xl font-bold text-[#14532D]">RAJIN BAZAR</h1>
            <p className="mt-3 text-sm text-[#526157]">
              Something went wrong while loading this page. Please reload to try again.
            </p>
            {this.state.message && (
              <p className="mt-3 text-xs font-mono text-red-700 bg-red-50 border border-red-100 rounded-lg p-2.5 break-words">
                {this.state.message}
              </p>
            )}
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 px-5 py-2.5 rounded-lg bg-[#14532D] text-white text-sm font-medium hover:bg-[#166534] cursor-pointer"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
