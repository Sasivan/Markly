"use client";

import * as React from "react";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/empty-state";
import { clientLog } from "@/lib/logger";

interface ChartErrorBoundaryProps {
  children: React.ReactNode;
  title?: string;
  description?: string;
  className?: string;
}

interface ChartErrorBoundaryState {
  hasError: boolean;
  resetKey: number;
}

export class ChartErrorBoundary extends React.Component<
  ChartErrorBoundaryProps,
  ChartErrorBoundaryState
> {
  constructor(props: ChartErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, resetKey: 0 };
  }

  static getDerivedStateFromError(): Partial<ChartErrorBoundaryState> {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    clientLog.error("Visualization error boundary caught error:", {
      message: error.message,
      componentStack: info.componentStack,
    });
  }

  private handleRetry = () => {
    this.setState((prev) => ({ hasError: false, resetKey: prev.resetKey + 1 }));
  };

  render() {
    if (this.state.hasError) {
      return (
        <ErrorState
          title={this.props.title || "Visualization failed to render"}
          description={
            this.props.description ||
            "This view encountered an unexpected error. Your bookmark data is safe."
          }
          className={this.props.className}
          action={
            <Button type="button" size="sm" variant="outline" onClick={this.handleRetry} className="h-8 gap-1.5 text-xs">
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Retry</span>
            </Button>
          }
        />
      );
    }

    return <React.Fragment key={this.state.resetKey}>{this.props.children}</React.Fragment>;
  }
}
