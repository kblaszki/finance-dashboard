import { Outlet, useParams, useSearchParams } from "react-router-dom";
import { HubTabs } from "./ui/HubTabs";

function currentWarsawYear(): number {
  const ymd = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Warsaw",
    year: "numeric",
  }).format(new Date());
  return Number(ymd);
}

function resolveTaxYear(
  yearRaw: string | undefined,
  queryYear: string | null,
): number {
  for (const raw of [yearRaw, queryYear]) {
    const n = Number(raw);
    if (Number.isInteger(n) && n >= 2000 && n <= 2100) return n;
  }
  return currentWarsawYear();
}

export function TaxLayout() {
  const params = useParams();
  const [searchParams] = useSearchParams();
  const year = resolveTaxYear(params.year, searchParams.get("year"));

  return (
    <div className="page-stack">
      <HubTabs
        ariaLabel="Tax sections"
        items={[
          {
            to: `/tax/${year}/overview`,
            label: "Overview",
            match: `/tax/${year}/overview`,
          },
          {
            to: `/tax/${year}`,
            label: "PIT-38",
            match: `/tax/${year}`,
            end: true,
          },
          {
            to: `/tax/calendar?year=${year}`,
            label: "Calendar",
            match: "/tax/calendar",
          },
        ]}
      />
      <Outlet />
    </div>
  );
}
