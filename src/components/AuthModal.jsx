import { useEffect, useState } from "react";
import Modal from "./Modal.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useToast } from "../context/ToastContext.jsx";
import { useI18n } from "../context/LanguageContext.jsx";

export default function AuthModal({ mode: initialMode, onClose }) {
  const { login, register, resendVerification } = useAuth();
  const toast = useToast();
  const { t } = useI18n();
  const [mode, setMode] = useState(initialMode);
  const [form, setForm] = useState({ name: "", email: "", password: "", neighborhood: "", website: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [verificationEmail, setVerificationEmail] = useState("");
  const [emailSent, setEmailSent] = useState(false);
  const [verificationError, setVerificationError] = useState("");
  const [resendNotice, setResendNotice] = useState("");

  useEffect(() => {
    setMode(initialMode);
    setVerificationEmail("");
    setEmailSent(false);
  }, [initialMode]);

  const set = (key) => (e) => setForm((current) => ({ ...current, [key]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (mode === "login") {
        const user = await login(form.email, form.password);
        toast(t("auth.welcomeBackName", { name: user.name.split(" ")[0] }));
        onClose();
      } else {
        const result = await register(form);
        if (result.user) {
          toast(t("auth.welcomeName", { name: result.user.name.split(" ")[0] }));
          onClose();
          return;
        }
        setVerificationEmail(result.email);
        setEmailSent(true);
        setVerificationError("");
      }
    } catch (err) {
      if (mode === "login" && err.status === 403 && err.serverMessage === "Please verify your email before logging in.") {
        setVerificationEmail(form.email.trim());
        setEmailSent(false);
        setResendNotice(t("auth.needsVerification"));
      } else if (mode === "register" && err.status === 502) {
        setVerificationEmail(form.email.trim());
        setEmailSent(false);
        setVerificationError(err.message);
      } else {
        setError(err.message);
      }
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    setBusy(true);
    setEmailSent(false);
    setVerificationError("");
    setResendNotice("");
    try {
      await resendVerification(verificationEmail);
      setEmailSent(true);
      setResendNotice(t("auth.freshLink"));
    } catch (err) {
      setVerificationError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={t(verificationEmail ? "auth.checkInbox" : mode === "login" ? "auth.welcomeBack" : "auth.join")} onClose={onClose}>
      {verificationEmail ? (
        <div className="auth-confirmation">
          <div className="auth-icon" aria-hidden="true">✉</div>
          <p className="auth-intro">{t(emailSent ? "auth.sentTo" : "auth.requestFor")}</p>
          <strong className="auth-email">{verificationEmail}</strong>
          <p className="auth-intro">{t("auth.confirm")}</p>
          {verificationError && <p className="form-error" role="alert">{verificationError}</p>}
          {resendNotice && <p className="notice" role="status">{resendNotice}</p>}
          <button type="button" className="btn btn-primary btn-block" onClick={resend} disabled={busy}>
            {busy ? t("auth.pleaseWait") : t("auth.resend")}
          </button>
          <button type="button" className="link-btn auth-back" onClick={() => {
            setVerificationEmail("");
            setEmailSent(false);
            setVerificationError("");
            setResendNotice("");
            setMode("register");
          }}>{t("auth.differentEmail")}</button>
        </div>
      ) : (
        <>
          <p className="auth-intro">
            {t(mode === "login" ? "auth.introLogin" : "auth.introRegister")}
          </p>
          <div className="tabs tabs-sm" role="tablist" aria-label={t("auth.tabs")}>
            <button type="button" role="tab" aria-selected={mode === "login"} className={"tab" + (mode === "login" ? " active" : "")} onClick={() => { setMode("login"); setError(""); }}>{t("common.login")}</button>
            <button type="button" role="tab" aria-selected={mode === "register"} className={"tab" + (mode === "register" ? " active" : "")} onClick={() => { setMode("register"); setError(""); }}>{t("auth.createAccount")}</button>
          </div>

          <form onSubmit={submit}>
            {mode === "register" && (
              <label>
                {t("auth.fullName")}
                <input required minLength={2} maxLength={40} value={form.name} onChange={set("name")} autoComplete="name" autoFocus />
              </label>
            )}
            <label>
              {t("auth.email")}
              <input required type="email" maxLength={120} value={form.email} onChange={set("email")} autoComplete="email" autoFocus={mode === "login"} />
            </label>
            <label>
              {t("auth.password")}
              <span className="auth-password">
                <input
                  required
                  type={showPassword ? "text" : "password"}
                  minLength={mode === "register" ? 8 : 1}
                  maxLength={100}
                  value={form.password}
                  onChange={set("password")}
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                />
                <button type="button" className="auth-password-toggle" onClick={() => setShowPassword((visible) => !visible)} aria-label={t(showPassword ? "auth.hidePassword" : "auth.showPassword")}>
                  {t(showPassword ? "auth.hide" : "auth.show")}
                </button>
              </span>
              {mode === "register" && <small className="hint">{t("auth.passwordHint")}</small>}
            </label>
            {mode === "register" && (
              <label>
                {t("auth.neighborhood")} <span className="optional">{t("common.optional")}</span>
                <input maxLength={60} value={form.neighborhood} onChange={set("neighborhood")} placeholder={t("auth.neighborhoodPh")} autoComplete="address-level3" />
              </label>
            )}

            <input className="honeypot" tabIndex={-1} autoComplete="off" value={form.website} onChange={set("website")} aria-hidden="true" />
            {error && <p className="form-error" role="alert">{error}</p>}
            <button className="btn btn-primary btn-block auth-submit" disabled={busy}>
              {busy ? t("auth.pleaseWait") : t(mode === "login" ? "common.login" : "auth.createAccount")}
            </button>
            {mode === "register" && <p className="auth-footnote">{t("auth.footnote")}</p>}
          </form>
        </>
      )}
    </Modal>
  );
}
