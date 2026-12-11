import { useState } from "react";
import { useI18n } from "../context/LanguageContext.jsx";

export default function EventForm({ onSubmit }) {
  const { t } = useI18n();
  const [form, setForm] = useState({ title: "", place: "", date: "", description: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (new Date(form.date) <= new Date()) {
      setError(t("eventForm.future"));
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
        {t("eventForm.name")}
        <input required minLength={3} maxLength={80} value={form.title} onChange={set("title")} placeholder={t("eventForm.namePh")} autoFocus />
      </label>
      <label>
        {t("eventForm.place")}
        <input required minLength={3} maxLength={80} value={form.place} onChange={set("place")} placeholder={t("eventForm.placePh")} />
      </label>
      <label>
        {t("eventForm.date")}
        <input required type="datetime-local" value={form.date} onChange={set("date")} />
      </label>
      <label>
        {t("eventForm.description")}
        <textarea rows={3} maxLength={500} value={form.description} onChange={set("description")} placeholder={t("eventForm.descPh")} />
      </label>
      {error && <p className="form-error">{error}</p>}
      <button className="btn btn-primary btn-block" disabled={busy}>{busy ? t("eventForm.creating") : t("eventForm.create")}</button>
    </form>
  );
}
