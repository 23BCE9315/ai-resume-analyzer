import re
from typing import List, Dict, Any

# ─────────────────────────────────────────────
# STOPWORDS
# Common English words filtered out when extracting
# keywords from a job description, so the keyword set
# is dominated by skills/tools/requirements, not filler.
# ─────────────────────────────────────────────
STOPWORDS = {
    "the", "a", "an", "and", "or", "but", "if", "then", "is", "are", "was",
    "were", "be", "been", "being", "to", "of", "in", "on", "at", "by", "for",
    "with", "about", "against", "between", "into", "through", "during",
    "before", "after", "above", "below", "from", "up", "down", "out", "off",
    "over", "under", "again", "further", "once", "here", "there", "all",
    "any", "both", "each", "few", "more", "most", "other", "some", "such",
    "no", "nor", "not", "only", "own", "same", "so", "than", "too", "very",
    "can", "will", "just", "should", "now", "you", "your", "we", "our",
    "they", "their", "it", "its", "this", "that", "these", "those", "as",
    "have", "has", "had", "do", "does", "did", "doing", "would", "could",
    "may", "might", "must", "shall", "who", "whom", "which", "what", "when",
    "where", "why", "how", "i", "me", "my", "us", "him", "her", "his",
    "she", "he", "them", "while", "also", "etc", "including", "across",
    "looking", "strong", "good", "excellent", "ability", "experience",
    "years", "year", "work", "working", "team", "role", "job", "candidate",
    "candidates", "responsibilities", "requirements", "preferred",
    "required", "skills", "knowledge", "understanding", "familiarity",
    "plus", "join", "company", "use", "using", "build", "building",
    "bonus", "intern", "internship", "engineer", "engineering",
    "software", "developer", "development", "applicant", "applicants",
    "position", "apply", "opportunity", "design", "designing",
    "version", "control", "databases", "database", "based",
    "frontend", "backend", "fullstack", "basic", "basics",
    "preferred", "familiarity", "knowledge", "skilled", "proficient", "experienced",
    # Education/hiring-process filler — these are either handled by
    # the dedicated education-match scorer already (bachelor/degree/
    # field/related) or are generic hiring-post language with no
    # technical signal at all. Without these, they were leaking into
    # "critical missing skills" as if they were real skill gaps
    # (e.g. suggesting someone "add the skill: bachelor").
    "hiring", "hire", "bachelor", "bachelors", "master", "masters",
    "need", "needs", "needed", "looking", "role", "position", "join",
    "degree", "degrees", "related", "field", "solid", "minimum",
    "months", "month", "ago", "employer", "compensation", "benefits",
    "diversity", "inclusion", "please", "contact", "email", "resume",
    "cover", "letter", "submit", "application", "seeking", "proven",
    "track", "record", "passion", "passionate", "environment",
    "fast-paced", "dynamic", "collaborative", "self-motivated",
    "detail-oriented", "hands-on", "equal", "fundamentals", "fundamental",
    "qualifications", "qualification",
}

# A broader technical/skill keyword set than parser.py's KNOWN_SKILLS,
# since job descriptions reference far more tools and concepts than
# what we extract from a resume's Skills section alone.
TECH_KEYWORDS = [
    "Python", "Java", "C", "C++", "C#", "JavaScript", "TypeScript", "Go",
    "Rust", "Kotlin", "Swift", "PHP", "Ruby", "Scala", "R",
    "HTML", "CSS", "Sass", "Tailwind", "Bootstrap",
    "React", "Angular", "Vue", "Next.js", "Redux", "jQuery",
    "Node.js", "Express", "FastAPI", "Flask", "Django", "Spring",
    "Spring Boot", ".NET", "Laravel",
    "MongoDB", "MySQL", "PostgreSQL", "SQLite", "Redis", "Oracle",
    "SQL", "NoSQL", "GraphQL", "REST API", "REST APIs", "REST", "API", "APIs",
    "Git", "GitHub", "GitLab", "Bitbucket",
    "Docker", "Kubernetes", "Jenkins", "CI/CD", "Terraform", "Ansible",
    "AWS", "Azure", "GCP", "Google Cloud", "Cloud Computing",
    "TensorFlow", "PyTorch", "Keras", "Scikit-learn", "NumPy", "Pandas",
    "Machine Learning", "Deep Learning", "Data Science", "NLP",
    "Computer Vision", "Artificial Intelligence", "AI", "ML",
    "Flutter", "React Native", "Android", "iOS", "Firebase",
    "DSA", "Data Structures", "Algorithms", "OOP",
    "Operating Systems", "Computer Networks", "DBMS",
    "Agile", "Scrum", "Jira", "Linux", "Unix", "Bash", "Shell Scripting",
    "Microservices", "System Design", "OOP", "Testing", "Unit Testing",
    "Selenium", "Postman", "Figma", "UI/UX",
]


