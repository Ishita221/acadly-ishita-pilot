import { useState } from "react";
import { ShieldCheck, LoaderCircle } from "lucide-react";
import { api } from "../data.js";
import { PageHeading, Field } from "../components/ui.jsx";
export function SecurityReview() {
  const [form, setForm] = useState({
      email: "",
      password: "",
      incidentId: "",
      reason: "",
    }),
    [result, setResult] = useState(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const put = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const r = await api.post("/security/chat-review", form);
      setResult(r.data);
    } catch (e) {
      setError(
        e.response?.data?.message || "The review could not be completed.",
      );
    } finally {
      put("password", "");
      setBusy(false);
    }
  };
  return (
    <>
      <PageHeading
        eyebrow="RESTRICTED SECURITY OPERATIONS"
        title="Incident chat review."
        description="Use only for a documented security investigation. Every review attempt is logged."
      />
      <section className="panel security-review">
        <div className="info-banner">
          <ShieldCheck size={20} />
          <p>
            Conversation content is decrypted only after role checks and
            password reauthentication. Routine notification administrators
            cannot use this screen. Close the result when the review is
            complete.
          </p>
        </div>
        <form onSubmit={submit}>
          <div className="form-grid">
            <Field
              label="Student email"
              type="email"
              required
              value={form.email}
              onChange={(e) => put("email", e.target.value)}
            />
            <Field
              label="Incident ID"
              required
              minLength={3}
              maxLength={100}
              value={form.incidentId}
              onChange={(e) => put("incidentId", e.target.value)}
            />
          </div>
          <Field label="Investigation reason">
            <textarea
              required
              minLength={20}
              maxLength={1000}
              rows={3}
              value={form.reason}
              onChange={(e) => put("reason", e.target.value)}
              placeholder="Describe the security incident and why this chat needs to be reviewed."
            />
          </Field>
          <Field
            label="Re-enter your account password"
            type="password"
            autoComplete="current-password"
            required
            value={form.password}
            onChange={(e) => put("password", e.target.value)}
          />
          {error && (
            <div className="form-error" role="alert">
              {error}
            </div>
          )}
          <button className="primary" disabled={busy}>
            {busy ? (
              <LoaderCircle className="spin" size={16} />
            ) : (
              <ShieldCheck size={16} />
            )}
            Review and log access
          </button>
        </form>
      </section>
      {result && (
        <section className="panel security-review">
          <div className="section-heading">
            <div>
              <h2>
                {result.student.fullName} · {result.student.email}
              </h2>
              <p>Audit record: {result.auditId}</p>
            </div>
            <button className="secondary" onClick={() => setResult(null)}>
              Close result
            </button>
          </div>
          {result.messages.length ? (
            result.messages.map((m, i) => (
              <div className="security-message" key={i}>
                <strong>{m.role === "user" ? "Student" : "Assistant"}</strong>
                <p>{m.text}</p>
              </div>
            ))
          ) : (
            <p className="muted">No stored conversation.</p>
          )}
        </section>
      )}
    </>
  );
}
