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
  const [recovery,setRecovery]=useState(kind==='forgot-password'),[code,setCode]=useState('');
  const forgot = kind === "forgot-password",
    reset = kind === "reset-password";
  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if ((reset || recovery) && password !== confirmation) {
      setError("Passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      const payload = recovery ? {email,code:code.trim(),password} : forgot
        ? { email }
        : reset
          ? { token: search.get("token") || "", password }
          : { token: search.get("token") || "" };
      const r = await api.post("/auth/" + (recovery?'recover-password':kind), payload);
      setPassword("");
      setConfirmation("");
      if (forgot&&!recovery) setMessage(r.data.message);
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
            ? recovery ? "Enter your email, saved recovery code, and a new password." : "Use your saved recovery code or request an email reset link."
            : reset
              ? "Choose a strong password with at least 10 characters."
              : "Confirming your address helps protect accounts and the shared AI allowance."}
        </p>
        {forgot&&<div className="tabs"><button type="button" onClick={()=>{setRecovery(true);setError('');setMessage('');}}>Use recovery code</button>{service?.emailConfigured&&<button type="button" onClick={()=>setRecovery(false)}>Use email link</button>}</div>}
        {forgot&&!recovery&&!service?.emailConfigured&&<p>Choose “Use recovery code” above. You can generate a code in Settings while signed in.</p>}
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
          {recovery&&<Field label="Saved recovery code" required value={code} autoComplete="off" minLength={64} maxLength={64} onChange={e=>setCode(e.target.value)}/>}
          {(reset || recovery) && (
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
          <button className="primary full-width" disabled={busy||(forgot&&!recovery&&!service?.emailConfigured)}>
            {busy ? <LoaderCircle className="spin" size={16} /> : null}
            {forgot
              ? recovery ? "Reset with recovery code" : "Send reset link"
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
