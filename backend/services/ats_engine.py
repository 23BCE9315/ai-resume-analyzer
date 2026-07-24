"""
ats_engine.py

The single, canonical ATS scoring engine. Before this file existed,
"ATS score" was computed four separate times with four slightly
different, shallow heuristics: main.py's `_quick_ats_score`,
report_service.py's inline calc, resume_rewriter.py's
`_calculate_ats_score`, and the frontend's `calculateATS` in
ats.js — none of which explained *why* a score was what it was, and
none of which agreed with each other (the same resume could show a
different ATS score depending on which page you were looking at).

This replaces all of them. One weighted, 12-category, fully
explainable engine:

    Skills Match, Keyword Density, Experience Quality, Project
    Quality, Education, Section Completeness, Formatting, Contact
    Information, Resume Length, Action Verbs, Achievements,
    Quantified Impact

Every category returns not just a number but the specific evidence
behind it (e.g. "3 of 8 project bullets open with a strong action
verb") and a concrete suggestion tied to that evidence — never a
generic "improve your resume" placeholder. Deterministic and
explainable throughout: no ML/embedding calls, so every score can
point to the literal resume text that produced it.
"""

import re
from typing import Any, Dict, List, Optional

from services.text_analysis import (
    split_bullets,
    action_verb_stats,
    quantified_impact_stats,
    achievement_language_stats,
    grammar_check,
)

# Generic, JD-independent keyword list used for "Keyword Density"
# when no job description is supplied — broad, placement-relevant
# terms spanning CS fundamentals and common stack technologies, not
# tied to any one tech stack so it's fair to any resume.
GENERIC_PLACEMENT_KEYWORDS = [
    "React", "Node", "MongoDB", "SQL", "Docker", "AWS", "Git", "REST API",
    "Data Structures", "Algorithms", "OOP", "Operating Systems",
    "Computer Networks", "DBMS", "System Design", "CI/CD", "Testing",
    "Agile", "API", "Cloud", "Microservices",
]

CATEGORY_WEIGHTS = {
    "skills_match": 11,
    "keyword_density": 9,
    "experience_quality": 8,
    "project_quality": 12,
    "education": 5,
    "section_completeness": 9,
    "formatting": 5,
    "contact_information": 9,
    "resume_length": 5,
    "action_verbs": 7,
    "achievements": 6,
    "quantified_impact": 7,
    "grammar": 7,
}
assert sum(CATEGORY_WEIGHTS.values()) == 100


def _has_content(resume: Dict[str, Any], field: str) -> bool:
    v = resume.get(field)
    if isinstance(v, list):
        return len(v) > 0
    if isinstance(v, str):
        return bool(v.strip())
    return False


def _combined_bullets(resume: Dict[str, Any]) -> List[str]:
    return split_bullets(resume.get("projects")) + split_bullets(resume.get("experience"))


def _cat(score: float, explanation: str, suggestions: Optional[List[str]] = None) -> Dict[str, Any]:
    score = max(0, min(100, round(score)))
    return {"score": score, "explanation": explanation, "suggestions": suggestions or []}


# ─────────────────────────────────────────────
# CATEGORY SCORERS
# Each takes (resume, job_text) and returns _cat(...). job_text is
# "" when no JD was supplied — every scorer degrades gracefully to a
# JD-independent heuristic in that case rather than crashing/skipping.
# ─────────────────────────────────────────────

def _score_skills_match(resume: Dict[str, Any], job_text: str) -> Dict[str, Any]:
    skills = resume.get("skills") or []
    skills = [str(s) for s in skills] if isinstance(skills, list) else []

    if job_text and job_text.strip():
        from job_matcher import extract_jd_keywords
        jd_keywords = extract_jd_keywords(job_text, max_keywords=20)
        if not jd_keywords:
            return _cat(70, "Job description supplied, but no clear required skills could be extracted from it.", [])

        skills_lower = [s.lower() for s in skills]
        matched = [kw for kw in jd_keywords if kw.lower() in skills_lower or any(kw.lower() in s for s in skills_lower)]
        missing = [kw for kw in jd_keywords if kw not in matched]
        ratio = len(matched) / len(jd_keywords)

        suggestions = []
        if missing:
            suggestions.append(f"Add or highlight these JD-relevant skills if you genuinely have them: {', '.join(missing[:6])}")

        return _cat(
            ratio * 100,
            f"{len(matched)} of {len(jd_keywords)} skills the job description asks for are present in your Skills section.",
            suggestions,
        )

    # No JD — score skill count against a reasonable target.
    target = 10
    count = len(skills)
    suggestions = [] if count >= target else [f"List {target - count} more relevant technical skills — aim for {target}+"]
    return _cat(
        (count / target) * 100,
        f"{count} skill(s) listed (target: {target}+ for strong ATS keyword coverage).",
        suggestions,
    )


