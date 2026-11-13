import { api } from "../data.js";
import { LogOut, Pencil, RefreshCw } from "lucide-react";
import { useApp } from "../context.js";
import { PageHeading } from "../components/ui.jsx";

export function SettingsPage() {
  const { user, demo, setModal, logout, switchMode, notify,service } = useApp();
  return (
    <>
      <PageHeading
        eyebrow="MAKE YOURSELF AT HOME"
        title="A workspace that fits you."
        description="Keep your details up to date for a more relevant academic experience."
      />
      {!demo && !user.emailVerified && (
        <div className="info-banner">
          <div>
            <strong>Verify your email</strong>
            <p>
              {service?.pilot?"This pilot does not yet verify email addresses. Public rollout will require verification.":"Email verification is required for the AI allowance on the public deployment."}
            </p>
            <button
              className="text-link"
              onClick={async () => {
                try {
                  const r = await api.post("/auth/resend-verification");
                  notify(r.data.message);
                } catch (e) {
                  notify(
                    e.response?.data?.message ||
                      "Could not send verification email.",
                  );
                }
              }}
            >
              Resend verification link
            </button>
          </div>
        </div>
      )}
      <section className="panel settings-panel">
        <div className="section-heading">
          <div>
            <h2>Academic profile</h2>
            <p>Used to personalize your university notifications.</p>
          </div>
          <button className="secondary" onClick={() => setModal("profile")}>
            <Pencil size={15} />
            Edit profile
          </button>
        </div>
        <div className="profile-details">
          {[
            ["Full name", user.fullName],
            ["Email address", user.email],
            ["University", user.university],
            ["Course", user.course],
            ["Branch", user.branch],
            ["Academic year", user.academicYear],
            ["Semester", user.semester],
          ].map(([k, v]) => (
            <div key={k}>
              <small>{k}</small>
              <strong>{v}</strong>
            </div>
          ))}
        </div>
      </section>
      <section className="panel settings-panel">
        <div className="section-heading">
          <div>
            <h2>{demo ? "Sample workspace" : "Account"}</h2>
            <p>
              {demo
                ? "Your sample data is saved only in this browser. Create an account to save records on the server."
                : "Your study records belong to your account."}
            </p>
          </div>
          <button className="secondary" onClick={logout}>
            <LogOut size={15} />
            {demo ? "Sign in / create account" : "Sign out"}
          </button>
        </div>
        {demo && (
          <button
            className="text-link"
            onClick={() =>
              setModal({
                type: "confirm",
                title: "Reset sample workspace?",
                text: "Your changes to sample subjects, sessions, and bookmarks will be removed.",
                action: () => {
                  localStorage.removeItem("acadly-demo-v1");
                  window.location.assign("/");
                },
              })
            }
          >
            <RefreshCw size={14} />
            Reset sample data
          </button>
        )}
      </section>
    </>
  );
}
