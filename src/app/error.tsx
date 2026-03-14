"use client";

import { Card, CardContent } from "@/components/ui/card";
import { AlertCircle } from "lucide-react";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex items-center justify-center min-h-[50vh]">
      <Card className="bg-zinc-900 border-zinc-800 max-w-md w-full">
        <CardContent className="pt-6 text-center space-y-4">
          <AlertCircle className="h-10 w-10 text-red-400 mx-auto" />
          <h2 className="text-lg font-semibold text-zinc-100">
            Failed to load analytics
          </h2>
          <p className="text-sm text-zinc-400">
            {process.env.NODE_ENV === "development"
              ? error.message
              : "An unexpected error occurred while loading data."}
          </p>
          <button
            type="button"
            onClick={reset}
            className="px-4 py-2 text-sm font-medium rounded-md bg-zinc-800 text-zinc-100 hover:bg-zinc-700 transition-colors"
          >
            Try again
          </button>
        </CardContent>
      </Card>
    </div>
  );
}
