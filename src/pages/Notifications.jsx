import { Pagination } from "../components/Pagination.jsx";
import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  GraduationCap,
  Bell,
  ArrowUpRight,
  Search,
  ExternalLink,
  Info,
} from "lucide-react";
import { useApp } from "../context.js";
import { categories, api } from "../data.js";
import { PageHeading, Empty } from "../components/ui.jsx";
import { NoticeRow } from "../components/NoticeRow.jsx";

export function Notifications() {
  const { notices, user, demo, notify, sourceStatus } = useApp();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All updates");
  const [tab, setTab] = useState("All");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1),
    [filtered, setFiltered] = useState(notices),
    [total, setTotal] = useState(notices.length);
  useEffect(() => setPage(1), [query, category, tab, sort]);
  useEffect(() => {
    if (demo) {
      let result = notices.filter(
        (n) =>
          (category === "All updates" || n.category === category) &&
          (n.title + " " + n.body)
            .toLowerCase()
            .includes(query.toLowerCase()) &&
          (tab !== "Bookmarked" || user.bookmarks.includes(n._id)) &&
          (tab !== "Unread" || !user.readNotifications.includes(n._id)),
      );
      result.sort((a, b) =>
        sort === "oldest"
          ? new Date(a.publishedAt) - new Date(b.publishedAt)
          : sort === "priority"
            ? a.priority === b.priority
              ? new Date(b.publishedAt) - new Date(a.publishedAt)
              : a.priority === "high"
                ? -1
                : 1
            : new Date(b.publishedAt) - new Date(a.publishedAt),
      );
      setTotal(result.length);
      setFiltered(result.slice((page - 1) * 50, page * 50));
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(
      () =>
        api
          .get("/notifications", {
            params: {
              page,
              limit: 50,
              q: query,
              category: category === "All updates" ? undefined : category,
              sort,
              unread: tab === "Unread" ? "true" : undefined,
              bookmarked: tab === "Bookmarked" ? "true" : undefined,
            },
            signal: controller.signal,
          })
          .then((r) => {
            setFiltered(r.data);
            setTotal(Number(r.headers["x-total-count"] || 0));
          })
          .catch((e) => {
            if (e.code !== "ERR_CANCELED")
              notify("Could not load notifications.");
          }),
      200,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [demo, notices, query, category, tab, sort, page]);
  return (
    <>
      <PageHeading
        eyebrow="STAY IN THE KNOW"
        title="Your academic radar."
        description="The updates you need, with a little less noise."
      />
      <div className="info-banner">
        <Info size={18} />
        <div>
          <strong>
            {notices.some((n) => n.sample)
              ? "You’re viewing sample university notices."
              : sourceStatus?.enabled
                ? "Official AKTU circulars, in one place."
                : "Your personalized university updates."}
          </strong>
          <p>
            {sourceStatus?.enabled
              ? "Official circulars are checked every " +
                Math.round(sourceStatus.intervalSeconds / 60) +
                " minutes. " +
                (sourceStatus.lastSuccessAt
                  ? "Last successful import: " +
                    new Date(sourceStatus.lastSuccessAt).toLocaleString(
                      "en-IN",
                    ) +
                    ". "
                  : sourceStatus.cachedAt
                    ? "Showing a verified official-source snapshot fetched on " + new Date(sourceStatus.cachedAt).toLocaleString("en-IN") + ". This is a dated copy, not live synchronization. "
                    : "Waiting for the first import. ") +
                (sourceStatus.status === "unavailable"
                  ? "The source is temporarily unavailable; showing previously imported notices. "
                  : "")
              : "Automatic AKTU synchronization is not enabled. "}
            Always verify complete requirements on the{" "}
            <a href="https://aktu.ac.in/" target="_blank" rel="noreferrer">
              official AKTU website <ExternalLink size={12} />
            </a>
            .
          </p>
        </div>
      </div>
      <div className="profile-filter">
        <GraduationCap size={18} />
        <span>
          Personalized for{" "}
          <strong>
            {user.university} · {user.course} · {user.branch} · Semester{" "}
            {user.semester}
          </strong>
        </span>
        <Link to="/settings">
          Edit profile <ArrowUpRight size={14} />
        </Link>
      </div>
      <section className="panel">
        <div className="filter-bar">
          <div className="tabs">
            {["All", "Unread", "Bookmarked"].map((t) => (
              <button
                className={tab === t ? "active" : ""}
                onClick={() => setTab(t)}
                key={t}
              >
                {t}
              </button>
            ))}
          </div>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            aria-label="Sort notifications"
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="priority">Priority first</option>
          </select>
        </div>
        <div className="notification-filters">
          <div className="search-input">
            <Search size={17} />
            <input
              placeholder="Search notifications…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <select
            aria-label="Notification category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            {["All updates", ...categories].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
        {filtered.length ? (
          filtered.map((n) => <NoticeRow key={n._id} notice={n} />)
        ) : (
          <Empty
            icon={Bell}
            title="Nothing on your radar here"
            text="Try another category or search term."
          />
        )}
        <Pagination page={page} total={total} onChange={setPage} />
        <div className="list-footer">
          {total} update{total === 1 ? "" : "s"} matching your preferences
        </div>
      </section>
    </>
  );
}
