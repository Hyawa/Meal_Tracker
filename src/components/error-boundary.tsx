import { Component, type ErrorInfo, type ReactNode } from 'react';
import { BrandMark } from '@/components/brand-mark';
import { Button } from '@/components/ui/button';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  error: Error | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Erro inesperado na interface.', error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;

    return (
      <div className="grid min-h-dvh place-items-center px-6">
        <div className="flex max-w-sm flex-col items-center gap-4 text-center">
          <BrandMark className="size-14 rounded-3xl" />
          <div>
            <p className="text-lg font-semibold tracking-tight">Algo deu errado</p>
            <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">
              Seus dados continuam salvos no dispositivo. Reabra o aplicativo para continuar.
            </p>
            <p className="mt-2 break-words text-[11px] text-muted-foreground/80">
              {this.state.error.message}
            </p>
          </div>
          <Button onClick={() => window.location.reload()}>Reabrir aplicativo</Button>
        </div>
      </div>
    );
  }
}
