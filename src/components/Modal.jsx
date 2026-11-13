import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Check, ExternalLink, X, LoaderCircle, Info } from "lucide-react";
import { useApp } from "../context.js";
import { today, uid, categories, colors, api } from "../data.js";
import { prettyDate } from "./utils.jsx";
import { Empty, Field, AcademicFields } from "./ui.jsx";

export function Modal() {
  const { modal, setModal, user, subjects, mutate, notify, demo } = useApp();
  const type = typeof modal === "string" ? modal : modal.type;
  const existing = modal.log;
  const [values, set] = useState(() =>
    type === "profile"
      ? Object.fromEntries(
          [
            "fullName",
            "university",
            "course",
            "branch",
            "academicYear",
            "semester",
          ].map((k) => [k, user[k]]),
        )
      : type === "log"
        ? {
            subject:
              existing?.subject?._id ||
              modal.prefill?.subject ||
              subjects[0]?._id ||
              "",
            topic: existing?.topic || modal.prefill?.topic || "",
            duration: existing?.duration || modal.prefill?.duration || 60,
            date: existing?.date || today(),
            notes: existing?.notes || "",
            status: existing?.status || "In progress",
          }
        : type === "admin"
          ? {
              title: modal.notice?.title || "",
              body: modal.notice?.body || "",
              category: modal.notice?.category || "Examination",
              sourceName: modal.notice?.sourceName || "AKTU",
              sourceUrl: modal.notice?.sourceUrl || "https://aktu.ac.in/",
              documentUrl: modal.notice?.documentUrl || "",
              actionSteps: (modal.notice?.actionSteps || []).join("\n"),
              requiredDocuments: (modal.notice?.requiredDocuments || []).join(
                "\n",
              ),
              priority: modal.notice?.priority || "normal",
              courses: (modal.notice?.courses || []).join(", "),
              branches: (modal.notice?.branches || []).join(", "),
              academicYears: (modal.notice?.academicYears || []).join(", "),
              semesters: (modal.notice?.semesters || []).join(", "),
              publishedAt: modal.notice?.publishedAt?.slice(0, 10) || today(),
              deadline: modal.notice?.deadline?.slice(0, 10) || "",
              sample: modal.notice?.sample || false,
            }
          : { name: "", title: "", color: colors[0] },
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const put = (k, v) => set((x) => ({ ...x, [k]: v }));
  useEffect(() => {
    const handler = (e) => {
      if (e.key === "Escape") setModal(null);
    };
    document.addEventListener("keydown", handler);
    const prior = document.activeElement;
    const focusables = () =>
      Array.from(
        document.querySelectorAll(
          ".modal button,.modal input,.modal select,.modal textarea,.modal a",
        ),
      ).filter((el) => !el.disabled);
    focusables()[0]?.focus();
    const trap = (e) => {
      if (e.key !== "Tab") return;
      const els = focusables();
      if (e.shiftKey && document.activeElement === els[0]) {
        e.preventDefault();
        els.at(-1)?.focus();
      } else if (!e.shiftKey && document.activeElement === els.at(-1)) {
        e.preventDefault();
        els[0]?.focus();
      }
    };
    document.addEventListener("keydown", trap);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handler);
      document.removeEventListener("keydown", trap);
      document.body.style.overflow = "";
      prior?.focus();
    };
  }, []);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    let ok = false;
    try {
      if (type === "profile")
        ok = await mutate("put", "/me", values, (d) => {
          Object.assign(d.user, values);
        });
      if (type === "subject") {
        ok = await mutate(
          "post",
          "/subjects",
          { name: values.name, color: values.color },
          (d) => {
            d.subjects.push({
              _id: uid(),
              name: values.name,
              color: values.color,
              topics: [],
            });
          },
        );
      }
      if (type === "topic") {
        ok = await mutate(
          "post",
          `/subjects/${modal.subject._id}/topics`,
          { title: values.title },
          (d) => {
            d.subjects
              .find((s) => s._id === modal.subject._id)
              .topics.push({
                _id: uid(),
                title: values.title,
                status: "Not started",
              });
          },
        );
      }
      if (type === "log") {
        if (values.date > today())
          throw Error("Choose today or an earlier study date.");
        const payload = { ...values, duration: Number(values.duration) };
        ok = await mutate(
          existing ? "put" : "post",
          existing ? `/logs/${existing._id}` : "/logs",
          payload,
          (d) => {
            const log = {
              ...payload,
              _id: existing?._id || uid(),
              subject: d.subjects.find((s) => s._id === payload.subject),
            };
            if (existing)
              d.logs = d.logs.map((l) => (l._id === existing._id ? log : l));
            else d.logs.unshift(log);
          },
        );
      }
      if (type === "admin") {
        const split = (v) =>
          v
            .split(",")
            .map((x) => x.trim())
            .filter(Boolean);
        const payload = {
          ...values,
          university: "AKTU",
          courses: split(values.courses),
          branches: split(values.branches),
          academicYears: split(values.academicYears).map(Number),
          semesters: split(values.semesters).map(Number),
          publishedAt: new Date(values.publishedAt).toISOString(),
          deadline: values.deadline
            ? new Date(values.deadline).toISOString()
            : null,
        };
        payload.actionSteps = values.actionSteps
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean);
        payload.requiredDocuments = values.requiredDocuments
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean);
        if (!payload.documentUrl) delete payload.documentUrl;
        ok = await mutate(
          modal.notice ? "put" : "post",
          "/admin/notifications" + (modal.notice ? "/" + modal.notice._id : ""),
          payload,
        );
        if (ok) modal.reload?.();
      }
      if (ok) {
        notify(
          type === "log"
            ? "Your progress is saved. One step forward."
            : "Changes saved.",
        );
        setModal(null);
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };
  const titles = {
    profile: "Your academic profile",
    subject: "A new space to learn",
    topic: "Add a topic",
    log: existing ? "Edit study session" : "What did you learn today?",
    notice: modal.notice?.title,
    confirm: modal.title,
    admin: modal.notice ? "Edit university notice" : "Add university notice",
  };
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setModal(null);
      }}
    >
      <motion.section
        initial={{ opacity: 0, y: 14, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
      >
        <div className="modal-heading">
          <div>
            <span className="eyebrow">YOUR ACADLY WORKSPACE</span>
            <h2 id="modal-title">{titles[type]}</h2>
          </div>
          <button
            className="icon-btn"
            aria-label="Close dialog"
            onClick={() => setModal(null)}
          >
            <X size={20} />
          </button>
        </div>
        {type === "confirm" ? (
          <>
            <p className="modal-description">{modal.text}</p>
            <div className="modal-actions">
              <button className="secondary" onClick={() => setModal(null)}>
                Cancel
              </button>
              <button
                className="danger"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await modal.action();
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                {busy ? "Deleting…" : "Delete"}
              </button>
            </div>
          </>
        ) : type === "notice" ? (
          <div className="notice-detail">
            <div className="notice-meta">
              <span className="status-chip">{modal.notice.category}</span>
              {modal.notice.sample && (
                <span className="sample-tag">Sample notification</span>
              )}
            </div>
            <div className="relevance-box">
              <strong>Why this is on your radar</strong>
              <p>
                {modal.notice.courses?.length
                  ? "Matches your course: " + user.course + ". "
                  : "General university update. "}
                {modal.notice.branches?.length
                  ? "For " + user.branch + ". "
                  : ""}
                {modal.notice.semesters?.length
                  ? "Semester " + user.semester + ". "
                  : ""}
                Check the official document before taking action.
              </p>
            </div>
            <p>{modal.notice.body}</p>
            {modal.notice.requiredDocuments?.length > 0 && (
              <div className="relevance-box">
                <strong>Documents stated in the notice</strong>
                <p>{modal.notice.requiredDocuments.join(", ")}</p>
              </div>
            )}
            <button
              className="secondary"
              disabled={busy || demo}
              onClick={async () => {
                setBusy(true);
                try {
                  await api.post(
                    "/learning/notice-actions/" + modal.notice._id,
                  );
                  notify("Action checklist saved to My plan.");
                  setModal(null);
                } catch (e) {
                  setError(
                    e.response?.data?.message ||
                      "Could not save the checklist.",
                  );
                } finally {
                  setBusy(false);
                }
              }}
            >
              Add action checklist to My plan
            </button>
            {demo && (
              <p className="small-text muted">
                Sign in to save a personal checklist.
              </p>
            )}
            {error && <p className="form-error">{error}</p>}
            <div className="notice-detail-meta">
              <span>Published {prettyDate(modal.notice.publishedAt)}</span>
              {modal.notice.deadline && (
                <span>
                  {modal.notice.sample ? "Example deadline" : "Deadline"}:{" "}
                  {prettyDate(modal.notice.deadline)}
                </span>
              )}
            </div>
            {modal.notice.sample && (
              <div className="info-banner">
                <Info size={16} />
                <p>
                  This is sample content. The link below opens the official
                  portal for verification.
                </p>
              </div>
            )}
            <a
              className="primary"
              href={modal.notice.documentUrl || modal.notice.sourceUrl}
              target="_blank"
              rel="noreferrer"
            >
              {modal.notice.documentUrl
                ? "Open original document"
                : "Visit official source"}
              <ExternalLink size={16} />
            </a>
          </div>
        ) : (
          <form onSubmit={submit}>
            {type === "profile" && <AcademicFields values={values} set={set} />}
            {type === "subject" && (
              <>
                <Field
                  label="Subject name"
                  required
                  autoFocus
                  maxLength={100}
                  placeholder="e.g. Data Structures"
                  value={values.name}
                  onChange={(e) => put("name", e.target.value)}
                />
                <label className="field">
                  <span>A color for your subject</span>
                  <div className="color-picker">
                    {colors.map((c) => (
                      <button
                        type="button"
                        key={c}
                        aria-label={"Choose " + c}
                        aria-pressed={values.color === c}
                        style={{ background: c }}
                        onClick={() => put("color", c)}
                      >
                        {values.color === c && <Check size={16} />}
                      </button>
                    ))}
                  </div>
                </label>
              </>
            )}
            {type === "topic" && (
              <Field
                label={`Topic in ${modal.subject.name}`}
                required
                autoFocus
                maxLength={200}
                placeholder="e.g. Graph traversal"
                value={values.title}
                onChange={(e) => put("title", e.target.value)}
              />
            )}
            {type === "log" &&
              (subjects.length ? (
                <>
                  <Field label="Subject">
                    <select
                      value={values.subject}
                      required
                      onChange={(e) => put("subject", e.target.value)}
                    >
                      {subjects.map((s) => (
                        <option key={s._id} value={s._id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field
                    label="Topic studied"
                    required
                    maxLength={200}
                    list="topics"
                    placeholder="What did you focus on?"
                    value={values.topic}
                    onChange={(e) => put("topic", e.target.value)}
                  />
                  <datalist id="topics">
                    {subjects
                      .find((s) => s._id === values.subject)
                      ?.topics.map((t) => (
                        <option key={t._id} value={t.title} />
                      ))}
                  </datalist>
                  <div className="form-grid">
                    <Field
                      label="Study date"
                      type="date"
                      required
                      max={today()}
                      value={values.date}
                      onChange={(e) => put("date", e.target.value)}
                    />
                    <Field
                      label="Duration (minutes)"
                      type="number"
                      min={1}
                      max={1440}
                      required
                      value={values.duration}
                      onChange={(e) => put("duration", e.target.value)}
                    />
                  </div>
                  <Field label="Your progress">
                    <select
                      value={values.status}
                      onChange={(e) => put("status", e.target.value)}
                    >
                      {["Not started", "In progress", "Completed"].map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Notes (optional)">
                    <textarea
                      rows={3}
                      maxLength={3000}
                      placeholder="Key takeaways, a question for later, a small win…"
                      value={values.notes}
                      onChange={(e) => put("notes", e.target.value)}
                    />
                  </Field>
                  <p className="small-text muted">
                    This records session progress. Update your subject’s topic
                    status separately.
                  </p>
                </>
              ) : (
                <Empty
                  title="Start with a subject"
                  text="Add a subject before recording your first session."
                >
                  <button
                    type="button"
                    className="primary"
                    onClick={() => setModal("subject")}
                  >
                    Add a subject
                  </button>
                </Empty>
              ))}
            {type === "admin" && (
              <>
                <Field
                  label="Title"
                  required
                  minLength={5}
                  maxLength={250}
                  value={values.title}
                  onChange={(e) => put("title", e.target.value)}
                />
                <Field label="Notice content">
                  <textarea
                    rows={4}
                    required
                    minLength={10}
                    value={values.body}
                    onChange={(e) => put("body", e.target.value)}
                  />
                </Field>
                <div className="form-grid">
                  <Field label="Category">
                    <select
                      value={values.category}
                      onChange={(e) => put("category", e.target.value)}
                    >
                      {categories.map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Priority">
                    <select
                      value={values.priority}
                      onChange={(e) => put("priority", e.target.value)}
                    >
                      <option value="normal">Normal</option>
                      <option value="high">High</option>
                    </select>
                  </Field>
                </div>
                <Field
                  label="Source name"
                  required
                  value={values.sourceName}
                  onChange={(e) => put("sourceName", e.target.value)}
                />
                <Field
                  label="Official source URL (HTTPS aktu.ac.in)"
                  type="url"
                  required
                  value={values.sourceUrl}
                  onChange={(e) => put("sourceUrl", e.target.value)}
                />
                <Field label="Action steps (one per line, stated in official notice)">
                  <textarea
                    rows={3}
                    maxLength={6000}
                    value={values.actionSteps}
                    onChange={(e) => put("actionSteps", e.target.value)}
                  />
                </Field>
                <Field label="Required documents (one per line)">
                  <textarea
                    rows={2}
                    maxLength={4000}
                    value={values.requiredDocuments}
                    onChange={(e) => put("requiredDocuments", e.target.value)}
                  />
                </Field>
                <Field
                  label="Original document URL (optional)"
                  type="url"
                  value={values.documentUrl}
                  onChange={(e) => put("documentUrl", e.target.value)}
                />
                <div className="form-grid">
                  <Field
                    label="Publication date"
                    type="date"
                    required
                    value={values.publishedAt}
                    onChange={(e) => put("publishedAt", e.target.value)}
                  />
                  <Field
                    label="Deadline (optional)"
                    type="date"
                    value={values.deadline}
                    onChange={(e) => put("deadline", e.target.value)}
                  />
                </div>
                <p className="small-text muted">
                  Audience fields accept comma-separated values. Leave blank for
                  all students. Values must match student profiles.
                </p>
                {[
                  ["courses", "Courses"],
                  ["branches", "Branches"],
                  ["academicYears", "Academic years (numbers)"],
                  ["semesters", "Semesters (numbers)"],
                ].map(([k, label]) => (
                  <Field
                    key={k}
                    label={label}
                    value={values[k]}
                    onChange={(e) => put(k, e.target.value)}
                  />
                ))}
                <label className="checkbox-field">
                  <input
                    type="checkbox"
                    checked={values.sample}
                    onChange={(e) => put("sample", e.target.checked)}
                  />
                  Clearly label as sample content
                </label>
              </>
            )}
            {error && (
              <div className="form-error" role="alert">
                {error}
              </div>
            )}
            {!(type === "log" && !subjects.length) && (
              <div className="modal-actions">
                <button
                  className="secondary"
                  type="button"
                  onClick={() => setModal(null)}
                >
                  Cancel
                </button>
                <button className="primary" disabled={busy}>
                  {busy ? (
                    <LoaderCircle className="spin" size={17} />
                  ) : (
                    <Check size={16} />
                  )}
                  Save{" "}
                  {type === "log"
                    ? "session"
                    : type === "profile"
                      ? "profile"
                      : type === "admin"
                        ? "notice"
                        : type}
                </button>
              </div>
            )}
          </form>
        )}
      </motion.section>
    </div>
  );
}