def _normalize(text):
    return text.lower().strip()


# ─────────────────────────────────────────────
# REQUIRED vs PREFERRED classification
# Most job descriptions distinguish "must have" requirements from
# "nice to have" bonuses, either via explicit section headers
# ("Preferred Qualifications:") or inline signal phrases ("a plus",
# "bonus points"). Splitting the JD into these two pools lets missing
# skills be reported honestly as "critical" vs "preferred" instead of
# one flat undifferentiated list — a JD asking for 10 things doesn't
# mean all 10 carry equal weight.
# ─────────────────────────────────────────────
PREFERRED_SECTION_HEADER = re.compile(
    r"^(preferred|nice.to.have|bonus|good.to.have|desirable|pluses?)\b.{0,30}:?\s*$", re.IGNORECASE
)
REQUIRED_SECTION_HEADER = re.compile(
    r"^(required|requirements?|must.have|minimum.qualifications?|essential|qualifications?)\b.{0,30}:?\s*$", re.IGNORECASE
)
INLINE_PREFERRED_SIGNAL = re.compile(
    r"\b(preferred|nice to have|bonus points?|a\s+plus|desirable|ideally|good to have)\b", re.IGNORECASE
)


def _split_jd_by_priority(job_text: str):
    """
    Splits a job description into (required_text, preferred_text).
    Lines are assigned to whichever section is currently active,
    switching on recognized section-header lines; an inline signal
    phrase ("...experience with Kubernetes is a plus") reclassifies
    just that line even without a dedicated header. Everything
    before any header, and the whole JD if no headers/signals exist
    at all, defaults to "required" — the safer assumption, since
    most JD content genuinely does describe real requirements.
    """
    lines = job_text.split("\n")
    required_lines, preferred_lines = [], []
    current = "required"

    for line in lines:
        stripped = line.strip()
        if not stripped:
            continue

        if PREFERRED_SECTION_HEADER.match(stripped):
            current = "preferred"
            continue
        if REQUIRED_SECTION_HEADER.match(stripped):
            current = "required"
            continue

        if INLINE_PREFERRED_SIGNAL.search(stripped):
            preferred_lines.append(stripped)
        else:
            (preferred_lines if current == "preferred" else required_lines).append(stripped)

    return " ".join(required_lines), " ".join(preferred_lines)


def classify_keywords_by_priority(job_text: str, keywords: List[str]):
    """
    Returns (critical, preferred) — each keyword goes to "critical"
    if it appears in the required-classified portion of the JD, else
    "preferred" if it only appears in the preferred-classified
    portion. A keyword appearing in both is treated as critical
    (the safer assumption when a JD is ambiguous/unstructured).
    """
    required_text, preferred_text = _split_jd_by_priority(job_text)
    required_norm = required_text.lower()
    preferred_norm = preferred_text.lower()

    critical, preferred = [], []
    for kw in keywords:
        pattern = r"\b" + re.escape(kw.lower()) + r"\b"
        in_required = bool(re.search(pattern, required_norm))
        in_preferred = bool(re.search(pattern, preferred_norm))

        if in_required or not in_preferred:
            critical.append(kw)
        else:
            preferred.append(kw)

    return critical, preferred


