"""
quality_service.py

Deterministic resume quality scoring across 10 categories (grammar,
formatting, projects, experience, achievements, leadership, skills,
education, ATS-friendliness, professionalism). Each category gets a
0-100 score, qualitative feedback, and improvement suggestions, plus
an overall letter grade. No external API calls — uses simple,
explainable heuristics rather than NLP black boxes.
"""

import re
from typing import Dict, Any, List


from services.text_analysis import split_bullets, grammar_check


def _clean_items(value) -> List[str]:
    # Thin wrapper kept for backward compatibility with the rest of
    # this file's call sites. The real implementation now lives in
    # text_analysis.split_bullets, shared with ats_engine.py — this
    # used to be a separate, slightly different implementation that
    # didn't recognize "–" (en dash) as a bullet marker, which
    # silently merged whole project blocks into one "item" for any
    # resume using that convention for detail bullets (a common one).
    return split_bullets(value)


def _score_grammar(resume: Dict[str, Any]) -> Dict[str, Any]:
    """
    Thin wrapper around the shared text_analysis.grammar_check —
    kept here for backward compatibility with this file's existing
    call site (SCORERS["grammar"]). Same heuristic is now also used
    by ats_engine.py's Grammar category, so both features agree.
    """
    result = grammar_check(resume)
    issues = result["issues"]
    feedback = "No major grammar issues detected." if not issues else "; ".join(issues)
    suggestions = ["Proofread with a tool like Grammarly before submitting"] if issues else ["Keep proofreading every version before sending"]

    return {"score": result["score"], "feedback": feedback, "suggestions": suggestions}


def _score_formatting(resume: Dict[str, Any]) -> Dict[str, Any]:
    issues = []
    score = 100

    if not resume.get("name"):
        issues.append("No clearly detected name")
        score -= 20
    if not resume.get("email"):
        issues.append("No email detected")
        score -= 15
    if not resume.get("phone"):
        issues.append("No phone number detected")
        score -= 15

    for field in ("education", "projects", "experience"):
        value = resume.get(field)
        if isinstance(value, str) and value and len(value) > 600:
            issues.append(f"{field.title()} section is unusually long/dense — consider trimming")
            score -= 5

    score = max(0, min(100, score))
    feedback = "Formatting looks clean and ATS-friendly." if not issues else "; ".join(issues)
    suggestions = ["Use a single-column layout for best ATS compatibility"] if issues else ["Maintain consistent formatting across sections"]

    return {"score": score, "feedback": feedback, "suggestions": suggestions}


def _score_projects(resume: Dict[str, Any]) -> Dict[str, Any]:
    projects = _clean_items(resume.get("projects"))
    score = 0
    issues = []

    if not projects:
        score = 20
        issues.append("No projects detected")
    else:
        score = min(100, 40 + len(projects) * 20)
        avg_len = sum(len(p) for p in projects) / len(projects)
        if avg_len < 40:
            issues.append("Project descriptions are quite brief — add more detail on your contribution and outcome")
            score -= 10

    score = max(0, min(100, score))
    feedback = f"{len(projects)} project(s) found." if projects else "No projects found."
    suggestions = ["Add 2-3 solid projects with measurable outcomes"] if len(projects) < 2 else (issues or ["Keep project descriptions outcome-focused"])

    return {"score": score, "feedback": feedback, "suggestions": suggestions}


def _score_experience(resume: Dict[str, Any]) -> Dict[str, Any]:
    experience = _clean_items(resume.get("experience"))
    score = 90 if experience else 30
    feedback = f"{len(experience)} experience entr{'y' if len(experience) == 1 else 'ies'} found." if experience else "No work/internship experience detected."
    suggestions = ["Keep gaining any internship, freelance, or hackathon experience"] if experience else ["Add internships, hackathons, or freelance work — even short-term counts"]

    return {"score": score, "feedback": feedback, "suggestions": suggestions}


def _score_achievements(resume: Dict[str, Any]) -> Dict[str, Any]:
    text = " ".join([
        str(resume.get("projects") or ""),
        str(resume.get("experience") or ""),
    ])

    has_numbers = bool(re.search(r"\b\d{1,3}(\.\d+)?%|\b\d{2,}\b", text))
    score = 75 if has_numbers else 35

    feedback = "Some quantified achievements detected." if has_numbers else "No quantified achievements (numbers, percentages) detected."
    suggestions = ["Keep quantifying outcomes wherever possible"] if has_numbers else ["Add metrics like \"reduced load time by 30%\" or \"served 500+ users\""]

    return {"score": score, "feedback": feedback, "suggestions": suggestions}


