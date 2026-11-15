import { AccountAction } from "./pages/AccountAction.jsx";
import { Planner } from "./pages/Planner.jsx";
import { Sources } from "./pages/Sources.jsx";
import { SecurityReview } from "./pages/SecurityReview.jsx";
import { createRoot } from "react-dom/client";
import { useState, useEffect, useRef, lazy, Suspense } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  NavLink,
  Navigate,
  useLocation,
  Link,
} from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  LayoutDashboard,
  Bell,
  BookOpen,
  CalendarDays,
  BookMarked,
  ChartNoAxesCombined,
  Sparkles,
  Settings,
  ChevronDown,
  ChevronRight,
  ArrowUpRight,
  Check,
  X,
  Menu,
  LoaderCircle,
  ShieldCheck,
  Leaf,
  Info,
} from "lucide-react";
import { Context } from "./context.js";
import {
  api,
  readDemo,
  saveDemo,
  matches,
  summarize,
  allowDemo,
} from "./data.js";
import { Icon } from "./components/utils.jsx";
import { Brand } from "./components/ui.jsx";
import { Modal } from "./components/Modal.jsx";
import { Dashboard } from "./pages/Dashboard.jsx";
import { Notifications } from "./pages/Notifications.jsx";
import { Study } from "./pages/Study.jsx";
import { Analytics } from "./pages/Analytics.jsx";
const Assistant = lazy(() =>
  import("./pages/Assistant.jsx").then((module) => ({
    default: module.Assistant,
  })),
);
import { SettingsPage } from "./pages/SettingsPage.jsx";
import { Auth } from "./pages/Auth.jsx";
import { Admin } from "./pages/Admin.jsx";
import "./styles.css";
import "./professional.css";
import "./motion-design.css";
import {MotionScene} from "./components/MotionScene.jsx";

