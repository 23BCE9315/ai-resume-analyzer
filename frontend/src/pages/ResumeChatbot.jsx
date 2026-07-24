import { useState, useRef, useEffect } from "react";
import API from "../services/api";

const Icon = {
  Bot: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="11" width="18" height="10" rx="2" /><circle cx="12" cy="5" r="2" /><path d="M12 7v4" />
      <line x1="8" y1="16" x2="8" y2="16" /><line x1="16" y1="16" x2="16" y2="16" />
    </svg>
  ),
  Send: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="22" y1="2" x2="11" y2="13" /><polygon points="22 2 15 22 11 13 2 9 22 2" />
    </svg>
  ),
};

const SUGGESTED_PROMPTS = [
  "Summarize my resume",
  "What are my strongest skills?",
  "What projects have I done?",
  "What should I improve?",
  "Generate an elevator pitch",
  "What companies fit my profile?",
];

function TypingDots() {
  return (
    <span style={{ display: "inline-flex", gap: 4 }}>
      {[0, 1, 2].map((i) => (
        <span key={i} style={{
          width: 5, height: 5, borderRadius: "50%", background: "#818cf8",
          animation: `dotBounce 1.4s ease-in-out ${i * 0.2}s infinite`,
        }} />
      ))}
    </span>
  );
}

function ChatBubble({ role, content }) {
  const isUser = role === "user";
  return (
    <div style={{ display: "flex", justifyContent: isUser ? "flex-end" : "flex-start" }}>
      <div style={{
        maxWidth: "80%",
        padding: "11px 15px",
        borderRadius: isUser ? "14px 14px 4px 14px" : "14px 14px 14px 4px",
        background: isUser ? "linear-gradient(135deg, #6366f1, #8b5cf6)" : "rgba(255,255,255,0.05)",
        border: isUser ? "none" : "1px solid rgba(255,255,255,0.08)",
        color: isUser ? "white" : "#e2e8f0",
        fontSize: 13, lineHeight: 1.6, fontFamily: "'DM Sans', sans-serif",
        whiteSpace: "pre-wrap",
      }}>
        {content}
      </div>
    </div>
  );
}

export default function ResumeChatbot({ resume, jobText }) {
  const [messages, setMessages] = useState([
    { role: "assistant", content: "Hi! I can answer questions about this resume — try one of the prompts below, or ask your own." },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading]);

  const sendMessage = async (text) => {
    const question = (text ?? input).trim();
    if (!question || !resume || loading) return;

    setMessages((prev) => [...prev, { role: "user", content: question }]);
    setInput("");
    setLoading(true);

    try {
      const res = await API.post("/chat", {
        resume,
        job_text: jobText || "",
        question,
      });

      const reply = res.data?.success === false
        ? (res.data.error || "Something went wrong.")
        : res.data.answer;

      setMessages((prev) => [...prev, { role: "assistant", content: reply }]);
    } catch (err) {
      const msg =
        err.response?.data?.detail ||
        err.response?.data?.error ||
        err.message ||
        "Something went wrong. Please try again.";
      setMessages((prev) => [...prev, { role: "assistant", content: msg }]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendMessage();
  };

  return (
    <div
      style={{
        background: "rgba(255,255,255,0.03)",
        border: "1px solid rgba(255,255,255,0.08)",
        borderRadius: 20,
        padding: 24,
        backdropFilter: "blur(20px)",
        boxShadow: "0 1px 0 rgba(255,255,255,0.04) inset, 0 20px 40px rgba(0,0,0,0.25)",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 9, marginBottom: 16 }}>
        <span style={{ color: "#818cf8", display: "flex" }}><Icon.Bot /></span>
        <h3 style={{ color: "#f1f5f9", margin: 0, fontSize: 16, fontWeight: 600, fontFamily: "'Sora', sans-serif", letterSpacing: "-0.01em" }}>
          Resume Chatbot
        </h3>
      </div>

      <div
        ref={scrollRef}
        style={{
          height: 320,
          overflowY: "auto",
          display: "flex",
          flexDirection: "column",
          gap: 12,
          padding: "4px 4px 4px 0",
          marginBottom: 14,
        }}
      >
        {messages.map((m, i) => <ChatBubble key={i} role={m.role} content={m.content} />)}
        {loading && (
          <div style={{ display: "flex", justifyContent: "flex-start" }}>
            <div style={{
              padding: "11px 15px", borderRadius: "14px 14px 14px 4px",
              background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)",
            }}>
              <TypingDots />
            </div>
          </div>
        )}
      </div>

      {messages.length <= 1 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 14 }}>
          {SUGGESTED_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              onClick={() => sendMessage(prompt)}
              disabled={!resume || loading}
              style={{
                padding: "7px 13px", borderRadius: 999,
                border: "1px solid rgba(99,102,241,0.22)",
                background: "rgba(99,102,241,0.08)",
                color: "#a5b4fc", fontSize: 12, fontFamily: "'DM Sans', sans-serif",
                cursor: "pointer",
              }}
            >
              {prompt}
            </button>
          ))}
        </div>
      )}

      <form onSubmit={handleSubmit} style={{ display: "flex", gap: 10 }}>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={resume ? "Ask something about this resume…" : "Upload a resume first…"}
          disabled={!resume || loading}
          style={{
            flex: 1, padding: "11px 14px", borderRadius: 10,
            border: "1px solid rgba(255,255,255,0.1)",
            background: "rgba(255,255,255,0.03)",
            color: "#e2e8f0", fontSize: 13, fontFamily: "'DM Sans', sans-serif", outline: "none",
          }}
        />
        <button
          type="submit"
          disabled={!input.trim() || !resume || loading}
          style={{
            width: 42, height: 42, borderRadius: 10, border: "none",
            display: "flex", alignItems: "center", justifyContent: "center",
            background: "linear-gradient(135deg, #6366f1, #8b5cf6)",
            color: "white", cursor: !input.trim() ? "not-allowed" : "pointer",
            opacity: !input.trim() ? 0.4 : 1, flexShrink: 0,
          }}
        >
          <Icon.Send />
        </button>
      </form>
    </div>
  );
}