import { useState, useEffect } from "react";
import { Plus, Trash2, Pencil, ShieldCheck } from "lucide-react";
import { useApp } from "../context.js";
import { api } from "../data.js";
import { prettyDate } from "../components/utils.jsx";
import { PageHeading } from "../components/ui.jsx";

export function Admin() {
  const { setModal, mutate, notify } = useApp();
  const [notices, setNotices] = useState([]);
  const [error, setError] = useState("");
  const reload = () =>
    api
      .get("/admin/notifications")
      .then((r) => setNotices(r.data))
      .catch(() => setError("Could not load notices."));
  useEffect(() => {
    reload();
  }, []);
  return (
    <>
      <PageHeading
        eyebrow="ADMINISTRATION"
        title="University notification desk."
        description="Publish verified notices with an official source and an explicit student audience."
      >
        <button
          className="primary"
          onClick={() => setModal({ type: "admin", reload })}
        >
          <Plus size={16} />
          Add notice
        </button>
      </PageHeading>
      <div className="info-banner">
        <ShieldCheck size={18} />
        <p>
          Live ingestion is disabled. Manually verify notices against official
          AKTU sources before publishing.
        </p>
      </div>
      {error && <div className="form-error">{error}</div>}
      <section className="panel">
        {notices.map((n) => (
          <div className="admin-row" key={n._id}>
            <div>
              <span className="category-text">
                {n.category}
                {n.sample ? " · Sample" : ""}
              </span>
              <h3>{n.title}</h3>
              <small className="muted">
                {prettyDate(n.publishedAt)} ·{" "}
                {n.courses.length ? n.courses.join(", ") : "All courses"}
              </small>
            </div>
            <button
              className="icon-btn"
              aria-label="Edit notice"
              onClick={() => setModal({ type: "admin", notice: n, reload })}
            >
              <Pencil size={16} />
            </button>
            <button
              className="icon-btn"
              aria-label="Delete notice"
              onClick={() =>
                setModal({
                  type: "confirm",
                  title: "Delete this notice?",
                  text: "The notice will be removed for all students.",
                  action: async () => {
                    if (
                      await mutate("delete", "/admin/notifications/" + n._id)
                    ) {
                      await reload();
                      setModal(null);
                    }
                  },
                })
              }
            >
              <Trash2 size={16} />
            </button>
          </div>
        ))}
      </section>
    </>
  );
}