function App() {
  const location = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);
  const [demo, setDemo] = useState(
    () => allowDemo && localStorage.getItem("acadly-mode") !== "account",
  );
  const [data, setData] = useState(() => readDemo());
  const [user, setUser] = useState(null);
  const [subjects, setSubjects] = useState([]);
  const [logs, setLogs] = useState([]);
  const [notices, setNotices] = useState([]);
  const [messages, setMessages] = useState([]);
  const [summary, setSummary] = useState(summarize([]));
  const [noticeUnread, setNoticeUnread] = useState(0);
  const [sourceStatus, setSourceStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState("");
  const [modal, setModal] = useState(null);
  const [menu, setMenu] = useState(false);
  const [service,setService]=useState(null);
  useEffect(()=>{api.get("/health").then(r=>setService(r.data)).catch(()=>{});},[]);
  const [network, setNetwork] = useState(
    navigator.onLine ? "connecting" : "offline",
  );
  const refreshRef = useRef(null);
  const notify = (m) => {
    setToast(m);
  };
  useEffect(() => {
    if (toast) {
      const id = setTimeout(() => setToast(""), 4200);
      return () => clearTimeout(id);
    }
  }, [toast]);
  const refresh = async () => {
    if (demo) {
      setUser(data.user);
      setSubjects(data.subjects);
      setLogs(
        data.logs.map((l) => ({
          ...l,
          subject:
            data.subjects.find(
              (s) => s._id === (l.subject?._id || l.subject),
            ) || l.subject,
        })),
      );
      setNotices(data.notices.filter((n) => matches(n, data.user)));
      setMessages(data.messages);
      setSummary(summarize(data.logs));
      setNoticeUnread(
        data.notices.filter(
          (n) =>
            matches(n, data.user) &&
            !data.user.readNotifications.includes(n._id),
        ).length,
      );
      setLoading(false);
      return;
    }
    try {
      const u = await api.get("/me");
      setUser(u.data);
      const values = await Promise.all(
        [
          "/subjects",
          "/logs",
          "/notifications",
          "/chat",
          "/study-summary",
          "/notification-source",
        ].map((p) => api.get(p)),
      );
      setSubjects(values[0].data);
      setLogs(values[1].data);
      setNotices(values[2].data);
      setMessages(values[3].data);
      setSummary(values[4].data);
      setSourceStatus(values[5].data);
      setNoticeUnread(Number(values[2].headers["x-unread-count"] || 0));
    } catch (e) {
      if (e.response?.status === 401) setUser(null);
      else notify("Could not connect to the server. Check your connection.");
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    refresh();
  }, [demo, data]);
  refreshRef.current = refresh;
  useEffect(() => {
    if (demo || !user?._id) return;
    let timer;
    const stream = new EventSource(
      (import.meta.env.VITE_API_URL || "/api") + "/events",
      { withCredentials: true },
    );
    const sync = () => {
      clearTimeout(timer);
      timer = setTimeout(
        () => {
          refreshRef.current?.();
          window.dispatchEvent(new Event("acadly-update"));
        },
        200 + Math.random() * 1800,
      );
    };
    stream.addEventListener("ready", () => {
      setNetwork("live");
      sync();
    });
    let lastAlert=0;
    stream.addEventListener("update", () => {
      sync();
      if(document.hidden && localStorage.getItem('acadly-browser-alerts')==='on' && 'Notification' in window && Notification.permission==='granted' && Date.now()-lastAlert>60000){
        lastAlert=Date.now();
        try{new Notification('Acadly',{body:'Your workspace has new updates. Open Acadly to catch up.',tag:'acadly-workspace'});}catch{}
      }
    });
    stream.onerror = () =>
      setNetwork(navigator.onLine ? "reconnecting" : "offline");
    const offline = () => setNetwork("offline"),
      online = () => {
        setNetwork("reconnecting");
        sync();
      };
    window.addEventListener("offline", offline);
    window.addEventListener("online", online);
    return () => {
      stream.close();
      clearTimeout(timer);
      window.removeEventListener("offline", offline);
      window.removeEventListener("online", online);
    };
  }, [demo, user?._id]);
  const mutate = async (method, path, payload, local) => {
    if (demo) {
      setData((prev) => {
        const next = structuredClone(prev);
        local?.(next);
        saveDemo(next);
        return next;
      });
      return true;
    }
    try {
      await api({ method, url: path, data: payload });
      await refresh();
      return true;
    } catch (e) {
      notify(e.response?.data?.message || "Unable to save. Please try again.");
      return false;
    }
  };
  const switchMode = (value) => {
    if (value && !allowDemo) return;
    localStorage.setItem("acadly-mode", value ? "demo" : "account");
    setUser(null);
    setLoading(true);
    setDemo(value);
  };
  const logout = async () => {
    if (!demo) {
      try {
        await api.post("/auth/logout");
      } catch {
        notify("Could not sign out. Please try again.");
        return;
      }
      setUser(null);
    } else switchMode(false);
  };
  const ctx = {
    summary,
    noticeUnread,
    allowDemo,
    network,
    sourceStatus,service,
    demo,
    data,
    user,
    subjects,
    logs,
    notices,
    messages,
    setMessages,
    notify,
    modal,
    setModal,
    mutate,
    refresh,
    switchMode,
    setUser,
    logout,
  };
  if (loading)
    return (
      <div className="loading">
        <Brand />
        <LoaderCircle className="spin" />
        <p>Opening your workspace…</p>
      </div>
    );
  return (
    <Context.Provider value={ctx}>
      <Routes>
        <Route path="/login" element={<Auth />} />
        <Route
          path="/forgot-password"
          element={<AccountAction kind="forgot-password" />}
        />
        <Route
          path="/reset-password"
          element={<AccountAction kind="reset-password" />}
        />
        <Route
          path="/verify-email"
          element={<AccountAction kind="verify-email" />}
        />
        <Route path="/register" element={<Auth register />} />
        <Route
          path="/*"
          element={
            user ? (
              <div className="app">
                <aside className={menu ? "sidebar open" : "sidebar"}>
                  <Brand />
                  <p className="brand-tagline">
                    Your Academic Life, Simplified.
                  </p>
                  <div className="workspace-label">WORKSPACE</div>
                  <nav>
                    {[
                      [LayoutDashboard, "Overview", "/"],
                      [Bell, "Notifications", "/notifications"],
                      [BookOpen, "Study tracker", "/study"],
                      [CalendarDays, "My plan", "/planner"],
                      [BookMarked, "Academic sources", "/sources"],
                      [ChartNoAxesCombined, "Analytics", "/analytics"],
                      [Sparkles, "AI assistant", "/assistant"],
                    ].map(([i, label, path]) => (
                      <NavLink
                        key={path}
                        to={path}
                        end={path === "/"}
                        onClick={() => setMenu(false)}
                      >
                        <Icon icon={i} />
                        <span>{label}</span>
                        {path === "/notifications" && (
                          <b className="nav-count">{noticeUnread}</b>
                        )}
                        {path === "/assistant" && (
                          <span className="tiny-new">NEW</span>
                        )}
                      </NavLink>
                    ))}
                    {["admin", "owner"].includes(user.role) && (
                      <NavLink to="/admin">
                        <Icon icon={ShieldCheck} />
                        Administration
                      </NavLink>
                    )}
                    {["owner", "security"].includes(user.role) && (
                      <NavLink to="/security">
                        <ShieldCheck size={20} />
                        Security review
                      </NavLink>
                    )}
                  </nav>
                  <div className="sidebar-bottom">
                    <div className="sidebar-note">
                      <span className="little-spark">✧</span>
                      <strong>A little progress, every day.</strong>
                      <p>
                        Big goals begin with small steps.
                        <br />
                        You’ve got this.
                      </p>
                    </div>
                    <NavLink className="settings-link" to="/settings">
                      <Icon icon={Settings} />
                      Settings
                    </NavLink>
                    <button
                      className="profile-mini"
                      onClick={() => setModal("profile")}
                    >
                      <span className="avatar">
                        {user.fullName
                          .split(" ")
                          .map((s) => s[0])
                          .slice(0, 2)
                          .join("")}
                      </span>
                      <span>
                        <strong>{user.fullName}</strong>
                        <small>
                          {user.course} · Semester {user.semester}
                        </small>
                      </span>
                      <Icon icon={ChevronDown} size={16} />
                    </button>
                  </div>
                  <div className="credit">Made with care by Ishita Srimali</div>
                </aside>
                {menu && (
                  <div className="scrim" onClick={() => setMenu(false)} />
                )}
                <div className="main-shell">
                  <header>
                    <div className="header-left">
                      <button
                        className="icon-btn mobile-menu"
                        aria-label="Open menu"
                        onClick={() => setMenu(true)}
                      >
                        <Menu />
                      </button>
                      <span className="breadcrumb">
                        My workspace <ChevronRight size={13} />{" "}
                        <strong>
                          {{
                            "/": "Overview",
                            "/notifications": "Notifications",
                            "/study": "Study tracker",
                            "/analytics": "Analytics",
                            "/assistant": "AI assistant",
                            "/settings": "Settings",
                            "/admin": "Administration",
                            "/security": "Security review",
                            "/planner": "My plan",
                            "/sources": "Academic sources",
                          }[location.pathname] || "Overview"}
                        </strong>
                      </span>
                    </div>
                    <div className="header-right">
                      {!demo && (
                        <span className={"live-pill " + network}>
                          <i />
                          {network === "live"
                            ? "Live updates"
                            : network === "offline"
                              ? "Offline"
                              : "Reconnecting…"}
                        </span>
                      )}
                      {demo ? (
                        <button
                          className="demo-pill"
                          onClick={() => switchMode(false)}
                        >
                          <span />
                          Sample workspace <ArrowUpRight size={13} />
                        </button>
                      ) : (
                        <span className="account-pill">
                          <ShieldCheck size={14} />
                          Personal workspace
                        </span>
                      )}
                      <Link
                        className="icon-btn notification-bell"
                        aria-label="View notifications"
                        to="/notifications"
                      >
                        <Bell size={19} />
                        <i />
                      </Link>
                      <button
                        className="avatar small"
                        aria-label="Edit profile"
                        onClick={() => setModal("profile")}
                      >
                        {user.fullName[0]}
                      </button>
                    </div>
                  </header>
                  <main>
                    <Routes>
                      <Route index element={<Dashboard />} />
                      <Route path="notifications" element={<Notifications />} />
                      <Route path="study" element={<Study />} />
                      <Route path="analytics" element={<Analytics />} />
                      <Route
                        path="assistant"
                        element={
                          <Suspense
                            fallback={
                              <div className="panel empty">
                                Opening your study companion…
                              </div>
                            }
                          >
                            <Assistant />
                          </Suspense>
                        }
                      />
                      <Route path="settings" element={<SettingsPage />} />
                      <Route
                        path="admin"
                        element={
                          ["admin", "owner"].includes(user.role) ? (
                            <Admin />
                          ) : (
                            <Navigate to="/" replace />
                          )
                        }
                      />
                      <Route
                        path="security"
                        element={
                          ["owner", "security"].includes(user.role) ? (
                            <SecurityReview />
                          ) : (
                            <Navigate to="/" replace />
                          )
                        }
                      />
                      <Route path="planner" element={<Planner />} />
                      <Route path="sources" element={<Sources />} />
                      <Route path="*" element={<Navigate to="/" replace />} />
                    </Routes>
                  </main>
                  <footer>
                    <span>
                      Acadly · A little more organized. A little less
                      overwhelmed.
                    </span>
                    <span>
                      <Leaf size={12} /> Make room for learning.
                    </span>
                  </footer>
                </div>
              </div>
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />
      </Routes>
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            role="status"
            className="toast"
          >
            <Info size={18} />
            {toast}
            <button aria-label="Dismiss" onClick={() => setToast("")}>
              <X size={15} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
      {modal && <Modal key={typeof modal === "string" ? modal : modal.type} />}
    </Context.Provider>
  );
}
createRoot(document.getElementById("root")).render(
  <BrowserRouter>
    <MotionScene />
    <App />
  </BrowserRouter>,
);
