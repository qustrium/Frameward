import React from 'react';

interface Props {
  children: React.ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('Frameward ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0A0B0E] text-[#F4F1EA] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-[#13151B] border border-white/10 rounded-xl p-8 space-y-4">
            <h1 className="text-2xl font-semibold tracking-tight">Something went wrong</h1>
            <p className="text-sm text-[#A6A39B] leading-relaxed">
              Frameward encountered an unexpected state while syncing or rendering your catalog.
            </p>
            <div className="bg-[#0A0B0E] border border-white/10 rounded-lg p-3 text-xs font-mono text-[#E07A5F] break-words">
              {this.state.message}
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 text-sm font-medium bg-[#D8A85A] text-[#0A0B0E] rounded-lg hover:bg-[#E2B972] transition-colors cursor-pointer"
            >
              Reload Application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