def _score_keyword_density(resume: Dict[str, Any], job_text: str) -> Dict[str, Any]:
    haystack = " ".join([
        str(resume.get("skills") or ""), str(resume.get("projects") or ""),
        str(resume.get("experience") or ""), str(resume.get("education") or ""),
        str(resume.get("summary") or ""),
    ]).lower()

    if job_text and job_text.strip():
        from job_matcher import extract_jd_keywords
        keywords = extract_jd_keywords(job_text, max_keywords=20)
        source = "the job description"
    else:
        keywords = GENERIC_PLACEMENT_KEYWORDS
        source = "common placement-relevant terms"

    if not keywords:
        return _cat(70, "No keyword list available to check against.", [])

    found = [kw for kw in keywords if kw.lower() in haystack]
    missing = [kw for kw in keywords if kw not in found]
    ratio = len(found) / len(keywords)

    suggestions = []
    if missing:
        suggestions.append(f"Consider weaving in (only where genuinely true): {', '.join(missing[:6])}")

    return _cat(
        ratio * 100,
        f"{len(found)} of {len(keywords)} {source} appear somewhere in your resume content.",
        suggestions,
    )


def _score_experience_quality(resume: Dict[str, Any], job_text: str) -> Dict[str, Any]:
    bullets = split_bullets(resume.get("experience"))
    if not bullets:
        return _cat(30, "No work/internship experience section detected.",
                    ["Add internships, freelance work, or research assistantships if you have any — even short-term counts"])

    target = 3
    count_score = min(100, (len(bullets) / target) * 100)
    avg_len = sum(len(b) for b in bullets) / len(bullets)
    detail_penalty = 15 if avg_len < 40 else 0

    suggestions = []
    if len(bullets) < target:
        suggestions.append(f"Add more detail to your experience section — {len(bullets)} bullet(s) found, aim for {target}+")
    if detail_penalty:
        suggestions.append("Experience bullets are quite brief — describe your specific contribution and outcome, not just the task")

    return _cat(count_score - detail_penalty, f"{len(bullets)} experience bullet(s) detected.", suggestions)


def _score_project_quality(resume: Dict[str, Any], job_text: str) -> Dict[str, Any]:
    bullets = split_bullets(resume.get("projects"))
    if not bullets:
        return _cat(20, "No projects detected.", ["Add 2-3 projects with clear technical detail and outcomes"])

    target = 4
    count_score = min(100, (len(bullets) / target) * 100)
    avg_len = sum(len(b) for b in bullets) / len(bullets)
    detail_penalty = 15 if avg_len < 40 else 0

    suggestions = []
    if len(bullets) < target:
        suggestions.append(f"Add more project detail — {len(bullets)} bullet(s) found across your projects, aim for {target}+")
    if detail_penalty:
        suggestions.append("Project bullets are quite brief — mention the specific technical decisions and your individual contribution")

    return _cat(count_score - detail_penalty, f"{len(bullets)} project bullet(s) detected.", suggestions)


def _score_education(resume: Dict[str, Any], job_text: str) -> Dict[str, Any]:
    has_edu = _has_content(resume, "education")
    if has_edu:
        return _cat(95, "Education section is present.", [])
    return _cat(20, "No education section detected.", ["Add your degree, institution, and graduation year"])


def _score_section_completeness(resume: Dict[str, Any], job_text: str) -> Dict[str, Any]:
    checks = {
        "Professional Summary": _has_content(resume, "summary"),
        "Skills": _has_content(resume, "skills"),
        "Education": _has_content(resume, "education"),
        "Projects or Experience": _has_content(resume, "projects") or _has_content(resume, "experience"),
        "Contact (name + email)": bool(resume.get("name")) and bool(resume.get("email")),
    }
    present = [k for k, v in checks.items() if v]
    missing = [k for k, v in checks.items() if not v]
    ratio = len(present) / len(checks)

    suggestions = [f"Add a {m} section" for m in missing]
    return _cat(ratio * 100, f"{len(present)} of {len(checks)} core sections present" + (f" — missing: {', '.join(missing)}" if missing else "."), suggestions)


