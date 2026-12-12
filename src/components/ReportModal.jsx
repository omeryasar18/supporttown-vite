import { useState } from "react";
import Modal from "./Modal.jsx";
import { api } from "../api.js";
import { useToast } from "../context/ToastContext.jsx";
import { REPORT_REASONS } from "../data/constants.js";
import { useI18n } from "../context/LanguageContext.jsx";

export default function ReportModal({ target, onClose, onDone }) {
  const toast = useToast();
  const { t } = useI18n();
  const [reason, setReason] = useState("scam");
  const [details, setDetails] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api.post("/api/reports", { targetType: target.type, targetId: target.id, reason, details });
      toast(
        reason === "scam" && (target.type === "user" || target.type === "message")
          ? t("report.thanksBlocked")
          : t("report.thanks")
      );
      onDone?.();
      onClose();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <Modal title={t(`report.title.${target.type}`)} onClose={onClose}>
      {target.label && <p className="report-target">“{target.label}”</p>}
      <form onSubmit={submit}>
        <fieldset className="radio-list">
          {REPORT_REASONS.map((key) => (
            <label key={key} className="radio">
              <input type="radio" name="reason" value={key} checked={reason === key} onChange={() => setReason(key)} />
              {t(`report.reason.${key}`)}
            </label>
          ))}
        </fieldset>
        <label>
          {t("report.details")} <span className="optional">{t("common.optional")}</span>
          <textarea rows={3} maxLength={500} value={details} onChange={(e) => setDetails(e.target.value)} placeholder={t("report.detailsPh")} />
        </label>
        {error && <p className="form-error">{error}</p>}
        <button className="btn btn-primary btn-block" disabled={busy}>{busy ? t("report.sending") : t("report.send")}</button>
      </form>
    </Modal>
  );
}
