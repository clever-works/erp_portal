"use client";

import { useState } from "react";
import { headcountByYear, months } from "@/lib/data";
import { Card, PanelHeader } from "@/components/ui/Card";

const years = Object.keys(headcountByYear).map(Number).sort((a, b) => b - a);

/** Monthly headcount bar chart: the chosen year next to the year before it. Values are % of a 300-person scale. */
export default function WorkforceChart({ className = "" }: { className?: string }) {
  const [year, setYear] = useState(years[0]);
  const current = headcountByYear[year] ?? [];
  const previous = headcountByYear[year - 1];
  return <Card className={className}>
    <PanelHeader title="Workforce overview" subtitle={`Headcount through ${year}${previous ? ` compared with ${year - 1}` : ""}`}
      action={<div className="panel-tools"><div className="legend"><span><i className="current" /> {year}</span>{previous && <span><i /> {year - 1}</span>}</div>
        <select className="filterselect chart-select" aria-label="Chart year" value={year} onChange={(e) => setYear(Number(e.target.value))}>{years.map((y) => <option key={y} value={y}>{y}</option>)}</select></div>} />
    <div className="chart-wrap">
      <div className="chart-axis" aria-hidden="true">{[300, 200, 100, 0].map((v) => <span key={v}>{v}</span>)}</div>
      <div className="chart-body">
        <div className="chart" role="img" aria-label={`Workforce overview bar chart for ${year}${previous ? ` compared with ${year - 1}` : ""}, January through December`}>
          {months.map((month, i) => <div className="barcol" key={month} data-tip={`${month} ${year}: ${current[i] * 3}${previous ? ` · ${year - 1}: ${previous[i] * 3}` : ""}`} aria-hidden="true">
            <div className="bar current" style={{ height: `${current[i]}%` }} />
            {previous && <div className="bar last" style={{ height: `${previous[i]}%` }} />}
          </div>)}
        </div>
        <div className="months" aria-hidden="true">{months.map((month) => <span key={month}>{month}</span>)}</div>
      </div>
    </div>
  </Card>;
}
