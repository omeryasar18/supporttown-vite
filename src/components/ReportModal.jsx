import { useState } from "react";
import Modal from "./Modal.jsx";
import { api } from "../api.js";
import { useToast } from "../context/ToastContext.jsx";
import { REPORT_REASONS } from "../data/constants.js";

const TYPE_LABELS = { post: "post", event: "event", user: "member", message: "message" };

export default function ReportModal({ target, onClose, onDone }) {
  const toast = useToast();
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
          ? "Thanks for reporting. We also blocked this member for you."
          : "Thanks for reporting. We'll review it."
      );
      onDone?.();
      onClose();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <Modal title={`Report ${TYPE_LABELS[target.type]}`} onClose={onClose}>
      {target.label && <p className="report-target">“{target.label}”</p>}
      <form onSubmit={submit}>
        <fieldset className="radio-list">
          {Object.entries(REPORT_REASONS).map(([key, label]) => (
            <label key={key} className="radio">
              <input type="radio" name="reason" value={key} checked={reason === key} onChange={() => setReason(key)} />
              {label}
            </label>
          ))}
        </fieldset>
        <label>
          Details <span className="optional">(optional)</span>
          <textarea rows={3} maxLength={500} value={details} onChange={(e) => setDetails(e.target.value)} placeholder="What happened?" />
        </label>
        {error && <p className="form-error">{error}</p>}
        <button className="btn btn-primary btn-block" disabled={busy}>{busy ? "Sending…" : "Send report"}</button>
      </form>
    </Modal>
  );
}
