"""
chatbot.py

Retrieval-based "chatbot": no LLM, no external API. Matches the
user's free-form question against a set of known intents (via
keyword/pattern matching) and generates an answer purely from the
parsed resume's own fields plus the JD's keyword set when provided.
Never fabricates anything not already present in the resume.
"""

import re
from typing import Dict, Any, List


def _clean_section_list(section_value) -> List[str]:
    """
    Normalizes a resume section field (string or list, possibly
    bullet-marked) into a clean list of non-empty item strings.
    """
    if isinstance(section_value, list):
        return [str(v).strip() for v in section_value if str(v).strip()]

    if isinstance(section_value, str):
        if not section_value.strip():
            return []
        parts = re.split(r"(?:^|\n)\s*[•\-\*]\s*", section_value.strip())
        cleaned = [re.sub(r"\s+", " ", p).strip() for p in parts if p.strip()]
        return cleaned if cleaned else [section_value.strip()]

    return []


def _skills_list(resume: Dict[str, Any]) -> List[str]:
    skills = resume.get("skills") or []
    if isinstance(skills, list):
        return [str(s) for s in skills]
    if isinstance(skills, str):
        return [s.strip() for s in re.split(r"[,/]", skills) if s.strip()]
    return []


# ─────────────────────────────────────────────
# INTENTS
# Each intent is (matcher_function, handler_function).
# Matchers check the lowercased question for trigger phrases.
# ─────────────────────────────────────────────

def _matches_any(question: str, phrases: List[str]) -> bool:
    """
    True if the question contains any phrase as an exact substring,
    OR contains all the words of any phrase regardless of order
    (so "what skills am i missing" matches a "missing skill"
    trigger even though the words appear in a different order).
    """
    for phrase in phrases:
        if phrase in question:
            return True
        words = phrase.split()
        if len(words) > 1 and all(w in question for w in words):
            return True
    return False


def _handle_summary(resume, job_text):
    name = resume.get("name") or "This candidate"
    skills = _skills_list(resume)
    education = _clean_section_list(resume.get("education"))
    experience = _clean_section_list(resume.get("experience"))

    parts = [f"{name} is a candidate"]
    if education:
        parts.append(f"with a background in {education[0][:80]}")
    if skills:
        parts.append(f"skilled in {', '.join(skills[:6])}")
    if experience:
        parts.append(f"and experience including {experience[0][:80]}")

    return ", ".join(parts) + "."


def _handle_strengths(resume, job_text):
    skills = _skills_list(resume)
    projects = _clean_section_list(resume.get("projects"))
    experience = _clean_section_list(resume.get("experience"))
    certifications = _clean_section_list(resume.get("certifications"))

    strengths = []
    if len(skills) >= 5:
        strengths.append(f"a solid technical skill set ({', '.join(skills[:8])})")
    elif skills:
        strengths.append(f"hands-on skills in {', '.join(skills)}")

    if experience:
        strengths.append("practical, hands-on experience from projects/internships")
    if projects:
        strengths.append(f"{len(projects)} project(s) demonstrating applied ability")
    if certifications:
        strengths.append("relevant certifications backing up the skill set")

    if not strengths:
        return "Based on the resume, there isn't enough detail to confidently highlight specific strengths yet — consider adding more skills, projects, or experience."

    return "Key strengths from this resume: " + "; ".join(strengths) + "."


def _handle_improve(resume, job_text):
    suggestions = []

    if not resume.get("name"):
        suggestions.append("add a clearly visible name")
    if not resume.get("email"):
        suggestions.append("add a contact email")
    if not resume.get("phone"):
        suggestions.append("add a phone number")

    skills = _skills_list(resume)
    if len(skills) < 6:
        suggestions.append("list more relevant technical skills (aim for 6-10)")

    if not _clean_section_list(resume.get("projects")):
        suggestions.append("add at least 1-2 solid projects with outcomes")
    if not _clean_section_list(resume.get("experience")):
        suggestions.append("add any internship, hackathon, or freelance experience")
    if not _clean_section_list(resume.get("certifications")):
        suggestions.append("add relevant certifications if you have any")

    if job_text and job_text.strip():
        from job_matcher import extract_jd_keywords, match_resume_to_job
        match = match_resume_to_job(resume, job_text)
        missing = match.get("missing_keywords", [])[:5]
        if missing:
            suggestions.append(f"work in these JD-relevant keywords if genuinely applicable: {', '.join(missing)}")

    if not suggestions:
        return "This resume already covers the core sections well. Focus on quantifying achievements with numbers and tailoring it per job description."

    return "To improve this resume: " + "; ".join(suggestions) + "."