def _score_leadership(resume: Dict[str, Any]) -> Dict[str, Any]:
    text = " ".join([
        str(resume.get("experience") or ""),
        str(resume.get("projects") or ""),
        str(resume.get("raw_text") or ""),
    ]).lower()

    leadership_terms = ["led", "lead", "mentored", "organized", "coordinated", "managed", "head", "president", "captain"]
    found = [t for t in leadership_terms if re.search(r"\b" + t + r"\b", text)]

    score = min(100, 40 + len(found) * 20) if found else 30
    feedback = f"Leadership signals found: {', '.join(found)}." if found else "No explicit leadership signals detected."
    suggestions = ["Highlight leadership in club/team activities, even informally"] if not found else ["Quantify the scope of what you led (team size, outcome)"]

    return {"score": score, "feedback": feedback, "suggestions": suggestions}


def _score_skills(resume: Dict[str, Any]) -> Dict[str, Any]:
    skills = resume.get("skills") or []
    count = len(skills) if isinstance(skills, list) else 0

    score = min(100, count * 10)
    feedback = f"{count} skill(s) listed."
    suggestions = ["Aim for 8-12 relevant technical skills"] if count < 8 else ["Keep skills updated as you learn new tools"]

    return {"score": score, "feedback": feedback, "suggestions": suggestions}


def _score_education(resume: Dict[str, Any]) -> Dict[str, Any]:
    education = _clean_items(resume.get("education"))
    score = 90 if education else 20
    feedback = f"{len(education)} education entr{'y' if len(education) == 1 else 'ies'} found." if education else "No education details detected."
    suggestions = ["Education section looks complete"] if education else ["Add your degree, institution, and graduation year"]

    return {"score": score, "feedback": feedback, "suggestions": suggestions}


def _score_ats_friendliness(resume: Dict[str, Any]) -> Dict[str, Any]:
    score = 0
    if resume.get("name"):
        score += 15
    if resume.get("email"):
        score += 15
    if resume.get("phone"):
        score += 10
    skills = resume.get("skills") or []
    if isinstance(skills, list) and len(skills) >= 5:
        score += 20
    if _clean_items(resume.get("education")):
        score += 15
    if _clean_items(resume.get("projects")):
        score += 15
    if _clean_items(resume.get("experience")):
        score += 10

    feedback = "Resume structure is reasonably ATS-friendly." if score >= 70 else "Several core sections are missing or thin, which can hurt ATS parsing."
    suggestions = ["Keep using standard section headings (Education, Skills, Projects, Experience)"] if score >= 70 else ["Add missing core sections and avoid tables/columns that confuse ATS parsers"]

    return {"score": min(100, score), "feedback": feedback, "suggestions": suggestions}


def _score_professionalism(resume: Dict[str, Any]) -> Dict[str, Any]:
    text = str(resume.get("raw_text") or "").lower()
    casual_terms = ["lol", "gonna", "wanna", "stuff", "things", "etc"]
    found = [t for t in casual_terms if re.search(r"\b" + t + r"\b", text)]

    score = 90 if not found else max(40, 90 - len(found) * 15)
    feedback = "Tone reads as professional." if not found else f"Casual language detected: {', '.join(found)}."
    suggestions = ["Maintain a formal, concise tone throughout"] if not found else ["Replace casual phrasing with precise, professional language"]

    return {"score": score, "feedback": feedback, "suggestions": suggestions}


CATEGORY_SCORERS = {
    "grammar": _score_grammar,
    "formatting": _score_formatting,
    "projects": _score_projects,
    "experience": _score_experience,
    "achievements": _score_achievements,
    "leadership": _score_leadership,
    "skills": _score_skills,
    "education": _score_education,
    "ats_friendliness": _score_ats_friendliness,
    "professionalism": _score_professionalism,
}


def _letter_grade(score: float) -> str:
    if score >= 95:
        return "A+"
    if score >= 90:
        return "A"
    if score >= 85:
        return "A-"
    if score >= 80:
        return "B+"
    if score >= 75:
        return "B"
    if score >= 70:
        return "B-"
    if score >= 60:
        return "C+"
    if score >= 50:
        return "C"
    return "D"


def analyze_resume_quality(resume: Dict[str, Any]) -> Dict[str, Any]:
    """
    Runs all 10 category scorers and returns per-category results
    plus an overall average score and letter grade.
    """
    categories = {}
    total = 0

    for name, scorer in CATEGORY_SCORERS.items():
        result = scorer(resume)
        categories[name] = result
        total += result["score"]

    overall_score = round(total / len(CATEGORY_SCORERS))

    return {
        "categories": categories,
        "overall_score": overall_score,
        "overall_grade": _letter_grade(overall_score),
    }