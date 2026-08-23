import React from "react";

interface Props {
  children: React.ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
    };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error("[ErrorBoundary] Uncaught error:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="w-full h-full min-h-screen flex flex-col items-center justify-center bg-[#FDFBF7] text-[#2D2A26] p-6 text-center select-none font-sans">
          <div className="w-16 h-16 rounded-3xl bg-[#FF667D]/10 text-[#FF667D] flex items-center justify-center text-3xl font-black mb-4">
            !
          </div>
          <h1 className="text-2xl font-black mb-2">Something went wrong</h1>
          <p className="text-sm text-[#827D73] max-w-md mb-6">
            Arrowly encountered an unexpected issue while loading.
          </p>
          <button
            onClick={() => {
              this.setState({ hasError: false, error: null });
              window.location.reload();
            }}
            className="px-6 py-3 rounded-2xl bg-[#7C5CFC] text-white font-bold text-base shadow-lg shadow-[#7C5CFC]/30 hover:bg-[#684be6] active:scale-95 transition-all"
          >
            Reload Game
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
