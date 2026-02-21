import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends React.Component<
  React.PropsWithChildren,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  handleRetry = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-black flex items-center justify-center p-8">
          <div className="nes-container is-dark is-rounded with-title" style={{ maxWidth: 480 }}>
            <p className="title text-red-500">GAME OVER</p>
            <div className="text-center">
              <p className="text-red-400 mb-4">
                <i className="nes-icon close is-small" /> A critical error occurred!
              </p>
              <p className="text-[10px] text-gray-400 mb-4 break-all">
                {this.state.error?.message ?? 'Unknown error'}
              </p>
              <button
                type="button"
                className="nes-btn is-primary"
                onClick={this.handleRetry}
              >
                RETRY
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