def extract_jd_keywords(job_text, max_keywords=25, max_generic=8):
    """
    Extracts a ranked keyword set from a job description.

    Strategy:
    1. Multi-word technical phrases from TECH_KEYWORDS that appear
       in the text (checked first, longest phrases first, so a
       match like "REST API" suppresses standalone "REST"/"API"
       from also being added separately).
    2. Remaining single-word technical terms found via the same
       list, skipping any already covered by a multi-word match.
    3. A small number of frequency-ranked generic capitalized/
       technical-looking tokens not already covered, to catch
       tools/terms outside the fixed list — capped at max_generic
       so common job-posting filler doesn't dilute the score.

    Returns a deduplicated list of keyword strings, technical/known
    matches first, then a limited set of frequency-ranked generic
    terms, capped at max_keywords overall.
    """
    if not job_text or not job_text.strip():
        return []

    normalized = _normalize(job_text)

    # Check longest phrases first so "REST API" is claimed before
    # its substrings "REST" and "API" get a chance to match.
    sorted_tech = sorted(TECH_KEYWORDS, key=lambda k: -len(k))

    matched_known = []
    covered_spans = []

    for keyword in sorted_tech:
        pattern = r"\b" + re.escape(keyword.lower()) + r"\b"
        match = re.search(pattern, normalized)
        if not match:
            continue

        span = match.span()
        # Skip if this match's span is fully inside an already
        # claimed (longer) keyword's span — prevents "API" from
        # also being added when "REST API" already matched there.
        if any(span[0] >= s and span[1] <= e for s, e in covered_spans):
            continue

        matched_known.append(keyword)
        covered_spans.append(span)

    # Restore a stable, readable order (roughly the order they
    # appear in TECH_KEYWORDS) rather than longest-first.
    order_index = {k: i for i, k in enumerate(TECH_KEYWORDS)}
    matched_known.sort(key=lambda k: order_index.get(k, 999))

    # Generic token frequency pass: words of length >= 4, alphabetic,
    # not in stopwords, not already covered by a matched known
    # keyword (case-insensitive) or any of its constituent words
    # (e.g. "machine"/"learning" shouldn't double-count alongside
    # the already-matched phrase "Machine Learning"). Limited to
    # max_generic terms so filler words don't outweigh real signal.
    matched_known_lower = {k.lower() for k in matched_known}
    matched_known_words = set()
    for k in matched_known:
        matched_known_words.update(k.lower().split())

    tokens = re.findall(r"[A-Za-z][A-Za-z+\-.]{3,}", job_text)

    freq = {}
    for tok in tokens:
        tok_norm = tok.strip(".-").lower()
        if not tok_norm or tok_norm in STOPWORDS:
            continue
        if tok_norm in matched_known_lower or tok_norm in matched_known_words:
            continue
        if len(tok_norm) < 4:
            continue
        freq[tok_norm] = freq.get(tok_norm, 0) + 1

    generic_ranked = sorted(freq.items(), key=lambda kv: -kv[1])
    generic_keywords = [tok for tok, _ in generic_ranked][:max_generic]

    combined = matched_known + generic_keywords
    return combined[:max_keywords]


def _cat(score: float, explanation: str) -> Dict[str, Any]:
    return {"score": max(0, min(100, round(score))), "explanation": explanation}


def score_skills_match(resume: Dict[str, Any], jd_keywords: List[str]) -> Dict[str, Any]:
    """Direct comparison: JD keywords against the resume's declared Skills list only."""
    skills = resume.get("skills") or []
    skills_lower = [str(s).lower() for s in skills] if isinstance(skills, list) else []

    if not jd_keywords:
        return _cat(70, "No job description keywords to compare against.")

    matched = [kw for kw in jd_keywords if kw.lower() in skills_lower or any(kw.lower() in s for s in skills_lower)]
    ratio = len(matched) / len(jd_keywords)
    return _cat(ratio * 100, f"{len(matched)} of {len(jd_keywords)} JD-relevant terms appear in your Skills list.")


