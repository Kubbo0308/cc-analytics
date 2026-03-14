import { FilterOptions } from "./analytics";

type SearchParams = { [key: string]: string | string[] | undefined };

/** Shared page props type for all Next.js App Router pages with searchParams */
export interface PageProps {
  searchParams: Promise<SearchParams>;
}

/** Extract FilterOptions from Next.js searchParams (shared across all pages) */
export function parseFilterParams(params: SearchParams): FilterOptions {
  return {
    dateFrom: typeof params.dateFrom === "string" ? params.dateFrom : undefined,
    dateTo: typeof params.dateTo === "string" ? params.dateTo : undefined,
    project: typeof params.project === "string" ? params.project : undefined,
    model: typeof params.model === "string" ? params.model : undefined,
  };
}
