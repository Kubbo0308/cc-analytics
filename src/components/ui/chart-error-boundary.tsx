"use client";

import React from "react";
import { AlertTriangle } from "lucide-react";

interface ChartErrorBoundaryProps {
  children: React.ReactNode;
  title?: string;
}

interface ChartErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ChartErrorBoundary extends React.Component<
  ChartErrorBoundaryProps,
  ChartErrorBoundaryState
> {
  constructor(props: ChartErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: "" };
  }

  static getDerivedStateFromError(error: unknown): ChartErrorBoundaryState {
    const errorMessage =
      error instanceof Error ? error.message : "An unexpected error occurred";
    return { hasError: true, errorMessage };
  }

  override componentDidCatch(error: unknown, info: React.ErrorInfo): void {
    console.error("[ChartErrorBoundary] Chart rendering error:", error, info);
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="flex flex-col items-center justify-center gap-3 rounded-md border border-zinc-800 bg-zinc-900/50 px-6 py-10 text-center">
          <AlertTriangle className="h-6 w-6 text-amber-500" />
          <div className="space-y-1">
            <p className="text-sm font-medium text-zinc-300">
              {this.props.title ? `"${this.props.title}" failed to render` : "Chart failed to render"}
            </p>
            <p className="max-w-xs text-xs text-zinc-500">{this.state.errorMessage}</p>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