def _score_technology_match(resume: Dict[str, Any], jd_keywords: List[str]) -> Dict[str, Any]:
    """
    Narrower than Keyword Match: only checks the subset of JD
    keywords that are recognized, named technologies (from
    TECH_KEYWORDS), found ANYWHERE in the resume — catching a tool
    used in a project but never listed under Skills, which Skills
    Match alone would miss.
    """
    tech_kws = [kw for kw in jd_keywords if kw in TECH_KEYWORDS]
    if not tech_kws:
        return _cat(75, "The job description doesn't emphasize specific named technologies.")

    haystack = _build_resume_haystack(resume)
    matched = [kw for kw in tech_kws if re.search(r"\b" + re.escape(kw.lower()) + r"\b", haystack)]
    ratio = len(matched) / len(tech_kws)
    return _cat(ratio * 100, f"{len(matched)} of {len(tech_kws)} named technologies from the job description appear in your resume.")


def _score_keyword_match(resume: Dict[str, Any], jd_keywords: List[str]) -> Dict[str, Any]:
    """
    Broadest overlap signal: every extracted JD keyword (named techs
    AND generic frequency-ranked domain terms) against the resume's
    full text — distinct from Technology Match, which only looks at
    the named-technology subset.
    """
    if not jd_keywords:
        return _cat(70, "No job description keywords to compare against.")

    haystack = _build_resume_haystack(resume)
    matched = [kw for kw in jd_keywords if re.search(r"\b" + re.escape(kw.lower()) + r"\b", haystack)]
    ratio = len(matched) / len(jd_keywords)
    return _cat(ratio * 100, f"Overall, {len(matched)} of {len(jd_keywords)} job description keywords (technologies and domain terms) appear somewhere in your resume.")


def score_project_match(resume: Dict[str, Any], jd_keywords: List[str]) -> Dict[str, Any]:
    """How well the Projects section specifically reflects what the JD asks for."""
    projects_text = str(resume.get("projects") or "").lower()
    if not projects_text.strip():
        return _cat(20, "No projects section detected.")
    if not jd_keywords:
        return _cat(70, "No job description keywords to compare against.")

    matched = [kw for kw in jd_keywords if re.search(r"\b" + re.escape(kw.lower()) + r"\b", projects_text)]
    ratio = len(matched) / len(jd_keywords)
    return _cat(ratio * 100, f"{len(matched)} of {len(jd_keywords)} job description keywords are reflected in your Projects section specifically.")


def score_experience_match(resume: Dict[str, Any], jd_keywords: List[str]) -> Dict[str, Any]:
    """
    How well the Experience section specifically reflects what the
    JD asks for. Degrades gracefully rather than harshly for resumes
    with no formal experience yet (common for students) — projects
    carry the rest of the weight in that case.
    """
    experience_text = str(resume.get("experience") or "").lower()
    if not experience_text.strip():
        return _cat(45, "No formal work experience section detected — common at an early career stage; your projects carry more of the weight here.")
    if not jd_keywords:
        return _cat(70, "No job description keywords to compare against.")

    matched = [kw for kw in jd_keywords if re.search(r"\b" + re.escape(kw.lower()) + r"\b", experience_text)]
    ratio = len(matched) / len(jd_keywords)
    return _cat(ratio * 100, f"{len(matched)} of {len(jd_keywords)} job description keywords are reflected in your Experience section specifically.")


DEGREE_LEVEL_PATTERNS = {
    "bachelor": [r"\bbachelor'?s?\b", r"\bb\.?\s?tech\b", r"\bb\.?\s?e\.?\b", r"\bb\.?\s?sc\b", r"\bundergraduate\b"],
    "master": [r"\bmaster'?s?\b", r"\bm\.?\s?tech\b", r"\bm\.?\s?s\.?\b", r"\bmsc\b", r"\bpostgraduate\b"],
    "phd": [r"\bph\.?\s?d\b", r"\bdoctorate\b"],
}
EDUCATION_FIELD_PATTERNS = [
    r"computer science", r"information technology", r"software engineering",
    r"electronics", r"electrical engineering", r"data science",
    r"artificial intelligence", r"machine learning", r"engineering",
]


