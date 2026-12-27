"use client";

import { useState, type FormEvent } from "react";
import { X } from "lucide-react";
import type { CrewAssignment, Employee, TimeFix } from "@/lib/types";
import { formatDay } from "@/lib/attendance";
import { dayIsOver, fixFor, fromTimeInput, timeFixError, timesLabel, toTimeInput, workDays, type TimeFixDraft, type WorkDay } from "@/lib/timesheets";
import { localDateKey } from "@/lib/utils";
import Modal, { ModalActions } from "@/components/ui/Modal";

/** The correct check-in and check-out for one day, with a reason. */
function TimeFixForm({ employeeId, day, saveLabel, reasonHint, onSave, onClose }: { employeeId: string; day: WorkDay; saveLabel: string; reasonHint: string; onSave: (draft: TimeFixDraft) => void; onClose: () => void }) {
  const [checkIn, setCheckIn] = useState(toTimeInput(day.checkIn));
  const [checkOut, setCheckOut] = useState(toTimeInput(day.checkOut));
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const newIn = fromTimeInput(checkIn); const newOut = fromTimeInput(checkOut);
    const base = { employeeId, date: day.date, recordedIn: day.checkIn, recordedOut: day.checkOut, reason: reason.trim() };
    const problem = timeFixError({ ...base, newIn, newOut });
    if (problem || newIn === null || newOut === null) { setError(problem); return; }
    onSave({ ...base, newIn, newOut });
  };
  return <form onSubmit={submit} noValidate>
    <p className="time-recorded"><span>Recorded</span> <b><bdi>{timesLabel(day.checkIn, day.checkOut)}</bdi></b></p>
    <div className="time-inputs">
      <div className="formrow"><label htmlFor="time-fix-in">Check-in</label><input id="time-fix-in" type="time" value={checkIn} onChange={(e) => { setCheckIn(e.target.value); setError(""); }} /></div>
      <div className="formrow"><label htmlFor="time-fix-out">Check-out</label><input id="time-fix-out" type="time" value={checkOut} onChange={(e) => { setCheckOut(e.target.value); setError(""); }} /></div>
    </div>
    <div className="formrow"><label htmlFor="time-fix-reason">Reason</label><input id="time-fix-reason" maxLength={200} placeholder={reasonHint} value={reason} onChange={(e) => { setReason(e.target.value); setError(""); }} /></div>
    {error && <p className="auth-error" role="alert">{error}</p>}
    <ModalActions><button type="button" className="outline" onClick={onClose}>Cancel</button><button type="submit" className="primary">{saveLabel}</button></ModalActions>
  </form>;
}

/** Site worker portal: ask to fix one day. */
export function FixMyTimeModal({ employeeId, day, onSave, onClose }: { employeeId: string; day: WorkDay; onSave: (draft: TimeFixDraft) => void; onClose: () => void }) {
  return <Modal labelledBy="fix-my-time-title" onClose={onClose}>
    <h2 id="fix-my-time-title">Fix my time</h2>
    <p>{formatDay(day.date)}</p>
    <TimeFixForm employeeId={employeeId} day={day} saveLabel="Send request" reasonHint="e.g. I forgot to check out" onSave={onSave} onClose={onClose} />
  </Modal>;
}

/** Admin: correct any worker's day directly. The recorded time is kept with the correction. */
export function CorrectTimeModal({ workers, crew, fixes, onSave, onClose }: { workers: Employee[]; crew: CrewAssignment[]; fixes: TimeFix[]; onSave: (draft: TimeFixDraft) => void; onClose: () => void }) {
  const today = localDateKey(new Date());
  const [workerId, setWorkerId] = useState("");
  const [date, setDate] = useState("");
  const worker = workers.find((w) => w.id === workerId);
  const picked = date ? new Date(`${date}T00:00:00`) : null;
  const day = worker && picked && !Number.isNaN(picked.getTime()) ? workDays(worker, crew, picked, picked)[0] : undefined;
  const blocked = !worker || !date ? ""
    : !day ? "Nothing is recorded for this worker on that day. It may be a day off, or they had no site."
    : day.status === "On leave" ? "This worker was on leave that day."
    : !dayIsOver(day) ? "You can correct this day after the worker checks out."
    : fixFor(fixes, worker.id, date)?.status === "Pending" ? "This worker already asked to fix this day. Answer their request instead."
    : "";
  return <Modal labelledBy="correct-time-title" onClose={onClose}>
    <h2 id="correct-time-title">Correct a time</h2>
    <p>It applies right away. The recorded time stays on record.</p>
    <div className="formrow"><label htmlFor="correct-time-worker">Worker</label><select id="correct-time-worker" value={workerId} onChange={(e) => setWorkerId(e.target.value)}><option value="">Select one</option>{workers.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select></div>
    <div className="formrow"><label htmlFor="correct-time-date">Date</label><input id="correct-time-date" type="date" max={today} value={date} onChange={(e) => setDate(e.target.value)} /></div>
    {blocked && <p className="auth-error" role="alert">{blocked}</p>}
    {worker && day && !blocked ? <TimeFixForm key={`${worker.id}|${date}`} employeeId={worker.id} day={day} saveLabel="Save correction" reasonHint="e.g. Phone was not working" onSave={onSave} onClose={onClose} />
      : <ModalActions><button type="button" className="outline" onClick={onClose}>Cancel</button></ModalActions>}
  </Modal>;
}

/** Reject something with a reason the worker can read. */
export function RejectNoteModal({ title, detail, name, onReject, onClose }: { title: string; detail: string; name: string; onReject: (note: string) => void; onClose: () => void }) {
  const [note, setNote] = useState("");
  return <Modal labelledBy="reject-note-title" onClose={onClose}>
    <h2 id="reject-note-title">{title}</h2>
    <p>{detail}</p>
    <form onSubmit={(e) => { e.preventDefault(); onReject(note.trim()); }} noValidate>
      <div className="formrow"><label htmlFor="reject-note">Reason (shown to {name})</label><input id="reject-note" autoFocus maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} /></div>
      <ModalActions><button type="button" className="outline" onClick={onClose}>Cancel</button><button type="submit" className="primary danger"><X size={15} /> Reject</button></ModalActions>
    </form>
  </Modal>;
}
