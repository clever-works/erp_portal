import type { ReactNode } from "react";
import type { Dataset } from "@/lib/types";
import TableActionMenu from "@/components/ui/TableActionMenu";
import Paged from "@/components/ui/Paged";
import ModuleCell from "./ModuleCell";

/**
 * Generic records table with a per-row "View details" menu.
 * `resetKey` is the search text: changing it goes back to the first 25 rows.
 * `rowAction` adds a visible button per row (e.g. Download on Documents).
 */
export default function DataTable({ title, data, rows, onView, rowAction, resetKey }: { title: string; data: Dataset; rows: string[][]; onView: (row: string[]) => void; rowAction?: (row: string[]) => ReactNode; resetKey?: string }) {
  return <Paged rows={rows} resetKey={resetKey}>{(visible) => <div className="tablewrap" role="region" aria-label={`${title} records`} tabIndex={0}>
    <table className="table" aria-label={`${title} data`}>
      <thead><tr>{data.columns.map((column) => <th scope="col" key={column}>{column}</th>)}{rowAction && <th scope="col"><span className="sr-only">Download</span></th>}<th scope="col" className="actions-col"><span className="sr-only">Actions</span></th></tr></thead>
      <tbody>{visible.map((row) => <tr key={row[0]}>
        {row.map((cell, i) => <td key={i} className={i === 0 ? "strong-cell" : ""}><ModuleCell column={data.columns[i]} value={cell} /></td>)}
        {rowAction && <td className="nowrap">{rowAction(row)}</td>}
        <td className="actions-col"><TableActionMenu label={row[0]}>
          <button aria-label={`View details for ${row[0]}`} onClick={() => onView(row)}>View details</button>
        </TableActionMenu></td>
      </tr>)}</tbody>
    </table>
  </div>}</Paged>;
}
