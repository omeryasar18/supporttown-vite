import { useState } from "react";

export default function EventForm({ onSubmit }) {
  const [form, setForm] = useState({ title: "", place: "", date: "", description: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (new Date(form.date) <= new Date()) {
      setError("Please choose a future date.");
      return;
    }
    setBusy(true);
    try {
      await onSubmit({
        title: form.title,
        place: form.place,
        description: form.description,
        startsAt: new Date(form.date).toISOString(),
      });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit}>
      <label>
        Event name
        <input required minLength={3} maxLength={80} value={form.title} onChange={set("title")} placeholder="e.g. Riverside clean-up" autoFocus />
      </label>
      <label>
        Location
        <input required minLength={3} maxLength={80} value={form.place} onChange={set("place")} placeholder="e.g. Vrelo Bosne, main entrance" />
      </label>
      <label>
        Date and time
        <input required type="datetime-local" value={form.date} onChange={set("date")} />
      </label>
      <label>
        Description
        <textarea rows={3} maxLength={500} value={form.description} onChange={set("description")} placeholder="What will we do, what should people bring?" />
      </label>
      {error && <p className="form-error">{error}</p>}
      <button className="btn btn-primary btn-block" disabled={busy}>{busy ? "Creating…" : "Create"}</button>
    </form>
  );
}