def _score_education_match(resume: Dict[str, Any], job_text: str) -> Dict[str, Any]:
    """
    Checks whether the resume's education matches any degree-level
    or field-of-study requirement the JD specifies. If the JD
    doesn't mention either, this is scored as fully satisfied — it's
    not a real requirement to fail against.
    """
    education_text = str(resume.get("education") or "").lower()
    jd_lower = job_text.lower()

    jd_degree_levels = [level for level, patterns in DEGREE_LEVEL_PATTERNS.items() if any(re.search(p, jd_lower) for p in patterns)]
    jd_fields = [f for f in EDUCATION_FIELD_PATTERNS if re.search(f, jd_lower)]

    if not jd_degree_levels and not jd_fields:
        return _cat(100, "The job description doesn't specify a particular degree level or field of study.")

    level_match = any(any(re.search(p, education_text) for p in DEGREE_LEVEL_PATTERNS[level]) for level in jd_degree_levels) if jd_degree_levels else True
    field_match = any(re.search(f, education_text) for f in jd_fields) if jd_fields else True

    if level_match and field_match:
        return _cat(100, "Your education matches both the degree level and field of study the job description asks for.")
    if level_match or field_match:
        return _cat(65, "Your education partially matches what the job description asks for (degree level or field, but not both).")
    return _cat(35, "Your education doesn't clearly match the degree level or field of study the job description specifies.")


def _build_resume_haystack(resume):
    """
    Concatenates every text-bearing field of a parsed resume dict
    (as produced by parser.py's parse_resume) into one lowercase
    string for keyword matching. Handles both array fields (skills)
    and raw-string section fields (education/projects/experience).
    """
    parts = []

    skills = resume.get("skills")
    if isinstance(skills, list):
        parts.extend(str(s) for s in skills)
    elif isinstance(skills, str):
        parts.append(skills)

    for field in ("education", "projects", "experience", "raw_text"):
        value = resume.get(field)
        if isinstance(value, str):
            parts.append(value)
        elif isinstance(value, list):
            parts.extend(str(v) for v in value)

    return " ".join(parts).lower()


CATEGORY_WEIGHTS = {
    "skills_match": 20,
    "technology_match": 15,
    "keyword_match": 15,
    "project_match": 20,
    "experience_match": 15,
    "education_match": 15,
}
assert sum(CATEGORY_WEIGHTS.values()) == 100


