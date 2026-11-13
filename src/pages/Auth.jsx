import { useState, useEffect } from "react";
import { Navigate, useNavigate, Link } from "react-router-dom";
import { ArrowUpRight, ArrowRight, Check, LoaderCircle } from "lucide-react";
import { useApp } from "../context.js";
import { api } from "../data.js";
import { Brand, Field, AcademicFields } from "../components/ui.jsx";
import { StudyIllustration } from "../components/StudyIllustration.jsx";

export function Auth({ register = false }) {
  const { user, demo, setUser, switchMode, refresh, allowDemo,service } = useApp();
  const navigate = useNavigate();
  const [values, set] = useState({
    fullName: "",
    email: "",
    password: "",
    university: "AKTU",
    course: "B.Tech",
    branch: "",
    academicYear: 1,
    semester: 1,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    setError("");
  }, [register]);
  if (user && !demo) return <Navigate to="/" replace />;
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const body = register
        ? values
        : { email: values.email, password: values.password };
      const { data } = await api.post(
        "/auth/" + (register ? "register" : "login"),
        body,
      );
      localStorage.setItem("acadly-mode", "account");
      switchMode(false);
      setUser(data);
      navigate("/");
      await refresh();
    } catch (e) {
      setError(
        e.response?.data?.message ||
          "Could not reach the Acadly server. Start the backend and try again.",
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="auth-page">
      <section className="auth-story">
        <Brand />
        <div>
          <span className="caps">A LITTLE MORE FOCUS. A LITTLE LESS FUSS.</span>
          <h1>
            Your Academic Life,
            <br />
            <em>Simplified.</em>
          </h1>
          <p>
            One calm space for your studies, university updates,
            <br />
            and the questions along the way.
          </p>
          <StudyIllustration />
          <div className="auth-benefits">
            <span>
              <Check size={16} />
              Relevant university updates
            </span>
            <span>
              <Check size={16} />
              Your progress, in one place
            </span>
            <span>
              <Check size={16} />A thoughtful AI study companion
            </span>
          </div>
        </div>
        <small>Thoughtfully developed by Ishita Srimali</small>
      </section>
      <section className="auth-form-side">
        <div className="auth-form">
          <span className="eyebrow">WELCOME TO ACADLY</span>
          <h2>
            {register ? "A fresh start for your studies." : "Welcome back."}
          </h2>
          <p>
            {register
              ? "Let’s make a little space for your academic life."
              : "Your next little step starts here."}
          </p>
          {service?.pilot&&<div className="info-banner"><p>This is a limited free pilot, with capped enrollment and AI use. {!service.emailConfigured?"Email verification and password recovery delivery are pending. Keep your password safe; avoid relying on the pilot for critical records.":""}</p></div>}
          <form onSubmit={submit}>
            {register && <AcademicFields values={values} set={set} />}
            <Field
              label="Email address"
              type="email"
              required
              autoComplete="email"
              value={values.email}
              onChange={(e) => set({ ...values, email: e.target.value })}
            />
            <Field
              label="Password"
              type="password"
              required
              minLength={register ? 10 : 1}
              maxLength={72}
              autoComplete={register ? "new-password" : "current-password"}
              value={values.password}
              onChange={(e) => set({ ...values, password: e.target.value })}
            />
            {register && (
              <small className="muted">
                Use at least 10 characters for your password.
              </small>
            )}
            {error && (
              <div className="form-error" role="alert">
                {error}
              </div>
            )}
            <button className="primary full-width" disabled={busy}>
              {busy ? (
                <LoaderCircle className="spin" size={17} />
              ) : (
                <>
                  {register ? "Create my workspace" : "Sign in"}
                  <ArrowRight size={16} />
                </>
              )}
            </button>
            {!register && (
              <Link className="text-link forgot-link" to="/forgot-password">
                Forgot your password?
              </Link>
            )}
          </form>
          <p className="auth-switch">
            {register ? "Already have an account?" : "New to Acadly?"}{" "}
            <Link to={register ? "/login" : "/register"}>
              {register ? "Sign in" : "Create an account"}
            </Link>
          </p>
          {allowDemo && (
            <>
              <div className="or-divider">
                <span />
                or take a look around
                <span />
              </div>
              <button
                className="secondary full-width"
                onClick={() => {
                  switchMode(true);
                  navigate("/");
                }}
              >
                Explore the sample workspace <ArrowUpRight size={15} />
              </button>
              <p className="auth-small">
                Sample data stays in this browser. No account needed.
              </p>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
