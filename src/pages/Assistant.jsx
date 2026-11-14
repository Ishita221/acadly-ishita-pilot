import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Link } from "react-router-dom";
import { useState, useEffect } from "react";
import {
  BookOpen,
  Sparkles,
  ArrowUpRight,
  ArrowRight,
  Target,
  Check,
  CalendarDays,
  Send,
  Trash2,
  LoaderCircle,
  MessageCircle,
} from "lucide-react";
import { useApp } from "../context.js";
import { api } from "../data.js";
import { PageHeading } from "../components/ui.jsx";

export function Assistant() {
  const { demo, user, messages, setMessages, notify, mutate } = useApp();
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [configured, setConfigured] = useState(false);
  useEffect(() => {
    if (!demo)
      api
        .get("/health")
        .then((r) => setConfigured(r.data.aiConfigured))
        .catch(() => {});
  }, [demo]);
  const send = async (e) => {
    e?.preventDefault();
    if (!input.trim() || busy) return;
    if (demo || !configured) {
      setError(
        "The AI assistant needs a server-side Gemini API key. Sign in to a connected backend to start a conversation.",
      );
      return;
    }
    const message = input.trim();
    setBusy(true);
    setError("");
    try {
      const r = await api.post("/chat", { message });
      setMessages((prev) => {
        const ids = new Set(prev.map((m) => m.id));
        const turn = r.data.turn || [
          { role: "user", text: message },
          { role: "model", text: r.data.reply, sources: r.data.sources },
        ];
        return [...prev, ...turn.filter((m) => !m.id || !ids.has(m.id))];
      });
      setInput("");
    } catch (e) {
      setError(
        e.response?.data?.message ||
          "Could not send your message. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <PageHeading
        eyebrow="A LITTLE HELP GOES A LONG WAY"
        title="Let’s figure it out, together."
        description="A patient study companion for your questions, plans, and lightbulb moments."
      >
        {messages.length > 0 && (
          <button
            className="secondary"
            onClick={() =>
              mutate("delete", "/chat", null, (d) => {
                d.messages = [];
              })
            }
          >
            <Trash2 size={15} />
            Clear conversation
          </button>
        )}
      </PageHeading>
      <section className="panel assistant-panel">
        <div className="assistant-topline">
          <span>
            <span className="ai-icon">
              <Sparkles size={21} />
            </span>
            <strong>Acadly assistant</strong>
          </span>
          <span className={"connection " + (configured ? "connected" : "")}>
            <i />
            {configured ? "Gemini connected" : "Connection required"}
          </span>
        </div>
        <div className="assistant-profile-context">
          <div>
            <strong>Using your saved profile</strong>
            <p>{user.university} · {user.course} · {user.branch} · Year {user.academicYear} · Semester {user.semester}</p>
            <span>Your subjects, topic progress, and recent study sessions help personalize replies.</span>
          </div>
          <Link to="/settings">Update profile <ArrowUpRight size={14} /></Link>
        </div>
        <div className="chat-area">
          {!messages.length ? (
            <div className="chat-welcome">
              <div className="large-spark">
                <Sparkles size={34} strokeWidth={1.3} />
              </div>
              <h2>What’s on your mind?</h2>
              <p>
                A tricky concept, a blank study plan, or a topic worth
                revisiting.
                <br />
                Let’s take it one step at a time.
              </p>
              <div className="prompt-grid">
                {[
                  [
                    BookOpen,
                    "Understand a concept",
                    "Explain binary search trees with a simple example.",
                  ],
                  [
                    CalendarDays,
                    "Make a study plan",
                    "Help me create a balanced 7-day revision plan.",
                  ],
                  [
                    MessageCircle,
                    "Test my understanding",
                    "Quiz me on database normalization, one question at a time.",
                  ],
                  [
                    Target,
                    "Find my focus",
                    "Based on my study history, what should I focus on next?",
                  ],
                ].map(([I, title, prompt]) => (
                  <button key={title} onClick={() => setInput(prompt)}>
                    <I size={19} />
                    <strong>{title}</strong>
                    <span>{prompt}</span>
                    <ArrowUpRight size={14} />
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((m, i) => (
              <div
                key={m._id || m.id || i}
                className={"chat-message " + m.role}
              >
                <span className="avatar small">
                  {m.role === "user" ? "You" : <Sparkles size={17} />}
                </span>
                <div>
                  <small>{m.role === "user" ? "You" : "Acadly"}</small>
                  <div className="markdown-answer">
                    <ReactMarkdown
                      remarkPlugins={[remarkGfm]}
                      components={{
                        img: () => null,
                        a: ({ href, children }) => (
                          <a
                            href={href}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {children}
                          </a>
                        ),
                      }}
                    >
                      {m.text}
                    </ReactMarkdown>
                  </div>
                  {m.sources?.length > 0 && (
                    <div className="chat-sources">
                      <strong>Approved sources used for context</strong>
                      {m.sources.map((source) => (
                        <a
                          key={source.number}
                          href={source.url}
                          target="_blank"
                          rel="noreferrer"
                        >
                          [{source.number}] {source.title} ↗
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
          {busy && (
            <div className="chat-thinking">
              <LoaderCircle className="spin" size={15} />
              Thinking it through…
            </div>
          )}
        </div>
        {error && (
          <div className="form-error" role="alert">
            {error}
          </div>
        )}
        <form className="chat-input" onSubmit={send}>
          <textarea
            rows={2}
            maxLength={4000}
            placeholder="Ask a question. Explore an idea. Make a plan…"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
          />
          <button
            className="primary"
            disabled={busy || !input.trim()}
            aria-label="Send message"
          >
            {busy ? (
              <LoaderCircle className="spin" size={19} />
            ) : (
              <ArrowRight size={20} />
            )}
          </button>
        </form>
        <p className="chat-disclaimer">
          Chats are encrypted in storage. Messages are processed by Google
          Gemini when sent. Authorized security reviewers may access chats for
          documented incidents; reviews are logged.
        </p>
        <div className="chat-disclaimer">
          {demo
            ? "Sample workspace · responses require a configured backend."
            : "AI can make mistakes. Check important academic information with official sources."}
        </div>
      </section>
    </>
  );
}
