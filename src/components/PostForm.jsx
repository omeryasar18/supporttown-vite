import { useState } from "react";
import { CATEGORIES, POST_TYPES } from "../data/constants.js";
import { PHOTO_ACCEPT, prepareImage } from "../utils/image.js";
import { useI18n } from "../context/LanguageContext.jsx";

function PhotoPicker({ photo, onChange, onError }) {
  const { t } = useI18n();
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
      onError(t(err.message));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="photo-field">
      <span>{t("photo.label")} <span className="optional">{t("common.optional")}</span></span>
      {photo ? (
        <div className="photo-preview">
          <img src={photo} alt={t("photo.previewAlt")} />
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => onChange(null)}>{t("photo.remove")}</button>
        </div>
      ) : (
        <label className="photo-drop">
          <input type="file" accept={PHOTO_ACCEPT} onChange={pick} disabled={busy} />
          <span>{busy ? t("photo.preparing") : t("photo.add")}</span>
          <small className="hint">{t("photo.hint")}</small>
        </label>
      )}
    </div>
  );
}

export default function PostForm({ initialType = "need", onSubmit }) {
  const { t } = useI18n();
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
        {Object.entries(POST_TYPES).map(([key, pt]) => (
          <button
            type="button"
            key={key}
            className={"segment" + (form.type === key ? " active" : "")}
            onClick={() => setForm({ ...form, type: key })}
          >
            {pt.icon} {t(key === "need" ? "postForm.needButton" : "postForm.ideaButton")}
          </button>
        ))}
      </div>
      <label>
        {t("postForm.title")}
        <input
          required
          minLength={5}
          maxLength={80}
          value={form.title}
          onChange={set("title")}
          placeholder={t(isNeed ? "postForm.titleNeed" : "postForm.titleIdea")}
          autoFocus
        />
      </label>
      <label>
        {t("postForm.category")}
        <select value={form.category} onChange={set("category")}>
          {Object.entries(CATEGORIES).map(([k, c]) => (
            <option key={k} value={k}>{c.icon} {t(`cat.${k}`)}</option>
          ))}
        </select>
      </label>
      <label>
        {t("postForm.description")}
        <textarea
          required
          minLength={10}
          maxLength={500}
          rows={4}
          value={form.body}
          onChange={set("body")}
          placeholder={t(isNeed ? "postForm.descNeed" : "postForm.descIdea")}
        />
        <small className="hint">{form.body.length}/500</small>
      </label>
      <PhotoPicker photo={form.photo} onChange={(photo) => setForm((f) => ({ ...f, photo }))} onError={setError} />
      <div className="notice">
        {t("postForm.notice1")}
        <br />{t("postForm.notice2")}
      </div>
      {error && <p className="form-error">{error}</p>}
      <button className="btn btn-primary btn-block" disabled={busy}>{busy ? t("postForm.publishing") : t("postForm.publish")}</button>
    </form>
  );
}
