import { api } from "../data.js";
import { Pagination } from "../components/Pagination.jsx";
import { useState, useEffect } from "react";
import {
  BookOpen,
  Plus,
  Search,
  Clock,
  Check,
  Trash2,
  Pencil,
  CheckCheck,
} from "lucide-react";
import { useApp } from "../context.js";
import { prettyDate, hours } from "../components/utils.jsx";
import { PageHeading, Empty } from "../components/ui.jsx";

export function Study() {
  const { subjects, logs, setModal, mutate, notify, summary, demo } = useApp();
  const [tab, setTab] = useState("Subjects");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1),
    [records, setRecords] = useState(logs),
    [total, setTotal] = useState(logs.length);
  useEffect(() => setPage(1), [q, tab]);
  useEffect(() => {
    if (tab !== "Study history") return;
    if (demo) {
      const rows = logs.filter((l) =>
        l.topic.toLowerCase().includes(q.toLowerCase()),
      );
      setTotal(rows.length);
      setRecords(rows.slice((page - 1) * 50, page * 50));
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(
      () =>
        api
          .get("/logs", {
            params: { q, page, limit: 50 },
            signal: controller.signal,
          })
          .then((r) => {
            setRecords(r.data);
            setTotal(Number(r.headers["x-total-count"] || 0));
          })
          .catch((e) => {
            if (e.code !== "ERR_CANCELED")
              notify("Could not load study history.");
          }),
      200,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [tab, q, page, logs, demo]);
  const remove = async (l) => {
    if (
      await mutate("delete", `/logs/${l._id}`, null, (d) => {
        d.logs = d.logs.filter((x) => x._id !== l._id);
      })
    ) {
      notify("Study session deleted.");
      setModal(null);
    }
  };
  return (
    <>
      <PageHeading
        eyebrow="ONE TOPIC AT A TIME"
        title="Make progress your way."
        description="Give your learning a home. Every focused minute counts."
      >
        <button className="secondary" onClick={() => setModal("subject")}>
          <Plus size={16} />
          Add subject
        </button>
        <button className="primary" onClick={() => setModal("log")}>
          <Plus size={16} />
          Log study session
        </button>
      </PageHeading>
      <div className="study-summary">
        <span>
          <BookOpen size={19} />
          <strong>{subjects.length}</strong> subjects
        </span>
        <span>
          <CheckCheck size={19} />
          <strong>
            {
              subjects
                .flatMap((s) => s.topics)
                .filter((t) => t.status === "Completed").length
            }
          </strong>{" "}
          topics completed
        </span>
        <span>
          <Clock size={19} />
          <strong>{hours(summary.minutes)}</strong> invested in learning
        </span>
      </div>
      <div className="study-toolbar">
        <div className="tabs">
          {["Subjects", "Study history"].map((t) => (
            <button
              key={t}
              className={tab === t ? "active" : ""}
              onClick={() => setTab(t)}
            >
              {t}
            </button>
          ))}
        </div>
        <div className="search-input">
          <Search size={16} />
          <input
            placeholder={
              tab === "Subjects" ? "Find a subject…" : "Find a topic…"
            }
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
      </div>
      {tab === "Subjects" ? (
        <div className="subjects-grid">
          {subjects
            .filter((s) => s.name.toLowerCase().includes(q.toLowerCase()))
            .map((s) => {
              const completed = s.topics.filter(
                (t) => t.status === "Completed",
              ).length;
              return (
                <section className="panel subject-card" key={s._id}>
                  <div className="subject-card-heading">
                    <span
                      className="subject-symbol"
                      style={{ color: s.color, background: s.color + "18" }}
                    >
                      <BookOpen size={23} />
                    </span>
                    <button
                      className="icon-btn"
                      aria-label={"Delete " + s.name}
                      onClick={() =>
                        setModal({
                          type: "confirm",
                          title: "Delete this subject?",
                          text: "Its topics and study sessions will also be deleted.",
                          action: async () => {
                            await mutate(
                              "delete",
                              `/subjects/${s._id}`,
                              null,
                              (d) => {
                                d.subjects = d.subjects.filter(
                                  (x) => x._id !== s._id,
                                );
                                d.logs = d.logs.filter(
                                  (l) =>
                                    (l.subject?._id || l.subject) !== s._id,
                                );
                              },
                            );
                            setModal(null);
                          },
                        })
                      }
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                  <h2>{s.name}</h2>
                  <p>
                    {completed} of {s.topics.length} topics completed
                  </p>
                  <div className="progress-track">
                    <span
                      style={{
                        background: s.color,
                        width: `${s.topics.length ? (completed / s.topics.length) * 100 : 0}%`,
                      }}
                    />
                  </div>
                  <div className="topic-list">
                    {s.topics.length ? (
                      s.topics.map((t) => (
                        <div className="topic-row" key={t._id}>
                          <span
                            className={
                              t.status === "Completed"
                                ? "topic-check done"
                                : "topic-check"
                            }
                          >
                            {t.status === "Completed" && <Check size={12} />}
                          </span>
                          <span>{t.title}</span>
                          <select
                            aria-label={"Status for " + t.title}
                            value={t.status}
                            onChange={(e) => {
                              const status = e.target.value;
                              mutate(
                                "patch",
                                `/subjects/${s._id}/topics/${t._id}`,
                                { status },
                                (d) => {
                                  d.subjects
                                    .find((x) => x._id === s._id)
                                    .topics.find(
                                      (x) => x._id === t._id,
                                    ).status = status;
                                },
                              );
                            }}
                          >
                            {["Not started", "In progress", "Completed"].map(
                              (v) => (
                                <option key={v}>{v}</option>
                              ),
                            )}
                          </select>
                        </div>
                      ))
                    ) : (
                      <div className="muted small-text">
                        Start with one topic. Add it below.
                      </div>
                    )}
                  </div>
                  <button
                    className="add-topic"
                    onClick={() => setModal({ type: "topic", subject: s })}
                  >
                    <Plus size={15} />
                    Add a topic
                  </button>
                </section>
              );
            })}
          <button
            className="add-subject-card"
            onClick={() => setModal("subject")}
          >
            <span>
              <Plus size={26} />
            </span>
            <strong>A new space to learn</strong>
            <small>Add a subject</small>
          </button>
        </div>
      ) : (
        <section className="panel history-panel">
          {records.length ? (
            records.map((l) => (
              <div className="history-row" key={l._id}>
                <div className="history-date">
                  <strong>{prettyDate(l.date).split(" ")[0]}</strong>
                  <small>
                    {prettyDate(l.date).split(" ").slice(1).join(" ")}
                  </small>
                </div>
                <div className="history-info">
                  <span className="category-text">
                    {l.subject?.name || "Subject"}
                  </span>
                  <h3>{l.topic}</h3>
                  {l.notes && <p>{l.notes}</p>}
                  <span className="status-chip">{l.status}</span>
                </div>
                <span className="duration">
                  <Clock size={14} />
                  {hours(l.duration)}
                </span>
                <button
                  className="icon-btn"
                  aria-label="Edit session"
                  onClick={() => setModal({ type: "log", log: l })}
                >
                  <Pencil size={15} />
                </button>
                <button
                  className="icon-btn"
                  aria-label="Delete session"
                  onClick={() =>
                    setModal({
                      type: "confirm",
                      title: "Delete this session?",
                      text: "This study record will be permanently removed.",
                      action: () => remove(l),
                    })
                  }
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))
          ) : (
            <Empty
              title="A fresh page for your progress"
              text="Log a study session to see your learning history here."
            />
          )}
          <Pagination page={page} total={total} onChange={setPage} />
        </section>
      )}
    </>
  );
}
