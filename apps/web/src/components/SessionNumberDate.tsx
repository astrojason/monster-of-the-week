"use client";

const INPUT = "w-full bg-background border border-border rounded px-3 py-2 text-sm focus:outline-none focus:border-accent";

/** The session number and date inputs shared by the new and edit session dialogs. */
export function SessionNumberDate<T extends { sessionNumber: number; date: string }>({
  form,
  setForm,
}: {
  form: T;
  setForm: (form: T) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <div>
        <label className="block text-xs text-muted mb-1">Session #</label>
        <input
          type="number"
          value={form.sessionNumber}
          onChange={(e) => setForm({ ...form, sessionNumber: parseInt(e.target.value) || 1 })}
          className={INPUT}
          min={1}
        />
      </div>
      <div>
        <label className="block text-xs text-muted mb-1">Date</label>
        <input
          type="date"
          value={form.date}
          onChange={(e) => setForm({ ...form, date: e.target.value })}
          className={INPUT}
        />
      </div>
    </div>
  );
}
