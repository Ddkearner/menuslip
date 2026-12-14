import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'Something went wrong while loading this page.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Menuslip ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#F6F4EF] p-6 text-[#1C1A18]">
          <div className="w-full max-w-[420px] rounded-[8px] border border-[#E6E1D8] bg-white p-6">
            <h1 className="text-[18px] font-semibold">Unable to load page</h1>
            <p className="mt-2 text-[14px] text-[#635E57]">
              Please refresh or check your connection.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 h-[40px] rounded-[6px] bg-[#1F4D3A] px-4 text-[14px] font-medium text-white cursor-pointer"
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
