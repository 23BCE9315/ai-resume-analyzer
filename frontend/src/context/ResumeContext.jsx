import { createContext, useContext, useState } from "react";

/*
  ResumeContext

  Now that every feature lives on its own route instead of being
  stacked in one long page, the parsed resume and the pasted job
  description need to live above the route tree so any page
  (Analysis, Job Match, Optimizer, Interview Prep, etc.) can read
  and update them without re-uploading or re-pasting per page.

  This intentionally holds ONLY UI state (the in-memory resume
  object and job text string) — it does not change any backend
  contract. Every existing API call shape is untouched; this context
  just decides which component currently "owns" calling them.
*/
const ResumeContext = createContext(null);

export function ResumeProvider({ children }) {
  const [resume, setResume] = useState(null);
  const [jobText, setJobText] = useState("");
  const [lastFile, setLastFile] = useState(null);

  const value = { resume, setResume, jobText, setJobText, lastFile, setLastFile };

  return <ResumeContext.Provider value={value}>{children}</ResumeContext.Provider>;
}

export function useResume() {
  const ctx = useContext(ResumeContext);
  if (!ctx) {
    throw new Error("useResume must be used within a ResumeProvider");
  }
  return ctx;
}