def match_resume_to_job(resume: Dict[str, Any], job_text: str) -> Dict[str, Any]:
    """
    Production-quality resume-to-JD comparison. Replaces what used
    to be a single "matched keywords / total keywords" percentage —
    literal keyword counting — with six independently-weighted,
    explainable categories (Skills, Technology, Keyword, Project,
    Experience, Education Match), a critical-vs-preferred missing-
    skills breakdown (a JD asking for 10 things doesn't mean all 10
    matter equally), strong-vs-weak matches (is a skill demonstrated
    in a bullet, or only listed?), and concrete suggested
    improvements. Every score traces back to an actual count with an
    explanation attached — never a flat or fabricated percentage.

    Legacy fields (score, matched_keywords, missing_keywords,
    total_keywords) are preserved with their original meaning and
    shape, so existing frontend code keeps working unchanged; all
    the new depth is additive.
    """
    jd_keywords = extract_jd_keywords(job_text)

    if not jd_keywords:
        return {
            "score": 0, "matched_keywords": [], "missing_keywords": [], "total_keywords": 0,
            "categories": [], "readiness": {"score": 0, "label": "Not enough information"},
            "critical_skills": [], "preferred_skills": [],
            "critical_missing": [], "preferred_missing": [],
            "strong_matches": [], "weak_matches": [], "missing_technologies": [],
            "suggested_improvements": ["Paste a job description to get a real match analysis."],
        }

    haystack = _build_resume_haystack(resume)
    matched = [kw for kw in jd_keywords if re.search(r"\b" + re.escape(kw.lower()) + r"\b", haystack)]
    missing = [kw for kw in jd_keywords if kw not in matched]
    legacy_score = round((len(matched) / len(jd_keywords)) * 100)

    scorers = {
        "skills_match": ("Skills Match", score_skills_match(resume, jd_keywords)),
        "technology_match": ("Technology Match", _score_technology_match(resume, jd_keywords)),
        "keyword_match": ("Keyword Match", _score_keyword_match(resume, jd_keywords)),
        "project_match": ("Project Match", score_project_match(resume, jd_keywords)),
        "experience_match": ("Experience Match", score_experience_match(resume, jd_keywords)),
        "education_match": ("Education Match", _score_education_match(resume, job_text)),
    }

    categories = []
    weighted_total = 0.0
    for key, (label, result) in scorers.items():
        weight = CATEGORY_WEIGHTS[key]
        weighted_total += (result["score"] / 100) * weight
        categories.append({
            "key": key, "label": label, "score": result["score"], "weight": weight,
            "points_earned": round((result["score"] / 100) * weight), "points_max": weight,
            "explanation": result["explanation"],
        })

    readiness_score = round(weighted_total)
    if readiness_score >= 80:
        readiness_label = "Strong Fit"
    elif readiness_score >= 60:
        readiness_label = "Good Fit"
    elif readiness_score >= 40:
        readiness_label = "Developing Fit"
    else:
        readiness_label = "Not Ready Yet"

    # Critical vs preferred — classified across the FULL JD keyword
    # set (so "Preferred Skills" reflects everything the JD calls
    # nice-to-have, matched or not), plus the missing-only subsets.
    critical_skills, preferred_skills = classify_keywords_by_priority(job_text, jd_keywords)
    critical_missing = [kw for kw in critical_skills if kw in missing]
    preferred_missing = [kw for kw in preferred_skills if kw in missing]

    # Strong vs weak, among what IS present: "strong" means it shows
    # up in actual bullet content (projects/experience), not just a
    # bare Skills-list entry a reviewer might skim past.
    skills = resume.get("skills") or []
    skills_lower = [str(s).lower() for s in skills] if isinstance(skills, list) else []
    bullet_text = " ".join([str(resume.get("projects") or ""), str(resume.get("experience") or "")]).lower()

    strong_matches, weak_matches = [], []
    for kw in matched:
        kw_lower = kw.lower()
        in_bullets = bool(re.search(r"\b" + re.escape(kw_lower) + r"\b", bullet_text))
        in_skills_only = (kw_lower in skills_lower or any(kw_lower in s for s in skills_lower)) and not in_bullets
        (weak_matches if in_skills_only else strong_matches).append(kw)

    # Concrete, specific improvements tied to actual gaps — never
    # generic "improve your resume" filler.
    suggested_improvements = []
    if critical_missing:
        suggested_improvements.append(f"Add or demonstrate these critical skills if you genuinely have them: {', '.join(critical_missing[:5])}")
    if weak_matches:
        suggested_improvements.append(f"These are in your Skills list but not shown in any bullet — add one that uses them: {', '.join(weak_matches[:5])}")
    project_score = scorers["project_match"][1]["score"]
    if project_score < 50:
        suggested_improvements.append("Consider a project that more directly demonstrates what this job asks for")
    if not str(resume.get("experience") or "").strip() and scorers["experience_match"][1]["score"] < 50:
        suggested_improvements.append("An internship or research assistantship relevant to this role would strengthen your fit")
    if preferred_missing:
        suggested_improvements.append(f"Nice-to-have, not essential: {', '.join(preferred_missing[:5])}")

    return {
        # Legacy fields — unchanged shape and meaning.
        "score": legacy_score,
        "matched_keywords": matched,
        "missing_keywords": missing,
        "total_keywords": len(jd_keywords),

        # New, additive fields.
        "categories": categories,
        "readiness": {"score": readiness_score, "label": readiness_label},
        "critical_skills": critical_skills,
        "preferred_skills": preferred_skills,
        "critical_missing": critical_missing,
        "preferred_missing": preferred_missing,
        "strong_matches": strong_matches,
        "weak_matches": weak_matches,
        "missing_technologies": [kw for kw in missing if kw in TECH_KEYWORDS],
        "suggested_improvements": suggested_improvements,
    }