import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Mail, ShieldCheck, LoaderCircle } from "lucide-react";
import { api } from "../data.js";
import { Brand, Field } from "../components/ui.jsx";
import { useApp } from "../context.js";
export function AccountAction({ kind }) {
  const [search] = useSearchParams(),
    navigate = useNavigate(),
    { notify,service } = useApp();
  const [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [confirmation, setConfirmation] = useState(""),
    [error, setError] = useState(""),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  const forgot = kind === "forgot-password",
    reset = kind === "reset-password";
  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (reset && password !== confirmation) {
      setError("Passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      const payload = forgot
        ? { email }
        : reset
          ? { token: search.get("token") || "", password }
          : { token: search.get("token") || "" };
      const r = await api.post("/auth/" + kind, payload);
      setPassword("");
      setConfirmation("");
      if (forgot) setMessage(r.data.message);
      else {
        notify(r.data.message);
        navigate("/login", { replace: true });
      }
    } catch (e) {
      setError(
        e.response?.data?.message ||
          "Could not complete this request. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="account-action-page">
      <Brand />
      <section className="panel account-action-form">
        <span className="large-spark">
          {forgot ? <Mail size={28} /> : <ShieldCheck size={28} />}
        </span>
        <h1>
          {forgot
            ? "Let’s get you back in."
            : reset
              ? "A fresh password."
              : "Confirm your email."}
        </h1>
        <p>
          {forgot
            ? "Enter your email to request a password reset link."
            : reset
              ? "Choose a strong password with at least 10 characters."
              : "Confirming your address helps protect accounts and the shared AI allowance."}
        </p>
        {forgot&&service?.pilot&&!service.emailConfigured&&<div className="info-banner"><p>Email recovery is not connected on this pilot yet. Contact the site owner for help. No reset email can be sent until email delivery is configured.</p></div>}
        <form onSubmit={submit}>
          {forgot && (
            <Field
              label="Email address"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          )}
          {reset && (
            <>
              <Field
                label="New password"
                type="password"
                required
                minLength={10}
                maxLength={72}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <Field
                label="Confirm new password"
                type="password"
                required
                minLength={10}
                maxLength={72}
                autoComplete="new-password"
                value={confirmation}
                onChange={(e) => setConfirmation(e.target.value)}
              />
            </>
          )}
          {error && (
            <div className="form-error" role="alert">
              {error}
            </div>
          )}
          {message && (
            <div className="info-banner" role="status">
              <p>{message}</p>
            </div>
          )}
          <button className="primary full-width" disabled={busy}>
            {busy ? <LoaderCircle className="spin" size={16} /> : null}
            {forgot
              ? "Send reset link"
              : reset
                ? "Update password"
                : "Verify my email"}
          </button>
        </form>
        <Link className="text-link" to="/login">
          Back to sign in
        </Link>
      </section>
    </div>
  );
}
