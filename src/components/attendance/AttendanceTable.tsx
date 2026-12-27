"use client";

import { formatClock, formatDay, formatHours, type AttendanceRecord } from "@/lib/attendance";
import Badge from "@/components/ui/Badge";
import Paged from "@/components/ui/Paged";

/** Attendance rows: date and/or employee, status (or `statusOf`'s label), status, check-in, check-out, hours and overtime (hours beyond the working hours set in Settings). */
export default function AttendanceTable({ records, showDate = true, showEmployee = true, statusOf, soFar = true, emptyText = "No attendance records for this period." }: { records: AttendanceRecord[]; showDate?: boolean; showEmployee?: boolean; statusOf?: (record: AttendanceRecord) => string; soFar?: boolean; emptyText?: string }) {
  if (!records.length) return <div className="emptystate">{emptyText}</div>;
  return <Paged rows={records}>{(visible) => <div className="tablewrap" role="region" aria-label="Attendance records" tabIndex={0}>
      <table className="table" aria-label="Attendance">
        <thead><tr>
          {showDate && <th scope="col">Date</th>}
          {showEmployee && <th scope="col">Employee</th>}
          <th scope="col">Status</th><th scope="col">Check in</th><th scope="col">Check out</th><th scope="col">Hours</th><th scope="col" title="Overtime: hours worked beyond the standard working hours">OT</th>
        </tr></thead>
        <tbody>{visible.map((record) => <tr key={`${record.date}-${record.employeeId}`}>
          {showDate && <td className="nowrap">{formatDay(record.date)}</td>}
          {showEmployee && <td className="strong-cell">{record.name}</td>}
          <td><Badge value={statusOf ? statusOf(record) : record.status} /></td>
          <td className="nowrap">{formatClock(record.checkIn)}</td>
          <td className="nowrap">{record.live ? <Badge value="Working" /> : record.checkIn !== null && record.checkOut === null ? <Badge value="No check-out" /> : formatClock(record.checkOut)}</td>
          <td className="nowrap"><span className={record.minutes || record.live ? "num-cell" : "muted-cell"}>{record.live ? `${Math.floor(record.minutes / 60)}h ${String(record.minutes % 60).padStart(2, "0")}m${soFar ? " so far" : ""}` : formatHours(record.minutes)}</span></td>
          <td className="nowrap"><span className={record.overtime ? "num-cell ot-cell" : "muted-cell"}>{record.overtime ? `${formatHours(record.overtime)}${record.live && soFar ? " so far" : ""}` : "—"}</span></td>
        </tr>)}</tbody>
      </table>
    </div>}</Paged>;
}
