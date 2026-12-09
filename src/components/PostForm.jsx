import { useState } from "react";
import { CATEGORIES, POST_TYPES } from "../data/constants.js";

export default function PostForm({ initialType = "need", onSubmit }) {
  const [form, setForm] = useState({
    type: initialType,
    category: initialType === "idea" ? "community" : "groceries",
    title: "",
    body: "",
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await onSubmit(form);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  const isNeed = form.type === "need";

  return (
    <form onSubmit={submit}>
      <div className="segmented">
        {Object.entries(POST_TYPES).map(([key, t]) => (
          <button
            type="button"
            key={key}
            className={"segment" + (form.type === key ? " active" : "")}
            onClick={() => setForm({ ...form, type: key })}
          >
            {t.icon} {key === "need" ? "I need help" : "I have an idea"}
          </button>
        ))}
      </div>
      <label>
        Title
        <input
          required
          minLength={5}
          maxLength={80}
          value={form.title}
          onChange={set("title")}
          placeholder={isNeed ? "e.g. Weekly grocery shopping" : "e.g. Neighborhood tool library"}
          autoFocus
        />
      </label>
      <label>
        Category
        <select value={form.category} onChange={set("category")}>
          {Object.entries(CATEGORIES).map(([k, c]) => (
            <option key={k} value={k}>{c.icon} {c.label}</option>
          ))}
        </select>
      </label>
      <label>
        Description
        <textarea
          required
          minLength={10}
          maxLength={500}
          rows={4}
          value={form.body}
          onChange={set("body")}
          placeholder={isNeed ? "What do you need, and when?" : "Describe your idea and how neighbors can join in."}
        />
        <small className="hint">{form.body.length}/500</small>
      </label>
      <div className="notice">
        🛡️ Help on supportTown is free: posts can't ask for money or bank details.
        <br />📍 Your post is shown at an approximate location (±150 m).
      </div>
      {error && <p className="form-error">{error}</p>}
      <button className="btn btn-primary btn-block" disabled={busy}>{busy ? "Publishing…" : "Publish"}</button>
    </form>
  );
}
