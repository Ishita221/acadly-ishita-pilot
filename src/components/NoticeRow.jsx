import { GraduationCap, Bell, Bookmark, CalendarDays } from "lucide-react";
import { useApp } from "../context.js";
import { Icon, prettyDate } from "./utils.jsx";

export function NoticeRow({ notice: n, compact = false }) {
  const { user, mutate, setModal } = useApp();
  const read = user.readNotifications.includes(n._id);
  const bookmark = user.bookmarks.includes(n._id);
  const state = (key, val) =>
    mutate("patch", `/notifications/${n._id}/state`, { [key]: val }, (d) => {
      const k = key === "read" ? "readNotifications" : "bookmarks";
      d.user[k] = d.user[k].filter((x) => x !== n._id);
      if (val) d.user[k].push(n._id);
    });
  return (
    <div className={"notice-row " + (read ? "is-read" : "")}>
      <span
        className={
          "notice-icon " +
          (n.category === "Scholarships"
            ? "sage"
            : n.category === "Academic calendar"
              ? "blue"
              : "lavender")
        }
      >
        <Icon
          icon={
            n.category === "Academic calendar"
              ? CalendarDays
              : n.category === "Scholarships"
                ? GraduationCap
                : Bell
          }
          size={18}
        />
      </span>
      <div className="notice-content">
        <div className="notice-meta">
          <span className="category-text">{n.category}</span>
          {n.priority === "high" && (
            <span className="urgent-tag">Priority</span>
          )}
          {n.sample && <span className="sample-tag">Sample</span>}
        </div>
        <button
          className="notice-title"
          onClick={() => {
            state("read", true);
            setModal({ type: "notice", notice: n });
          }}
        >
          {n.title}
          {!read && <span className="unread-dot" />}
        </button>
        {!compact && <p>{n.body}</p>}
        <div className="notice-date">
          {prettyDate(n.publishedAt)}
          <span>·</span>
          {n.sourceName || "AKTU"}
          {n.deadline && (
            <>
              <span>·</span>
              <span className="deadline">
                {n.sample ? "Example deadline: " : "Deadline: "}
                {prettyDate(n.deadline)}
              </span>
            </>
          )}
        </div>
        {!compact && (
          <button
            className="text-link read-btn"
            onClick={() => state("read", !read)}
          >
            {read ? "Mark unread" : "Mark as read"}
          </button>
        )}
      </div>
      <button
        className={"icon-btn bookmark-btn " + (bookmark ? "saved" : "")}
        aria-label={bookmark ? "Remove bookmark" : "Bookmark notification"}
        onClick={() => state("bookmarked", !bookmark)}
      >
        <Bookmark size={17} fill={bookmark ? "currentColor" : "none"} />
      </button>
    </div>
  );
}
