import { useEffect, useState } from "react";
import { BookMarked, ExternalLink, Plus, Trash2, Search } from "lucide-react";
import { api } from "../data.js";
import { useApp } from "../context.js";
import { PageHeading, Field, Empty } from "../components/ui.jsx";
import { prettyDate } from "../components/utils.jsx";
export function Sources() {
  const { user, demo, notify, setModal } = useApp();
  const canEdit = ["owner", "admin"].includes(user.role);
  const [resources, setResources] = useState([]),
    [q, setQ] = useState(""),
    [open, setOpen] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [form, setForm] = useState({
    title: "",
    content: "",
    sourceUrl: "",
    course: "",
  });
  const load = async () => {
    if (demo) return;
    try {
      const r = await api.get("/learning/resources", { params: { q } });
      setResources(r.data);
    } catch {
      setError("Could not load approved sources.");
    }
  };
  useEffect(() => {
    const timer = setTimeout(load, 200);
    return () => clearTimeout(timer);
  }, [q, demo]);
  useEffect(() => {
    const handler = () => load();
    window.addEventListener("acadly-update", handler);
    return () => window.removeEventListener("acadly-update", handler);
  }, [demo, q]);
  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api.post("/learning/resources", {
        title: form.title,
        content: form.content,
        sourceUrl: form.sourceUrl,
        university: "AKTU",
        courses: form.course ? [form.course] : [],
        branches:form.branch?.trim()?[form.branch.trim()]:[],
        academicYears:form.year?[Number(form.year)]:[],
        semesters:form.semester?[Number(form.semester)]:[],
      });
      setForm({ title: "", content: "", sourceUrl: "", course: "" });
      setOpen(false);
      await load();
      notify("Approved source added. The assistant can now use it as context.");
    } catch (e) {
      setError(e.response?.data?.message || "Could not save this source.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <PageHeading
        eyebrow="LESS GUESSWORK. BETTER SOURCES."
        title="A foundation you can check."
        description="Academic documents approved by staff, with original official links."
      >
        {canEdit && (
          <button className="primary" onClick={() => setOpen((v) => !v)}>
            <Plus size={16} />
            Add approved source
          </button>
        )}
      </PageHeading>
      <section className="panel" style={{padding:24,marginBottom:20}}>
        <span className="eyebrow">AKTU ACADEMIC LIBRARY</span>
        <h2>Your course. Your semester.</h2>
        <p>{user.course} · {user.branch} · Year {user.academicYear} · Semester {user.semester}</p>
        <p>Approved documents below match your saved profile. For the complete syllabus, choose the applicable course, branch and admission session on the university website.</p>
        <a className="text-link" href="https://aktu.ac.in/" target="_blank" rel="noreferrer">Open official AKTU website <ExternalLink size={14}/></a>
      </section>
      <div className="info-banner">
        <BookMarked size={20} />
        <p>
          These excerpts are entered and reviewed by authorized staff. Always
          check the original document for complete context. The assistant shows
          which approved sources were supplied with its answer; citations do not
          guarantee that every statement is correct.
        </p>
      </div>
      {error && (
        <div className="form-error" role="alert">
          {error}
        </div>
      )}
      {open && canEdit && (
        <section className="panel source-form">
          <form onSubmit={save}>
            <Field
              label="Document title"
              required
              minLength={5}
              maxLength={200}
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
            <div className="form-grid">
              <Field
                label="Official AKTU document URL"
                type="url"
                required
                value={form.sourceUrl}
                onChange={(e) =>
                  setForm({ ...form, sourceUrl: e.target.value })
                }
              />
              <Field
                label="Course (leave blank for all)"
                value={form.course}
                maxLength={80}
                onChange={(e) => setForm({ ...form, course: e.target.value })}
              />
            </div>
            <Field label="Reviewed source excerpt">
              <textarea
                required
                minLength={50}
                maxLength={30000}
                rows={8}
                value={form.content}
                onChange={(e) => setForm({ ...form, content: e.target.value })}
                placeholder="Paste the relevant document text after checking it against the original source. Do not invent syllabus content or dates."
              />
            </Field>
            <div className="form-grid">
              <Field label="Branch (blank means all)" value={form.branch||''} maxLength={100} onChange={e=>setForm({...form,branch:e.target.value})}/>
              <Field label="Year of study (blank means all)" type="number" min={1} max={6} value={form.year||''} onChange={e=>setForm({...form,year:e.target.value})}/>
              <Field label="Semester (blank means all)" type="number" min={1} max={12} value={form.semester||''} onChange={e=>setForm({...form,semester:e.target.value})}/>
            </div>
            <button className="primary" disabled={busy}>
              {busy ? "Saving…" : "Approve and save source"}
            </button>
          </form>
        </section>
      )}
      <div className="source-toolbar">
        <div className="search-input">
          <Search size={17} />
          <input
            placeholder="Search approved documents…"
            value={q}
            maxLength={100}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
      </div>
      <div className="source-grid">
        {resources.length ? (
          resources.map((r) => (
            <article className="panel source-card" key={r._id}>
              <span className="source-icon">
                <BookMarked size={22} />
              </span>
              <div className="notice-meta">
                <span className="category-text">STAFF-APPROVED EXCERPT</span>
                <span className="sample-tag">{r.university}</span>
              </div>
              <h2>{r.title}</h2>
              <p className="source-excerpt">
                {r.content.slice(0, 220)}
                {r.content.length > 220 ? "…" : ""}
              </p>
              <small>Last updated {prettyDate(r.updatedAt)}</small>
              <div className="source-actions">
                <a
                  className="text-link"
                  href={r.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  Open original document
                  <ExternalLink size={14} />
                </a>
                {canEdit && (
                  <button
                    className="icon-btn"
                    aria-label={"Remove " + r.title}
                    onClick={() =>
                      setModal({
                        type: "confirm",
                        title: "Remove this approved source?",
                        text: "It will no longer be supplied in new assistant conversations.",
                        action: async () => {
                          try {
                            await api.delete("/learning/resources/" + r._id);
                            await load();
                            setModal(null);
                          } catch {
                            notify("Could not remove this source.");
                          }
                        },
                      })
                    }
                  >
                    <Trash2 size={15} />
                  </button>
                )}
              </div>
            </article>
          ))
        ) : (
          <section className="panel source-empty">
            <Empty
              icon={BookMarked}
              title="Reliable context starts here"
              text={
                canEdit
                  ? "Add a reviewed syllabus or official academic document for students and the assistant."
                  : "Approved academic documents will appear here after staff review. No sources have been invented."
              }
            />
          </section>
        )}
      </div>
    </>
  );
}
