import { useNavigate, Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Bell,
  BookOpen,
  Sparkles,
  ChevronRight,
  ArrowUpRight,
  ArrowRight,
  Plus,
  Clock,
  Flame,
  CalendarDays,
  CheckCheck,
  Info,
} from "lucide-react";
import { useApp } from "../context.js";
import { today, dayAgo } from "../data.js";
import { Icon, hours } from "../components/utils.jsx";
import { PageHeading, Empty } from "../components/ui.jsx";
import { WeeklyChart } from "../components/WeeklyChart.jsx";
import { StudyIllustration } from "../components/StudyIllustration.jsx";
import { NoticeRow } from "../components/NoticeRow.jsx";
import {LearningOrbit} from '../components/MotionScene.jsx';

export function Dashboard() {
  const {
    user,
    logs,
    subjects,
    notices,
    setModal,
    demo,
    summary,
    noticeUnread,
  } = useApp();
  const navigate = useNavigate();
  const total = summary.activity.find((a) => a.date === today())?.minutes || 0;
  const done = subjects
    .flatMap((s) => s.topics)
    .filter((t) => t.status === "Completed").length;
  let streak = 0;
  for (
    let i = summary.activity.some((l) => l.date === today()) ? 0 : 1;
    i < 366;
    i++
  ) {
    if (summary.activity.some((l) => l.date === dayAgo(i))) streak++;
    else break;
  }
  const unread = noticeUnread;
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <PageHeading
        title={`A fresh day, ${user.fullName.split(" ")[0]}.`}
        description="A little focus. A little progress. A step closer to your goals."
      >
        <span className="date-label">
          <CalendarDays size={15} />
          {new Date().toLocaleDateString("en-IN", {
            weekday: "short",
            day: "numeric",
            month: "short",
            year: "numeric",
          })}
        </span>
        <button className="primary" onClick={() => setModal("log")}>
          <Plus size={17} />
          Log study session
        </button>
      </PageHeading>
      <section className="welcome-banner">
        <div>
          <span className="caps"><span className="hero-live-dot"/> LESS CHAOS. MORE LIGHTBULB MOMENTS.</span>
          <h2>
            Big ideas.
            <br />
            <em>Small, brilliant steps.</em>
          </h2>
          <p>
            Keep your studies in sync, your deadlines in sight,
            <br className="desktop" /> and a little more space in your day.
          </p>
          <button className="banner-link" onClick={() => navigate("/planner")}>
            Let’s make progress <ArrowRight size={16} />
          </button>
        </div>
        <LearningOrbit semester={user.semester}/>
        <div className="banner-tag">
          <span />
          One day at a time
        </div>
      </section>
      {(!subjects.length || !logs.length) && <section className="start-path" aria-label="Getting started">
        <div><span className="eyebrow">A GOOD PLACE TO START</span><h2>Make this space yours.</h2></div>
        <button onClick={()=>navigate('/study')}><span>{subjects.length?'✓':'01'}</span><div>Add your subjects<small>Build your learning map</small></div><ArrowUpRight size={17}/></button>
        <button onClick={()=>setModal('log')}><span>{logs.length?'✓':'02'}</span><div>Log a little progress<small>Even 15 minutes counts</small></div><ArrowUpRight size={17}/></button>
        <button onClick={()=>navigate('/assistant')}><span>03</span><div>Find your next aha<small>Ask your study companion</small></div><ArrowUpRight size={17}/></button>
      </section>}
      <div className="stat-grid">
        {[
          [
            Clock,
            "Today's study time",
            hours(total),
            "Your time, well invested",
            "lavender",
          ],
          [
            Flame,
            "Study streak",
            `${streak} day${streak === 1 ? "" : "s"}`,
            "Keep the momentum going",
            "peach",
          ],
          [
            CheckCheck,
            "Topics completed",
            String(done),
            "Every topic is a step forward",
            "sage",
          ],
          [
            Bell,
            "Unread notifications",
            String(unread),
            "Curated for your academic profile",
            "blue",
          ],
        ].map(([I, label, value, sub, color]) => (
          <div className="stat-card" key={label}>
            <div className="stat-top">
              <span>{label}</span>
              <span className={"stat-icon " + color}>
                <Icon icon={I} size={18} />
              </span>
            </div>
            <strong>{value}</strong>
            <small>{sub}</small>
          </div>
        ))}
      </div>
      <div className="dashboard-middle">
        <WeeklyChart />
        <section className="ai-promo">
          <div className="ai-promo-top">
            <span className="ai-icon">
              <Sparkles size={23} />
            </span>
            <span className="subtle-pill">YOUR STUDY COMPANION</span>
          </div>
          <h2>
            A little clarity.
            <br />A lot of possibilities.
          </h2>
          <p>
            Untangle a tricky concept, plan your next study session, or find a
            fresh way to revise.
          </p>
          <button onClick={() => navigate("/assistant")}>
            Let’s figure it out <ArrowUpRight size={17} />
          </button>
          <div className="ai-promo-footer">
            <span />{" "}
            {demo
              ? "Explore the assistant · connection required"
              : "Powered by Gemini when connected"}
          </div>
        </section>
      </div>
      <div className="dashboard-bottom">
        <section className="panel">
          <div className="section-heading">
            <div>
              <h2>
                On your radar{" "}
                <span className="count-tag">{notices.length}</span>
              </h2>
              <p>University updates that matter to you.</p>
            </div>
            <Link className="text-link" to="/notifications">
              View all <ArrowRight size={14} />
            </Link>
          </div>
          <div className="sample-note">
            <Info size={13} />
            {notices.some((n) => n.sample)
              ? "Sample notices · live university sync is not enabled"
              : "Updates from official university sources"}
          </div>
          {notices.length ? (
            notices
              .slice(0, 3)
              .map((n) => <NoticeRow key={n._id} notice={n} compact />)
          ) : (
            <Empty
              title="You’re all caught up"
              text="Relevant notices will appear here."
            />
          )}
        </section>
        <section className="panel">
          <div className="section-heading">
            <div>
              <h2>Your subjects</h2>
              <p>Build understanding, one topic at a time.</p>
            </div>
            <Link className="text-link" to="/study">
              View all <ArrowRight size={14} />
            </Link>
          </div>
          {subjects.length ? (
            subjects.slice(0, 4).map((s, i) => {
              const completed = s.topics.filter(
                (t) => t.status === "Completed",
              ).length;
              return (
                <Link to="/study" className="subject-mini" key={s._id}>
                  <span
                    className="subject-symbol"
                    style={{ background: s.color + "18", color: s.color }}
                  >
                    <BookOpen size={18} />
                  </span>
                  <div>
                    <strong>{s.name}</strong>
                    <small>
                      {completed} of {s.topics.length} topics completed
                    </small>
                    <div className="progress-track">
                      <span
                        style={{
                          width: `${s.topics.length ? (completed / s.topics.length) * 100 : 0}%`,
                          background: s.color,
                        }}
                      />
                    </div>
                  </div>
                  <ChevronRight size={15} />
                </Link>
              );
            })
          ) : (
            <Empty
              title="Make room for your subjects"
              text="Add a subject to start your study journey."
            >
              <button className="secondary" onClick={() => setModal("subject")}>
                Add a subject
              </button>
            </Empty>
          )}
        </section>
      </div>
      <div className="gentle-quote">
        “You don’t have to be perfect. Just keep showing up.”{" "}
        <span>— A little reminder from Acadly</span>
      </div>
    </motion.div>
  );
}
