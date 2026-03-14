"use client";

import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FilterOptions } from "@/lib/types/analytics";

interface ExportButtonProps {
  filters?: FilterOptions;
}

export function ExportButton({ filters }: ExportButtonProps) {
  const handleExport = () => {
    const params = new URLSearchParams();
    if (filters?.dateFrom) params.set("dateFrom", filters.dateFrom);
    if (filters?.dateTo) params.set("dateTo", filters.dateTo);
    if (filters?.project) params.set("project", filters.project);
    if (filters?.model) params.set("model", filters.model);
    const query = params.toString();
    window.open(`/api/export${query ? `?${query}` : ""}`, "_blank");
  };

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={handleExport}
      className="text-zinc-400 border-zinc-700 hover:bg-zinc-800"
    >
      <Download className="h-4 w-4 mr-2" aria-hidden="true" />
      Export CSV
    </Button>
  );
}
