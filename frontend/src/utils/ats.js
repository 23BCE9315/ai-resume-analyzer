/* ─────────────────────────────────────────────
   NORMALIZATION
   The backend returns education/projects/experience
   as raw "•"-bulleted multiline strings (not arrays),
   and doesn't return certifications as its own field
   (it lives inside raw_text). This function converts
   the resume into a consistent shape — every section
   becomes a real array of strings — so every other
   function and the UI never has to special-case types.
───────────────────────────────────────────── */
function splitBulletString(value) {
  if (Array.isArray(value)) return value.filter(Boolean);
  if (typeof value !== "string") return [];

  const trimmed = value.trim();
  if (!trimmed) return [];

  // Split on bullet markers ("•", "-", "*") at the start of a line/segment
  const parts = trimmed
    .split(/(?:^|\n)\s*[•\-\*]\s*/)
    .map((s) => s.replace(/\s+/g, " ").trim())
    .filter(Boolean);

  // If no bullet markers were found at all, fall back to the whole string
  return parts.length ? parts : [trimmed];
}

function extractCertifications(resume) {
  if (Array.isArray(resume.certifications)) return resume.certifications.filter(Boolean);
  if (typeof resume.certifications === "string" && resume.certifications.trim()) {
    return splitBulletString(resume.certifications);
  }

  // Fall back to pulling a "Certifications" section out of raw_text
  const rawText = resume.raw_text;
  if (typeof rawText !== "string") return [];

  const match = rawText.match(/Certifications\s*\n([\s\S]*?)(?:\n[A-Z][a-zA-Z ]+\n|$)/);
  if (!match) return [];

  return splitBulletString(match[1]);
}

export function normalizeResume(resume) {
  if (!resume || typeof resume !== "object") {
    return {
      name: "", email: "", phone: "",
      skills: [], education: [], projects: [], experience: [], certifications: [],
    };
  }

  return {
    ...resume,
    skills: Array.isArray(resume.skills) ? resume.skills.filter(Boolean) : [],
    education: splitBulletString(resume.education),
    projects: splitBulletString(resume.projects),
    experience: splitBulletString(resume.experience),
    certifications: extractCertifications(resume),
  };
}

export function calculateATS(resume) {
  const r = normalizeResume(resume);
  let score = 0;

  if (r.name) score += 10;
  if (r.email) score += 10;
  if (r.phone) score += 10;

  if (r.skills.length >= 5) score += 20;

  if (r.education.length) score += 15;

  if (r.projects.length) score += 15;

  if (r.experience.length) score += 20;

  if (r.certifications.length) score += 10;

  return Math.min(score, 100);
}

export function getStrengths(resume) {
  const r = normalizeResume(resume);
  const strengths = [];

  if (r.skills.length > 8)
    strengths.push("Strong technical skill set");

  if (r.projects.length >= 2)
    strengths.push("Good project portfolio");

  if (r.experience.length)
    strengths.push("Has internship/work experience");

  if (r.certifications.length)
    strengths.push("Industry certifications available");

  if (r.github)
    strengths.push("GitHub profile included");

  return strengths;
}

export function getWeaknesses(resume) {
  const r = normalizeResume(resume);
  const weaknesses = [];

  if (!r.summary)
    weaknesses.push("Professional summary missing");

  if (!r.github)
    weaknesses.push("GitHub profile missing");

  if (!r.linkedin)
    weaknesses.push("LinkedIn profile missing");

  if (!r.certifications.length)
    weaknesses.push("No certifications detected");

  if (!r.experience.length)
    weaknesses.push("No experience section");

  return weaknesses;
}

export function getStats(resume) {
  const r = normalizeResume(resume);
  return {
    skills: r.skills.length,
    projects: r.projects.length,
    experience: r.experience.length,
    education: r.education.length,
    certifications: r.certifications.length,
  };
}

/* ─────────────────────────────────────────────
   NEW: ATS BREAKDOWN
   Returns a per-category score (0-100) used to
   render the 7-card breakdown with progress bars.
───────────────────────────────────────────── */
export function calculateBreakdown(resume) {
  const r = normalizeResume(resume);
  const clamp = (n) => Math.max(0, Math.min(100, n));

  // Skills: scaled against a target of 10 skills
  const skillsScore = clamp((r.skills.length / 10) * 100);

  // Projects: scaled against a target of 3 projects
  const projectsScore = clamp((r.projects.length / 3) * 100);

  // Experience: scaled against a target of 2 entries
  const experienceScore = clamp((r.experience.length / 2) * 100);

  // Education: any entry present is treated as complete
  const educationScore = r.education.length ? 100 : 0;

  // Contact: name + email + phone, evenly weighted
  const contactFields = [r.name, r.email, r.phone];
  const contactScore = clamp(
    (contactFields.filter(Boolean).length / contactFields.length) * 100
  );

  // Formatting: proxy signal — presence of summary + at least one of
  // github/linkedin suggests a more complete, well-formatted resume
  let formattingPoints = 0;
  if (r.summary) formattingPoints += 50;
  if (r.github || r.linkedin) formattingPoints += 50;
  const formattingScore = clamp(formattingPoints);

  // Keywords: derived from how many placement keywords are present
  const totalKeywords = PLACEMENT_KEYWORDS.length;
  const foundKeywords = totalKeywords - getMissingKeywords(resume).length;
  const keywordsScore = clamp((foundKeywords / totalKeywords) * 100);

  return [
    { label: "Skills", score: Math.round(skillsScore) },
    { label: "Projects", score: Math.round(projectsScore) },
    { label: "Experience", score: Math.round(experienceScore) },
    { label: "Education", score: Math.round(educationScore) },
    { label: "Contact", score: Math.round(contactScore) },
    { label: "Formatting", score: Math.round(formattingScore) },
    { label: "Keywords", score: Math.round(keywordsScore) },
  ];
}

/* ─────────────────────────────────────────────
   NEW: MISSING KEYWORDS
   Compares resume text (skills + projects + experience
   descriptions) against a placement-relevant keyword list.
───────────────────────────────────────────── */
export const PLACEMENT_KEYWORDS = [
  "React",
  "Node",
  "MongoDB",
  "Docker",
  "AWS",
  "Git",
  "REST API",
  "DSA",
  "SQL",
  "OOP",
  "Operating Systems",
  "Computer Networks",
  "DBMS",
];

function buildResumeHaystack(resume) {
  const r = normalizeResume(resume);
  const parts = [...r.skills, ...r.projects, ...r.experience, ...r.education];
  return parts.join(" ").toLowerCase();
}

export function getMissingKeywords(resume) {
  const haystack = buildResumeHaystack(resume);

  return PLACEMENT_KEYWORDS.filter((keyword) => {
    const normalized = keyword.toLowerCase();
    return !haystack.includes(normalized);
  });
}