def _score_formatting(resume: Dict[str, Any], job_text: str) -> Dict[str, Any]:
    """
    A proxy signal, not true visual/layout analysis — this engine
    only has parsed text to work with, not the PDF's rendered
    layout. Scored on structural signals that correlate with a
    clean, ATS-friendly format: a real summary (vs. no intro at
    all), bullet-structured sections (vs. one dense paragraph), and
    a raw-text length that isn't suspiciously short (a common sign
    of a parsing/formatting problem — e.g. a table-heavy or
    heavily-graphic resume an ATS would also struggle with).
    """
    points = 0
    issues = []

    if _has_content(resume, "summary"):
        points += 30
    else:
        issues.append("no professional summary")

    project_bullets = split_bullets(resume.get("projects"))
    experience_bullets = split_bullets(resume.get("experience"))
    if len(project_bullets) + len(experience_bullets) >= 2:
        points += 40
    else:
        issues.append("little bullet-structured content")

    raw_len = len(str(resume.get("raw_text") or ""))
    if raw_len >= 800:
        points += 30
    elif raw_len >= 300:
        points += 15
    else:
        issues.append("very little extractable text — check for a table/image-heavy layout that ATS systems struggle to parse")

    suggestions = []
    if issues:
        suggestions.append("Use a single-column, text-based layout with clear bullet points rather than tables or graphics")

    feedback = "Structure reads as ATS-friendly (inferred from content, not visual layout)." if not issues else f"Possible formatting concerns: {', '.join(issues)}."
    return _cat(points, feedback, suggestions)


def _score_contact_information(resume: Dict[str, Any], job_text: str) -> Dict[str, Any]:
    fields = {
        "name": resume.get("name"), "email": resume.get("email"), "phone": resume.get("phone"),
        "LinkedIn": resume.get("linkedin"), "GitHub": resume.get("github"),
    }
    present = [k for k, v in fields.items() if v]
    missing = [k for k, v in fields.items() if not v]
    ratio = len(present) / len(fields)

    suggestions = [f"Add your {m}" for m in missing]
    return _cat(ratio * 100, f"{len(present)} of {len(fields)} contact fields present" + (f" — missing: {', '.join(missing)}" if missing else "."), suggestions)


def _score_resume_length(resume: Dict[str, Any], job_text: str) -> Dict[str, Any]:
    word_count = len(str(resume.get("raw_text") or "").split())

    if word_count == 0:
        return _cat(0, "No extractable text found.", ["Re-check that the PDF isn't image-based/scanned"])
    if word_count < 150:
        return _cat(40, f"~{word_count} words — quite short for a resume ATS systems can confidently rank.",
                    ["Expand with more project/experience detail — aim for roughly 300-700 words for a 1-page resume"])
    if word_count > 1000:
        return _cat(55, f"~{word_count} words — long enough that key details may get buried or truncated by some ATS parsers.",
                    ["Trim to the most relevant, recent content — aim for roughly 300-700 words unless you have extensive experience"])
    return _cat(100, f"~{word_count} words — a healthy length for ATS parsing.", [])


def _score_action_verbs(resume: Dict[str, Any], job_text: str) -> Dict[str, Any]:
    bullets = _combined_bullets(resume)
    stats = action_verb_stats(bullets)

    if stats["total"] == 0:
        return _cat(30, "No project/experience bullets to evaluate.", ["Add bullet points describing your projects/experience"])

    suggestions = []
    if stats["ratio"] < 0.8 and stats["weak_examples"]:
        suggestions.append("Start bullets with a strong action verb (Built, Engineered, Led, Optimized) instead of, e.g.: \"" + stats["weak_examples"][0] + "\"")

    return _cat(
        stats["ratio"] * 100,
        f"{stats['strong_count']} of {stats['total']} bullets open with a strong action verb.",
        suggestions,
    )


