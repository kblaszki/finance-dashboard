import { Outlet, useParams } from "react-router-dom";
import { HubTabs } from "./ui/HubTabs";

function currentWarsawYear(): number {
  const ymd = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Warsaw",
    year: "numeric",
  }).format(new Date());
  return Number(ymd);
}

export function TaxLayout() {
  const params = useParams();
  const yearParam = Number(params.year);
  const year =
    Number.isInteger(yearParam) && yearParam >= 2000 && yearParam <= 2100
      ? yearParam
      : currentWarsawYear();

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
        ]}
      />
      <Outlet />
    </div>
  );
}
