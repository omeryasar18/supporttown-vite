import { useState } from "react";
import { CATEGORIES, POST_TYPES } from "../data/constants.js";
import { PHOTO_ACCEPT, prepareImage } from "../utils/image.js";

function PhotoPicker({ photo, onChange, onError }) {
  const [busy, setBusy] = useState(false);

  const pick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow choosing the same file again
    if (!file) return;
    setBusy(true);
    onError("");
    try {
      onChange(await prepareImage(file));
    } catch (err) {
      onError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="photo-field">
      <span>Photo <span className="optional">(optional)</span></span>
      {photo ? (
        <div className="photo-preview">
          <img src={photo} alt="Selected photo preview" />
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => onChange(null)}>Remove photo</button>
        </div>
      ) : (
        <label className="photo-drop">
          <input type="file" accept={PHOTO_ACCEPT} onChange={pick} disabled={busy} />
          <span>{busy ? "Preparing photo…" : "📷 Add a photo"}</span>
          <small className="hint">JPEG, PNG or WebP · location data is removed</small>
        </label>
      )}
    </div>
  );
}

export default function PostForm({ initialType = "need", onSubmit }) {
  const [form, setForm] = useState({
    type: initialType,
    category: initialType === "idea" ? "community" : "groceries",
    title: "",
    body: "",
    photo: null,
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
      <PhotoPicker photo={form.photo} onChange={(photo) => setForm((f) => ({ ...f, photo }))} onError={setError} />
      <div className="notice">
        🛡️ Help on supportTown is free: posts can't ask for money or bank details.
        <br />📍 Your post is shown at an approximate location (±150 m).
      </div>
      {error && <p className="form-error">{error}</p>}
      <button className="btn btn-primary btn-block" disabled={busy}>{busy ? "Publishing…" : "Publish"}</button>
    </form>
  );
}