def _score_achievements(resume: Dict[str, Any], job_text: str) -> Dict[str, Any]:
    bullets = _combined_bullets(resume)
    stats = achievement_language_stats(bullets)

    if stats["total"] == 0:
        return _cat(30, "No project/experience bullets to evaluate.", [])

    suggestions = []
    if stats["ratio"] < 0.3:
        suggestions.append("Frame more bullets around an outcome — \"reduced load time\", \"improved accuracy\", \"increased test coverage\"")

    return _cat(
        min(100, stats["ratio"] * 200),  # having ~50% of bullets be outcome-framed is already excellent
        f"{stats['achievement_count']} of {stats['total']} bullets use outcome-oriented language (improved, reduced, increased, etc.).",
        suggestions,
    )


def _score_quantified_impact(resume: Dict[str, Any], job_text: str) -> Dict[str, Any]:
    bullets = _combined_bullets(resume)
    stats = quantified_impact_stats(bullets)

    if stats["total"] == 0:
        return _cat(30, "No project/experience bullets to evaluate.", [])

    suggestions = []
    if stats["ratio"] < 0.3:
        suggestions.append("Add concrete metrics where genuinely true — \"served 500+ users\", \"cut API response time by 40%\", \"processed 10k+ records\"")

    return _cat(
        min(100, stats["ratio"] * 250),  # even 40% of bullets being quantified is strong
        f"{stats['quantified_count']} of {stats['total']} bullets include a concrete metric (%, count, or measurable unit).",
        suggestions,
    )


def _score_grammar(resume: Dict[str, Any], job_text: str) -> Dict[str, Any]:
    result = grammar_check(resume)
    issues = result["issues"]
    suggestions = ["Proofread each section carefully — or run it through a tool like Grammarly before submitting"] if issues else []
    explanation = "No major grammar issues detected." if not issues else "; ".join(issues) + "."
    return _cat(result["score"], explanation, suggestions)


CATEGORY_SCORERS = {
    "skills_match": ("Skills Match", _score_skills_match),
    "keyword_density": ("Keyword Density", _score_keyword_density),
    "experience_quality": ("Experience Quality", _score_experience_quality),
    "project_quality": ("Project Quality", _score_project_quality),
    "education": ("Education", _score_education),
    "section_completeness": ("Section Completeness", _score_section_completeness),
    "formatting": ("Formatting", _score_formatting),
    "contact_information": ("Contact Information", _score_contact_information),
    "resume_length": ("Resume Length", _score_resume_length),
    "action_verbs": ("Action Verbs", _score_action_verbs),
    "achievements": ("Achievements", _score_achievements),
    "quantified_impact": ("Quantified Impact", _score_quantified_impact),
    "grammar": ("Grammar", _score_grammar),
}


def calculate_ats_score(resume: Dict[str, Any], job_text: str = "") -> Dict[str, Any]:
    """
    Runs all 12 category scorers, combines them into a single
    weighted 0-100 overall score, and returns everything the UI/PDF
    needs to explain *why* — not just the number.
    """
    resume = resume or {}
    categories = []
    weighted_total = 0.0

    for key, (label, scorer) in CATEGORY_SCORERS.items():
        result = scorer(resume, job_text)
        weight = CATEGORY_WEIGHTS[key]
        points_earned = round((result["score"] / 100) * weight)
        weighted_total += (result["score"] / 100) * weight

        categories.append({
            "key": key,
            "label": label,
            "score": result["score"],
            "weight": weight,
            "points_earned": points_earned,
            "points_max": weight,
            "explanation": result["explanation"],
            "suggestions": result["suggestions"],
        })

    overall_score = round(weighted_total)

    strengths = [
        f"{c['label']}: {c['explanation']}"
        for c in sorted(categories, key=lambda c: -c["score"])
        if c["score"] >= 85
    ][:5]

    weaknesses = [
        f"{c['label']}: {c['explanation']}"
        for c in sorted(categories, key=lambda c: c["score"])
        if c["score"] < 60
    ][:5]

    # Prioritized, cross-category improvement list: lowest-scoring,
    # highest-weight categories first (biggest score impact per fix),
    # one suggestion per category to avoid overwhelming the person.
    improvement_candidates = sorted(
        [c for c in categories if c["suggestions"]],
        key=lambda c: (c["score"], -c["weight"]),
    )
    top_improvements = [c["suggestions"][0] for c in improvement_candidates][:6]

    return {
        "overall_score": overall_score,
        "categories": categories,
        "strengths": strengths,
        "weaknesses": weaknesses,
        "top_improvements": top_improvements,
    }