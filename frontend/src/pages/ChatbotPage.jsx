import { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import ReactMarkdown from "react-markdown";
import API from "../services/api";
import { useResume } from "../context/ResumeContext";
import Card from "../components/ui/Card";

const SUGGESTED_PROMPTS = [
  "Summarize my resume", "What are my strongest skills?", "What projects have I done?",
  "What should I improve?", "Generate an elevator pitch", "What companies fit my profile?",
];

function TypingDots() {
  return (
    <span style={{ display: "inline-flex", gap: 4 }}>
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          animate={{ y: [0, -4, 0], opacity: [0.4, 1, 0.4] }}
          transition={{ duration: 1.2, repeat: Infinity, delay: i * 0.18 }}
          style={{ width: 5, height: 5, borderRadius: "50%", background: "#818cf8", display: "inline-block" }}
        />
      ))}
    </span>
  );
}

async function copyToClipboard(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
}

function ChatBubble({ role, content }) {
  const isUser = role === "user";
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const ok = await copyToClipboard(content);
    if (ok) { setCopied(true); setTimeout(() => setCopied(false), 1500); }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      style={{ display: "flex", justifyContent: isUser ? "flex-end" : "flex-start" }}
    >
      <div style={{ maxWidth: "82%" }}>
        <div style={{
          padding: "11px 15px",
          borderRadius: isUser ? "14px 14px 4px 14px" : "14px 14px 14px 4px",
          background: isUser ? "linear-gradient(135deg, #6366f1, #8b5cf6)" : "rgba(255,255,255,0.05)",
          border: isUser ? "none" : "1px solid rgba(255,255,255,0.08)",
          color: isUser ? "white" : "#e2e8f0",
          fontSize: 13.5, lineHeight: 1.65,
        }}>
          {isUser ? (
            content
          ) : (
            <div className="markdown-body">
              <ReactMarkdown>{content}</ReactMarkdown>
            </div>
          )}
        </div>
        {!isUser && (
          <button onClick={handleCopy} style={{ marginTop: 4, background: "none", border: "none", color: copied ? "#34d399" : "#64748b", fontSize: 11, cursor: "pointer", padding: 0 }}>
            {copied ? "Copied" : "Copy"}
          </button>
        )}
      </div>
    </motion.div>
  );
}

export default function ChatbotPage() {
  const { resume, jobText } = useResume();
  const navigate = useNavigate();

  const [messages, setMessages] = useState([
    { role: "assistant", content: "Hi! I can answer questions about this resume — try one of the prompts below, or ask your own." },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef(null);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, loading]);

  const sendMessage = async (text) => {
    const question = (text !== undefined ? text : input).trim();
    if (!question || !resume || loading) return;

    setMessages((prev) => [...prev, { role: "user", content: question }]);
    setInput("");
    setLoading(true);

    try {
      const res = await API.post("/chat", { resume, job_text: jobText || "", question });
      const reply = res.data?.success === false ? (res.data.error || "Something went wrong.") : res.data.answer;
      setMessages((prev) => [...prev, { role: "assistant", content: reply }]);
    } catch (err) {
      const msg = err.response?.data?.detail || err.response?.data?.error || err.message || "Something went wrong.";
      setMessages((prev) => [...prev, { role: "assistant", content: msg }]);
    } finally {
      setLoading(false);
    }
  };

  const handleClear = () => {
    setMessages([{ role: "assistant", content: "Chat cleared. Ask me anything about this resume." }]);
  };

  if (!resume) {
    return (
      <Card>
        <h2 style={{ margin: "0 0 8px", fontSize: 18, fontWeight: 700, color: "#f1f5f9", fontFamily: "'Sora', sans-serif" }}>No resume loaded yet</h2>
        <p style={{ margin: "0 0 16px", fontSize: 13.5, color: "#64748b" }}>Upload a resume to chat with the assistant about it.</p>
        <button onClick={() => navigate("/dashboard/upload")} style={{ padding: "10px 18px", borderRadius: 10, border: "none", cursor: "pointer", background: "linear-gradient(135deg, #6366f1, #8b5cf6)", color: "white", fontSize: 13, fontWeight: 600 }}>
          Upload Resume
        </button>
      </Card>
    );
  }

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 18 }}>
        <h1 style={{ fontSize: 22, fontWeight: 700, color: "#f1f5f9", fontFamily: "'Sora', sans-serif", margin: 0 }}>
          Resume Chatbot
        </h1>
        <button onClick={handleClear} style={{ padding: "8px 14px", borderRadius: 9, border: "1px solid rgba(255,255,255,0.1)", background: "rgba(255,255,255,0.03)", color: "#94a3b8", fontSize: 12.5, cursor: "pointer" }}>
          Clear Chat
        </button>
      </div>

      <Card>
        <div ref={scrollRef} style={{ height: 440, overflowY: "auto", display: "flex", flexDirection: "column", gap: 14, padding: "4px 4px 4px 0", marginBottom: 16 }}>
          {messages.map((m, i) => <ChatBubble key={i} role={m.role} content={m.content} />)}
          {loading && (
            <div style={{ display: "flex", justifyContent: "flex-start" }}>
              <div style={{ padding: "11px 15px", borderRadius: "14px 14px 14px 4px", background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)" }}>
                <TypingDots />
              </div>
            </div>
          )}
        </div>

        {messages.length <= 1 && (
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 14 }}>
            {SUGGESTED_PROMPTS.map((prompt) => (
              <button key={prompt} onClick={() => sendMessage(prompt)} disabled={loading} style={{ padding: "7px 13px", borderRadius: 999, border: "1px solid rgba(99,102,241,0.22)", background: "rgba(99,102,241,0.08)", color: "#a5b4fc", fontSize: 12, cursor: "pointer" }}>
                {prompt}
              </button>
            ))}
          </div>
        )}

        <form onSubmit={(e) => { e.preventDefault(); sendMessage(); }} style={{ display: "flex", gap: 10 }}>
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask something about this resume…"
            disabled={loading}
            style={{ flex: 1, padding: "11px 14px", borderRadius: 10, border: "1px solid rgba(255,255,255,0.1)", background: "rgba(255,255,255,0.03)", color: "#e2e8f0", fontSize: 13, outline: "none" }}
          />
          <button type="submit" disabled={!input.trim() || loading} style={{ width: 42, height: 42, borderRadius: 10, border: "none", background: "linear-gradient(135deg, #6366f1, #8b5cf6)", color: "white", cursor: !input.trim() ? "not-allowed" : "pointer", opacity: !input.trim() ? 0.4 : 1, flexShrink: 0 }}>
            ➤
          </button>
        </form>
      </Card>
    </div>
  );
}