"use client";

import { useState } from "react";
import { formatClock, formatDay, formatHours, type AttendanceRecord } from "@/lib/attendance";
import Badge from "@/components/ui/Badge";

/** Attendance rows: date and/or employee, status (or `statusOf`'s label), status, check-in, check-out, hours and overtime (hours beyond the working hours set in Settings). Long lists load 40 rows at a time. */
export default function AttendanceTable({ records, showDate = true, showEmployee = true, statusOf, soFar = true, pageSize = 40, emptyText = "No attendance records for this period." }: { records: AttendanceRecord[]; showDate?: boolean; showEmployee?: boolean; statusOf?: (record: AttendanceRecord) => string; soFar?: boolean; pageSize?: number; emptyText?: string }) {
  const [visible, setVisible] = useState(pageSize);
  const rows = records.slice(0, visible);
  if (!records.length) return <div className="emptystate">{emptyText}</div>;
  return <>
    <div className="tablewrap" role="region" aria-label="Attendance records" tabIndex={0}>
      <table className="table" aria-label="Attendance">
        <thead><tr>
          {showDate && <th scope="col">Date</th>}
          {showEmployee && <th scope="col">Employee</th>}
          <th scope="col">Status</th><th scope="col">Check in</th><th scope="col">Check out</th><th scope="col">Hours</th><th scope="col" title="Overtime: hours worked beyond the standard working hours">OT</th>
        </tr></thead>
        <tbody>{rows.map((record) => <tr key={`${record.date}-${record.employeeId}`}>
          {showDate && <td className="nowrap">{formatDay(record.date)}</td>}
          {showEmployee && <td className="strong-cell">{record.name}</td>}
          <td><Badge value={statusOf ? statusOf(record) : record.status} /></td>
          <td className="nowrap">{formatClock(record.checkIn)}</td>
          <td className="nowrap">{record.live ? <Badge value="Working" /> : formatClock(record.checkOut)}</td>
          <td className="nowrap"><span className={record.minutes || record.live ? "num-cell" : "muted-cell"}>{record.live ? `${Math.floor(record.minutes / 60)}h ${String(record.minutes % 60).padStart(2, "0")}m${soFar ? " so far" : ""}` : formatHours(record.minutes)}</span></td>
          <td className="nowrap"><span className={record.overtime ? "num-cell ot-cell" : "muted-cell"}>{record.overtime ? `${formatHours(record.overtime)}${record.live && soFar ? " so far" : ""}` : "—"}</span></td>
        </tr>)}</tbody>
      </table>
    </div>
    {records.length > visible && <div className="table-more"><button className="outline" onClick={() => setVisible(visible + pageSize)}>Show more ({records.length - visible} left)</button></div>}
  </>;
}