def _handle_projects(resume, job_text):
    projects = _clean_section_list(resume.get("projects"))
    if not projects:
        return "No specific projects were found in this resume."

    lines = [f"{i+1}. {p}" for i, p in enumerate(projects)]
    return "Projects found in this resume:\n" + "\n".join(lines)


def _handle_skills(resume, job_text):
    skills = _skills_list(resume)
    if not skills:
        return "No specific skills were detected in this resume."
    return f"Skills listed in this resume: {', '.join(skills)}."


def _handle_missing_skills(resume, job_text):
    if job_text and job_text.strip():
        from job_matcher import match_resume_to_job
        match = match_resume_to_job(resume, job_text)
        missing = match.get("missing_keywords", [])

        if not missing:
            return "Great news — this resume covers all the key keywords found in the job description."

        return f"Missing keywords relevant to this job description: {', '.join(missing)}."

    # No JD supplied — describe what's missing from the resume
    # itself (grounded in the real ATS engine), rather than only
    # ever asking the person to paste a job description first.
    from services.ats_engine import calculate_ats_score
    result = calculate_ats_score(resume)
    gaps = [c for c in result["categories"] if c["score"] < 60 and c["suggestions"]]

    if not gaps:
        return "Nothing major is missing — this resume covers its core sections well. Paste a job description if you want a role-specific gap check."

    gap_text = "; ".join(f"{c['label']}: {c['suggestions'][0]}" for c in gaps[:3])
    return f"Without a specific job description, here's what's missing from the resume itself: {gap_text}"


def _handle_elevator_pitch(resume, job_text):
    name = resume.get("name") or "I"
    skills = _skills_list(resume)
    education = _clean_section_list(resume.get("education"))

    pitch_parts = [f"Hi, I'm {name}" if name != "I" else "Hi"]
    if education:
        pitch_parts.append(f"a student with a background in {education[0][:60]}")
    if skills:
        pitch_parts.append(f"with hands-on skills in {', '.join(skills[:4])}")
    pitch_parts.append("looking to apply my skills to solve real-world problems and grow as an engineer")

    return ", ".join(pitch_parts) + "."


def _handle_linkedin_about(resume, job_text):
    skills = _skills_list(resume)
    education = _clean_section_list(resume.get("education"))

    parts = []
    if education:
        parts.append(f"Background: {education[0][:80]}.")
    if skills:
        parts.append(f"Core skills: {', '.join(skills[:8])}.")
    parts.append("Always learning, always building — open to opportunities where I can contribute and grow.")

    return " ".join(parts)


def _handle_companies_fit(resume, job_text):
    """
    Was a hardcoded keyword-bucket heuristic ("has Python -> suggest
    AI/ML companies") disconnected from the app's actual Company
    Readiness engine. Now calls the real, resume-grounded analysis
    (services/company_match.py) so the chatbot's answer matches what
    the Company Readiness page would actually show for this resume.
    """
    from services.company_match import check_all_companies

    results = check_all_companies(resume)
    if not results:
        return "I couldn't compute company fit — make sure your resume has skills and projects listed."

    top = results[:3]
    parts = [f"{r['company']} ({r['match_percentage']}% match, {r['readiness_label']})" for r in top]
    return (
        "Based on your actual skills and projects (not a guess), your strongest fits right now are: "
        + "; ".join(parts)
        + ". Ask me something like \"What should I improve for " + top[0]["company"] + "?\" for specifics."
    )


COMPANY_QUESTION_SIGNALS = ["improve", "ready", "prepare", "chances", "fit", "hired", "hire"]


def _detect_company_in_question(question: str):
    from services.company_match import get_company_list

    q_lower = question.lower()
    for company in get_company_list():
        if company.lower() in q_lower:
            return company
    return None


