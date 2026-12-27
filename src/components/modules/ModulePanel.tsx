"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { downloadCsv, fileSlug } from "@/lib/utils";
import type { Dataset } from "@/lib/types";
import { Card, PanelHeader } from "@/components/ui/Card";
import SearchBox from "@/components/ui/SearchBox";
import DataTable from "./DataTable";
import RecordDetailsModal from "./RecordDetailsModal";

/** Searchable records page used by Departments. Export downloads the rows currently shown. */
export default function ModulePanel({ page, notify, dataset: data }: { page: string; notify: (message: string) => void; dataset: Dataset }) {
  const [term, setTerm] = useState("");
  const [selectedRow, setSelectedRow] = useState<string[] | null>(null);
  const filtered = data.rows.filter((row) => row.join(" ").toLowerCase().includes(term.toLowerCase()));

  return <>
    <div className="filters">
      <SearchBox label={`Search ${page.toLowerCase()}`} placeholder={`Search ${page.toLowerCase()}…`} value={term} onChange={setTerm} />
      <button className="outline filters-end" disabled={filtered.length === 0} onClick={() => {
        downloadCsv(`${[fileSlug(page), term.trim() && `search-${fileSlug(term)}`].filter(Boolean).join("-")}.csv`, data.columns, filtered);
        notify(`${filtered.length} ${page.toLowerCase()} record${filtered.length === 1 ? "" : "s"} exported`);
      }}><Download size={15} aria-hidden="true" /> Export CSV</button>
    </div>
    <Card flush>
      <PanelHeader padded title={`${page} overview`} subtitle={`${filtered.length} records in your workspace`} liveSubtitle />
      <DataTable title={page} data={data} rows={filtered} resetKey={`${page}|${term}`} onView={setSelectedRow} />
      {filtered.length === 0 && <div className="emptystate" role="status">{data.rows.length ? "No records match your search." : "Nothing has been added yet."}</div>}
    </Card>
    {selectedRow && <RecordDetailsModal page={page} columns={data.columns} row={selectedRow} onClose={() => setSelectedRow(null)} />}
  </>;
}
