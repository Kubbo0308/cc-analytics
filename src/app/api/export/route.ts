import { NextRequest, NextResponse } from "next/server";
import { getSessions } from "@/lib/analytics/aggregator";
import { sessionsToCSV } from "@/lib/export/csv-exporter";
import { FilterOptions } from "@/lib/types/analytics";

const MAX_PARAM_LEN = 256;

function safeParam(v: string | null): string | undefined {
  if (!v) return undefined;
  const s = v.trim().slice(0, MAX_PARAM_LEN);
  return s || undefined;
}

function isValidDate(v: string | undefined): boolean {
  if (!v) return true;
  return /^\d{4}-\d{2}-\d{2}$/.test(v);
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  // Localhost-only check: exact match with optional port to prevent localhost.evil.com bypass
  const host = request.headers.get("host") ?? "";
  if (!/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host)) {
    return new NextResponse("Forbidden", { status: 403 });
  }

  const searchParams = request.nextUrl.searchParams;
  const dateFrom = safeParam(searchParams.get("dateFrom"));
  const dateTo = safeParam(searchParams.get("dateTo"));

  if (!isValidDate(dateFrom) || !isValidDate(dateTo)) {
    return new NextResponse("Invalid date format", { status: 400 });
  }

  const filters: FilterOptions = {
    dateFrom,
    dateTo,
    project: safeParam(searchParams.get("project")),
    model: safeParam(searchParams.get("model")),
  };

  try {
    const sessions = await getSessions(filters);
    const csv = sessionsToCSV(sessions);
    const filename = `cc-analytics-${new Date().toISOString().split("T")[0]}.csv`;

    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json(
      { error: "Export failed", detail: message },
      { status: 500 }
    );
  }
}
