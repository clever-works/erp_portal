import type { Employee } from "@/lib/types";
import { copyValue } from "@/lib/utils";
import { displayCell, sheetColumnsFor } from "@/lib/employeeSheet";
import Badge from "@/components/ui/Badge";
import { MiniAvatar } from "@/components/ui/Avatar";
import TableActionMenu from "@/components/ui/TableActionMenu";
import Paged from "@/components/ui/Paged";

/**
 * Employee table.
 * `compact` (dashboard): employee, email, department, job title, status.
 * `full` (Employees page): every column of the client's Employee Detail sheet, in order. S.No, Employee ID and
 * Employee Name stay pinned while the rest scrolls sideways (only the name is pinned on phones).
 * `resetKey`: the search and filters; changing it goes back to the first 25 rows.
 * `showPay` off (HR portal) leaves out the salary and bank columns.
 */
export default function EmployeeTable({ employees, onSelect, variant = "full", showPay = true, resetKey }: { employees: Employee[]; onSelect: (employee: Employee) => void; variant?: "full" | "compact"; showPay?: boolean; resetKey?: string }) {
  if (variant === "full") return <SheetTable employees={employees} onSelect={onSelect} showPay={showPay} resetKey={resetKey} />;
  return <Paged rows={employees} quiet>{(visible) => <div className="tablewrap" role="region" aria-label="Employee records" tabIndex={0}>
    <table className="table" aria-label="Employee directory">
      <thead><tr>
        <th scope="col">Employee</th><th scope="col">Email</th><th scope="col">Department</th><th scope="col">Job title</th><th scope="col">Status</th>
        <th scope="col" className="actions-col"><span className="sr-only">Actions</span></th>
      </tr></thead>
      <tbody>{visible.map((person) => <tr key={person.id} className={person.status === "Inactive" ? "row-inactive" : undefined}>
        <td><div className="person"><MiniAvatar initials={person.initials} color={person.color} /><div><button className="person-link" onClick={() => onSelect(person)}>{person.name}</button></div></div></td>
        <td className="muted-cell">{person.email}</td>
        <td>{person.department}</td>
        <td className="muted-cell">{person.role}</td>
        <td><Badge value={person.status} /></td>
        <td className="actions-col"><Actions person={person} onSelect={onSelect} /></td>
      </tr>)}</tbody>
    </table>
  </div>}</Paged>;
}

function Actions({ person, onSelect }: { person: Employee; onSelect: (employee: Employee) => void }) {
  return <TableActionMenu label={person.name}>
    <button aria-label={`View ${person.name} profile`} onClick={() => onSelect(person)}>View profile</button>
    <button aria-label={`Copy ${person.name} email`} onClick={() => copyValue(person.email)}>Copy email</button>
    <button aria-label={`Copy ${person.name} phone`} onClick={() => copyValue(person.phone)}>Copy phone</button>
  </TableActionMenu>;
}

const pinned = ["S.No", "Employee ID", "Employee Name"];

function SheetTable({ employees, onSelect, showPay, resetKey }: { employees: Employee[]; onSelect: (employee: Employee) => void; showPay: boolean; resetKey?: string }) {
  const sheetColumns = sheetColumnsFor(showPay);
  return <Paged rows={employees} resetKey={resetKey}>{(visible, offset) => <div className="tablewrap sheet-wrap" role="region" aria-label="Employee details" tabIndex={0}>
    <table className="table sheet-table" aria-label="Employee details">
      <thead><tr>
        {sheetColumns.map((c, i) => <th key={c.header} scope="col" className={[pinned.includes(c.header) ? `pin pin-${i + 1}` : "", c.kind === "money" ? "num-col" : ""].join(" ").trim() || undefined}>{c.header}</th>)}
        <th scope="col" className="actions-col"><span className="sr-only">Actions</span></th>
      </tr></thead>
      <tbody>{visible.map((person, row) => <tr key={person.id} className={person.status === "Inactive" ? "row-inactive" : undefined}>
        {sheetColumns.map((c, i) => {
          const cls = [pinned.includes(c.header) ? `pin pin-${i + 1}` : "", c.kind === "money" ? "num-col" : "", "nowrap"].join(" ").trim();
          if (c.header === "Employee Name") return <th key={c.header} scope="row" className={cls}><div className="person"><MiniAvatar initials={person.initials} color={person.color} /><button className="person-link" onClick={() => onSelect(person)}>{person.name}</button></div></th>;
          if (c.header === "Work Mode") return <td key={c.header} className={cls}><Badge value={person.workMode} /></td>;
          const raw = c.value(person, offset + row);
          return <td key={c.header} className={cls}>{c.kind === "money" ? <span className="num-cell">{raw}</span> : displayCell(c, raw)}</td>;
        })}
        <td className="actions-col"><Actions person={person} onSelect={onSelect} /></td>
      </tr>)}</tbody>
    </table>
  </div>}</Paged>;
}
