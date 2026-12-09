import { useEffect, useState } from "react";
import Modal from "./Modal.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { useToast } from "../context/ToastContext.jsx";

export default function AuthModal({ mode: initialMode, onClose }) {
  const { login, register, resendVerification } = useAuth();
  const toast = useToast();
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
        toast(`Welcome back, ${user.name.split(" ")[0]}!`);
        onClose();
      } else {
        const result = await register(form);
        if (result.user) {
          toast(`Welcome, ${result.user.name.split(" ")[0]}!`);
          onClose();
          return;
        }
        setVerificationEmail(result.email);
        setEmailSent(true);
        setVerificationError("");
      }
    } catch (err) {
      if (mode === "login" && err.status === 403 && err.message === "Please verify your email before logging in.") {
        setVerificationEmail(form.email.trim());
        setEmailSent(false);
        setResendNotice("Your account needs email verification before you can log in.");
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
      setResendNotice("If your account still needs verification, a fresh link is on its way.");
    } catch (err) {
      setVerificationError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal title={verificationEmail ? "Check your inbox" : mode === "login" ? "Welcome back" : "Join your neighborhood"} onClose={onClose}>
      {verificationEmail ? (
        <div className="auth-confirmation">
          <div className="auth-icon" aria-hidden="true">✉</div>
          <p className="auth-intro">{emailSent ? "We sent a secure verification link to" : "Request a secure verification link for"}</p>
          <strong className="auth-email">{verificationEmail}</strong>
          <p className="auth-intro">Confirm your email to activate your account and join your neighbors.</p>
          {verificationError && <p className="form-error" role="alert">{verificationError}</p>}
          {resendNotice && <p className="notice" role="status">{resendNotice}</p>}
          <button type="button" className="btn btn-primary btn-block" onClick={resend} disabled={busy}>
            {busy ? "Please wait…" : "Resend verification email"}
          </button>
          <button type="button" className="link-btn auth-back" onClick={() => {
            setVerificationEmail("");
            setEmailSent(false);
            setVerificationError("");
            setResendNotice("");
            setMode("register");
          }}>Use a different email address</button>
        </div>
      ) : (
        <>
          <p className="auth-intro">
            {mode === "login"
              ? "Log in to continue building a stronger, more supportive neighborhood."
              : "Create your account and start making a difference close to home."}
          </p>
          <div className="tabs tabs-sm" role="tablist" aria-label="Account access">
            <button type="button" role="tab" aria-selected={mode === "login"} className={"tab" + (mode === "login" ? " active" : "")} onClick={() => { setMode("login"); setError(""); }}>Log in</button>
            <button type="button" role="tab" aria-selected={mode === "register"} className={"tab" + (mode === "register" ? " active" : "")} onClick={() => { setMode("register"); setError(""); }}>Create account</button>
          </div>

          <form onSubmit={submit}>
            {mode === "register" && (
              <label>
                Full name
                <input required minLength={2} maxLength={40} value={form.name} onChange={set("name")} autoComplete="name" autoFocus />
              </label>
            )}
            <label>
              Email address
              <input required type="email" maxLength={120} value={form.email} onChange={set("email")} autoComplete="email" autoFocus={mode === "login"} />
            </label>
            <label>
              Password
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
                <button type="button" className="auth-password-toggle" onClick={() => setShowPassword((visible) => !visible)} aria-label={showPassword ? "Hide password" : "Show password"}>
                  {showPassword ? "Hide" : "Show"}
                </button>
              </span>
              {mode === "register" && <small className="hint">Use at least 8 characters, including a letter and a number.</small>}
            </label>
            {mode === "register" && (
              <label>
                Neighborhood <span className="optional">(optional)</span>
                <input maxLength={60} value={form.neighborhood} onChange={set("neighborhood")} placeholder="e.g. Ilidža" autoComplete="address-level3" />
              </label>
            )}

            <input className="honeypot" tabIndex={-1} autoComplete="off" value={form.website} onChange={set("website")} aria-hidden="true" />
            {error && <p className="form-error" role="alert">{error}</p>}
            <button className="btn btn-primary btn-block auth-submit" disabled={busy}>
              {busy ? "Please wait…" : mode === "login" ? "Log in" : "Create account"}
            </button>
            {mode === "register" && <p className="auth-footnote">We’ll only use your email to secure your account and keep you informed.</p>}
          </form>
        </>
      )}
    </Modal>
  );
}
