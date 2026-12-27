"use client";

import { useMemo, useState } from "react";
import type { Employee } from "@/lib/types";
import { months } from "@/lib/data";
import { localDateKey } from "@/lib/utils";
import { Card, PanelHeader } from "@/components/ui/Card";

/** Years offered in the list, newest first. */
const YEARS_SHOWN = 6;

/** People employed at the end of each month of a year (or today, for this month), from joining and last working dates. Null for months still to come. */
function headcountIn(people: Employee[], year: number, today: Date): (number | null)[] {
  return months.map((_, month) => {
    if (new Date(year, month, 1) > today) return null;
    const monthEnd = new Date(year, month + 1, 0);
    const day = localDateKey(monthEnd < today ? monthEnd : today);
    return people.filter((e) => e.details!.hireDate! <= day && (!e.details?.lastWorkingDate || e.details.lastWorkingDate > day)).length;
  });
}

/** Top of the chart: the highest value rounded up to a number that splits evenly into the four axis labels. */
const scaleFor = (highest: number) => { const step = [1, 2, 5, 10, 20, 25, 50, 100, 200, 500, 1000].find((s) => s * 3 >= highest) ?? Math.ceil(highest / 3); return step * 3; };

/** Monthly headcount bar chart from the employee records: the chosen year next to the year before it. */
export default function WorkforceChart({ employees, className = "" }: { employees: Employee[]; className?: string }) {
  const today = useMemo(() => new Date(), []);
  // Someone marked inactive without a last working date can't be placed on the chart either.
  const dated = employees.filter((e) => e.details?.hireDate && (e.status !== "Inactive" || e.details.lastWorkingDate));
  const undated = employees.filter((e) => e.status !== "Inactive" && !e.details?.hireDate).length;
  const firstYear = Math.min(today.getFullYear(), ...dated.map((e) => Number(e.details!.hireDate!.slice(0, 4))));
  const years = Array.from({ length: Math.min(YEARS_SHOWN, today.getFullYear() - firstYear + 1) }, (_, i) => today.getFullYear() - i);
  const [year, setYear] = useState(years[0]);
  const current = headcountIn(dated, year, today);
  const previous = year > firstYear ? headcountIn(dated, year - 1, today) : undefined;
  const top = scaleFor(Math.max(1, ...current.map((n) => n ?? 0), ...(previous ?? []).map((n) => n ?? 0)));
  const height = (n: number) => ({ height: `${(n / top) * 100}%` });
  return <Card className={className}>
    <PanelHeader title="Workforce overview" subtitle={`Headcount through ${year}${previous ? ` compared with ${year - 1}` : ""}`}
      action={<div className="panel-tools"><div className="legend"><span><i className="current" /> {year}</span>{previous && <span><i /> {year - 1}</span>}</div>
        <select className="filterselect chart-select" aria-label="Chart year" value={year} onChange={(e) => setYear(Number(e.target.value))}>{years.map((y) => <option key={y} value={y}>{y}</option>)}</select></div>} />
    <div className="chart-wrap">
      <div className="chart-axis" aria-hidden="true">{[3, 2, 1, 0].map((n) => <span key={n}>{(top / 3) * n}</span>)}</div>
      <div className="chart-body">
        <div className="chart" role="img" aria-label={`Workforce overview bar chart for ${year}${previous ? ` compared with ${year - 1}` : ""}, January through December`}>
          {months.map((month, i) => { const now = current[i]; const before = previous?.[i]; return <div className="barcol" key={month} data-tip={[now === null ? "" : `${month} ${year}: ${now}`, before == null ? "" : `${year - 1}: ${before}`].filter(Boolean).join(" · ")} aria-hidden="true">
            {!!now && <div className="bar current" style={height(now)} />}
            {!!before && <div className="bar last" style={height(before)} />}
          </div>; })}
        </div>
        <div className="months" aria-hidden="true">{months.map((month) => <span key={month}>{month}</span>)}</div>
      </div>
    </div>
    {undated > 0 && <p className="form-hint">{undated === 1 ? "1 employee has no joining date, so they are not in this chart." : `${undated} employees have no joining date, so they are not in this chart.`}</p>}
  </Card>;
}
