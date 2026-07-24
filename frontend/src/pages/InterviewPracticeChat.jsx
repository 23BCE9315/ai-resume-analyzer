import { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import API from "../services/api";
import { useResume } from "../context/ResumeContext";
import Card from "../components/ui/Card";

/*
  InterviewPracticeChat

  A chat-style loop on top of the existing question bank: ask a
  question, type an answer, get a "coverage check" back (NOT a grade
  — see interview_practice_service.py's docstring for why), request
  another question. Deterministic throughout, same as every other
  feature in this app — no LLM call anywhere, so the coverage check
  is explicitly framed as "which key ideas did you mention" rather
  than a judgment of answer quality.
*/

const CATEGORY_META = {
  technical: { label: "Technical", color: "#818cf8" },
  project: { label: "Project", color: "#a78bfa" },
  behavioral: { label: "Behavioral", color: "#34d399" },
  hr: { label: "HR", color: "#fbbf24" },
  company: { label: "Company-Specific", color: "#f472b6" },
  coding: { label: "Coding", color: "#60a5fa" },
  system_design: { label: "System Design", color: "#f97316" },
};

function coverageColor(label) {
  if (label === "Strong coverage") return "#34d399";
  if (label === "Partial coverage") return "#fbbf24";
  if (label === "Light coverage") return "#f97316";
  return "#f87171";
}

function ChatBubble({ from, children }) {
  const isBot = from === "bot";
  return (
    <div style={{ display: "flex", justifyContent: isBot ? "flex-start" : "flex-end", marginBottom: 14 }}>
      <div style={{
        maxWidth: "82%", padding: "13px 16px", borderRadius: 14,
        borderTopLeftRadius: isBot ? 4 : 14, borderTopRightRadius: isBot ? 14 : 4,
        background: isBot ? "var(--bg-card)" : "var(--accent-gradient)",
        border: isBot ? "1px solid var(--border-card)" : "none",
        color: isBot ? "var(--text-secondary)" : "white",
        fontSize: 13.5, lineHeight: 1.6,
      }}>
        {children}
      </div>
    </div>
  );
}

function CoverageCheckCard({ result }) {
  const color = coverageColor(result.coverage_label);
  return (
    <div style={{ padding: "14px 16px", borderRadius: 14, background: "var(--bg-card)", border: `1px solid ${color}33` }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
        <span style={{ fontSize: 11, color: "var(--text-muted)", fontFamily: "'DM Mono', monospace", textTransform: "uppercase", letterSpacing: "0.04em" }}>
          Coverage Check — not a grade
        </span>
        <span style={{ fontSize: 12.5, fontWeight: 700, color }}>
          {result.coverage_label}{result.coverage_ratio != null ? ` (${Math.round(result.coverage_ratio * 100)}%)` : ""}
        </span>
      </div>

      <p style={{ margin: "0 0 10px", fontSize: 12, color: "var(--text-muted)", lineHeight: 1.5 }}>
        This compares your answer against the key ideas in a strong reference answer — it can't judge phrasing, correctness beyond that, or how well you'd actually communicate this live. Treat it as "did I touch on the right things," not a verdict.
      </p>

      {result.note && (
        <p style={{ margin: "0 0 10px", fontSize: 12.5, color: "#fbbf24" }}>{result.note}</p>
      )}

      {result.matched_concepts?.length > 0 && (
        <div style={{ marginBottom: 8 }}>
          <span style={{ fontSize: 11, color: "#34d399", fontWeight: 600 }}>You mentioned: </span>
          <span style={{ fontSize: 12, color: "var(--text-tertiary)" }}>{result.matched_concepts.join(", ")}</span>
        </div>
      )}
      {result.missing_concepts?.length > 0 && (
        <div style={{ marginBottom: 8 }}>
          <span style={{ fontSize: 11, color: "#f87171", fontWeight: 600 }}>Didn't come up: </span>
          <span style={{ fontSize: 12, color: "var(--text-tertiary)" }}>{result.missing_concepts.join(", ")}</span>
        </div>
      )}
    </div>
  );
}

export default function InterviewPracticeChat() {
  const { resume, jobText } = useResume();
  const navigate = useNavigate();
  const scrollRef = useRef(null);

  const [category, setCategory] = useState("technical");
  const [started, setStarted] = useState(false);
  const [messages, setMessages] = useState([]); // [{type: 'question'|'answer'|'coverage'|'system', ...}]
  const [currentQuestion, setCurrentQuestion] = useState(null);
  const [askedQuestions, setAskedQuestions] = useState([]);
  const [answerText, setAnswerText] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [exhausted, setExhausted] = useState(false);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  const fetchNextQuestion = async (excludeList) => {
    setLoading(true);
    setError("");
    try {
      const res = await API.post("/interview-practice/next-question", {
        resume, job_text: jobText || "", category, exclude_questions: excludeList,
      });
      if (res.data?.success === false) throw new Error(res.data.error);

      if (res.data.exhausted) {
        setExhausted(true);
        setMessages((m) => [...m, { type: "system", text: res.data.message }]);
        setCurrentQuestion(null);
        return;
      }

      setExhausted(false);
      setCurrentQuestion(res.data.question);
      setMessages((m) => [...m, { type: "question", question: res.data.question }]);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Couldn't load a question. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleStart = async () => {
    if (!resume) return;
    setStarted(true);
    setMessages([]);
    setAskedQuestions([]);
    await fetchNextQuestion([]);
  };

  const handleSwitchCategory = async (newCategory) => {
    setCategory(newCategory);
    setMessages([]);
    setAskedQuestions([]);
    setExhausted(false);
    setLoading(true);
    setError("");
    try {
      const res = await API.post("/interview-practice/next-question", {
        resume, job_text: jobText || "", category: newCategory, exclude_questions: [],
      });
      if (res.data.exhausted) {
        setExhausted(true);
        setMessages([{ type: "system", text: res.data.message }]);
        setCurrentQuestion(null);
      } else {
        setCurrentQuestion(res.data.question);
        setMessages([{ type: "question", question: res.data.question }]);
      }
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Couldn't load a question.");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitAnswer = async () => {
    if (!answerText.trim() || !currentQuestion) return;
    const answered = answerText;
    setMessages((m) => [...m, { type: "answer", text: answered }]);
    setAnswerText("");
    setLoading(true);
    setError("");
    try {
      const res = await API.post("/interview-practice/score-answer", {
        question: currentQuestion, answer: answered,
      });
      if (res.data?.success === false) throw new Error(res.data.error);
      setMessages((m) => [...m, { type: "coverage", result: res.data }]);
      setAskedQuestions((prev) => [...prev, currentQuestion.question]);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Couldn't score that answer.");
    } finally {
      setLoading(false);
    }
  };

  const handleNextQuestion = async () => {
    await fetchNextQuestion(askedQuestions);
  };

  const awaitingAnswer = currentQuestion && messages[messages.length - 1]?.type === "question";

  return (
    <div>
      <h1 style={{ fontSize: 22, fontWeight: 700, color: "var(--text-primary)", fontFamily: "'Sora', sans-serif", marginBottom: 6 }}>
        Interview Practice Chat
      </h1>
      <p style={{ fontSize: 13, color: "var(--text-tertiary)", marginBottom: 18 }}>
        Answer questions one at a time and get a coverage check against a strong reference answer — deterministic, not an AI grade. Good for rehearsing what to say, not a substitute for a real mock interview.
      </p>

      <Card style={{ marginBottom: 18 }}>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {Object.entries(CATEGORY_META).map(([key, meta]) => (
            <button
              key={key}
              onClick={() => (started ? handleSwitchCategory(key) : setCategory(key))}
              disabled={loading}
              style={{
                padding: "7px 14px", borderRadius: 999, fontSize: 12, fontWeight: 600, cursor: loading ? "not-allowed" : "pointer",
                border: category === key ? `1px solid ${meta.color}66` : "1px solid var(--border-card)",
                background: category === key ? `${meta.color}1a` : "var(--bg-card)",
                color: category === key ? meta.color : "var(--text-tertiary)",
              }}
            >
              {meta.label}
            </button>
          ))}
        </div>
      </Card>

      {!started ? (
        <Card>
          <p style={{ margin: "0 0 14px", fontSize: 13.5, color: "var(--text-tertiary)" }}>
            Pick a category above, then start — you'll get one question at a time.
          </p>
          <button
            onClick={handleStart}
            disabled={!resume}
            style={{ padding: "11px 20px", borderRadius: 10, border: "none", cursor: resume ? "pointer" : "not-allowed", background: "var(--accent-gradient)", color: "white", fontSize: 13, fontWeight: 600, opacity: resume ? 1 : 0.5 }}
          >
            {resume ? "Start Practice" : "Upload a resume first"}
          </button>
        </Card>
      ) : (
        <Card>
          <div ref={scrollRef} style={{ maxHeight: 520, overflowY: "auto", padding: "4px 4px 8px", marginBottom: 16 }}>
            <AnimatePresence initial={false}>
              {messages.map((msg, i) => (
                <motion.div key={i} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.18 }}>
                  {msg.type === "question" && (
                    <ChatBubble from="bot">
                      <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 6 }}>
                        <span style={{
                          fontSize: 10, padding: "2px 8px", borderRadius: 999,
                          background: "rgba(255,255,255,0.08)", color: "var(--text-muted)", fontFamily: "'DM Mono', monospace",
                        }}>
                          {msg.question.difficulty}
                        </span>
                      </div>
                      {msg.question.question}
                    </ChatBubble>
                  )}
                  {msg.type === "answer" && <ChatBubble from="user">{msg.text}</ChatBubble>}
                  {msg.type === "coverage" && (
                    <div style={{ marginBottom: 14 }}>
                      <CoverageCheckCard result={msg.result} />
                    </div>
                  )}
                  {msg.type === "system" && (
                    <div style={{ textAlign: "center", padding: "14px 0" }}>
                      <p style={{ fontSize: 13, color: "var(--text-muted)" }}>{msg.text}</p>
                    </div>
                  )}
                </motion.div>
              ))}
            </AnimatePresence>

            {loading && (
              <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "6px 0" }}>
                <div style={{ width: 14, height: 14, borderRadius: "50%", border: "2px solid rgba(99,102,241,0.25)", borderTopColor: "#818cf8", animation: "spin 0.8s linear infinite" }} />
                <span style={{ fontSize: 12, color: "var(--text-muted)" }}>Thinking…</span>
                <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
              </div>
            )}
          </div>

          {error && <p style={{ marginBottom: 12, fontSize: 12.5, color: "#f87171" }}>{error}</p>}

          {exhausted ? (
            <div style={{ display: "flex", gap: 10 }}>
              <button onClick={() => navigate("/dashboard/interview-prep")} style={{ padding: "10px 16px", borderRadius: 10, border: "1px solid var(--border-strong)", background: "var(--bg-card)", color: "var(--text-secondary)", fontSize: 12.5, fontWeight: 600, cursor: "pointer" }}>
                Back to Question Bank
              </button>
            </div>
          ) : awaitingAnswer ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <textarea
                value={answerText}
                onChange={(e) => setAnswerText(e.target.value)}
                placeholder="Type your answer…"
                rows={4}
                style={{ width: "100%", padding: "12px 14px", borderRadius: 10, border: "1px solid var(--border-strong)", background: "var(--bg-card)", color: "var(--text-primary)", fontSize: 13, fontFamily: "inherit", resize: "vertical" }}
              />
              <button
                onClick={handleSubmitAnswer}
                disabled={loading || !answerText.trim()}
                style={{ alignSelf: "flex-start", padding: "10px 18px", borderRadius: 10, border: "none", cursor: loading || !answerText.trim() ? "not-allowed" : "pointer", background: "var(--accent-gradient)", color: "white", fontSize: 13, fontWeight: 600, opacity: loading || !answerText.trim() ? 0.6 : 1 }}
              >
                Submit Answer
              </button>
            </div>
          ) : (
            <button
              onClick={handleNextQuestion}
              disabled={loading}
              style={{ padding: "10px 18px", borderRadius: 10, border: "1px solid var(--border-strong)", background: "var(--bg-card)", color: "var(--text-secondary)", fontSize: 13, fontWeight: 600, cursor: loading ? "not-allowed" : "pointer" }}
            >
              Next Question
            </button>
          )}
        </Card>
      )}
    </div>
  );
}