def _handle_company_specific(resume, job_text, company_name):
    """
    Handles questions like "What should I improve for Google?" —
    grounded in the same per-company analysis the Company Readiness
    page uses (services/company_match.py), not a generic answer.
    """
    from services.company_match import check_company_readiness

    result = check_company_readiness(resume, company_name)
    if not result.get("success"):
        return f"I don't have a readiness profile for {company_name} yet."

    parts = [
        f"For {company_name}: {result['readiness_label']} — {result['match_percentage']}% match. {result['hiring_chances']}."
    ]
    if result["matched_skills"]:
        parts.append(f"You already show: {', '.join(result['matched_skills'][:5])}.")
    if result["missing_skills"]:
        parts.append(f"Focus on: {', '.join(result['missing_skills'][:5])}.")
    if result["top_improvements"]:
        parts.append(result["top_improvements"][0])

    return " ".join(parts)


def _handle_ats_score(resume, job_text):
    """Explains the actual ATS score breakdown (services/ats_engine.py), not a vague generic answer."""
    from services.ats_engine import calculate_ats_score

    result = calculate_ats_score(resume, job_text or "")
    weakest = sorted(result["categories"], key=lambda c: c["score"])[:2]

    parts = [f"Your ATS score is {result['overall_score']}/100."]
    if weakest:
        parts.append(
            "Your biggest opportunities: "
            + "; ".join(f"{c['label']} ({c['score']}/100) — {c['explanation']}" for c in weakest)
        )
    return " ".join(parts)


def _handle_learning(resume, job_text):
    """Grounds "what should I learn" in the actual Learning Roadmap engine (services/roadmap_service.py)."""
    from services.roadmap_service import build_roadmap

    roadmap = build_roadmap(resume, job_text or "")
    if not roadmap.get("weeks"):
        return roadmap.get("message") or "Your core skills already look solid — no urgent learning gaps detected right now."

    top_weeks = roadmap["weeks"][:3]
    parts = [roadmap.get("message", "Here's what I'd prioritize learning, based on your resume:")]
    for w in top_weeks:
        parts.append(f"{w['week_label']}: {w['skill']} ({w.get('priority', 'Medium')} priority)")
    return " ".join(parts)


INTENTS = [
    (["summarize", "summary of my resume", "summarise"], _handle_summary),
    (["strongest skill", "strength", "what am i good at"], _handle_strengths),
    (["improve", "how can i improve", "what should i improve", "weakness"], _handle_improve),
    (["project", "what projects"], _handle_projects),
    (["missing skill", "missing keyword", "what's missing", "what is missing", "what am i missing", "skills am i missing", "what skills am i missing"], _handle_missing_skills),
    (["which technolog", "what technolog", "what skills do i know", "skills do i have"], _handle_skills),
    (["elevator pitch", "introduce myself", "self introduction", "interview introduction"], _handle_elevator_pitch),
    (["linkedin about", "linkedin summary", "professional bio", "bio"], _handle_linkedin_about),
    (["what companies", "which companies", "company fit", "companies fit"], _handle_companies_fit),
    (["ats score", "explain my ats", "why is my ats", "ats breakdown"], _handle_ats_score),
    (["what should i learn", "what to learn", "learning roadmap", "what do i need to learn"], _handle_learning),
]


def answer(resume: Dict[str, Any], job_text: str, question: str) -> str:
    """
    Main entry point: matches the question against known intents and
    returns a generated answer using only resume/job_text content.
    Falls back to a clarifying response if no intent matches.
    """
    if not question or not question.strip():
        return "Ask me something about this resume — for example, \"What are my strengths?\" or \"Summarize my resume.\""

    q_lower = question.lower().strip()

    # Checked before the generic intent list: a question naming a
    # specific company (e.g. "What should I improve for Google?")
    # should route to the real per-company analysis even though it
    # also contains generic words like "improve" that would otherwise
    # match _handle_improve first.
    mentioned_company = _detect_company_in_question(q_lower)
    if mentioned_company and any(sig in q_lower for sig in COMPANY_QUESTION_SIGNALS):
        return _handle_company_specific(resume, job_text, mentioned_company)

    for phrases, handler in INTENTS:
        if _matches_any(q_lower, phrases):
            return handler(resume, job_text)

    skills_hint = ", ".join(_skills_list(resume)[:5]) or "the skills listed on the resume"
    return (
        f"I can answer questions about this resume — try asking about strengths, "
        f"weaknesses, projects, missing skills, your ATS score, what to learn next, "
        f"or company fit. (For reference, this resume highlights: {skills_hint}.)"
    )