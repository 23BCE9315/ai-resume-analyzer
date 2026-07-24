
"""
company_match.py

Deterministic "company readiness" scoring. Each company has a
curated profile of commonly-required skills, typical interview
difficulty, and a baseline prep roadmap. Readiness is computed by
comparing the candidate's actual resume skills/sections against that
company's profile — no external API calls.
"""

from typing import Dict, Any, List

from job_matcher import score_skills_match, score_project_match, score_experience_match


# ─────────────────────────────────────────────
# COMPANY PROFILES
# required_skills: skills commonly expected for SDE/entry roles.
# interview_difficulty: qualitative label.
# base_prep_weeks: baseline prep time assuming zero overlap.
# ─────────────────────────────────────────────
COMPANY_PROFILES = {
    "Google": {
        "required_skills": ["DSA", "Algorithms", "System Design", "Python", "Java", "C++", "Operating Systems"],
        "interview_difficulty": "Hard",
        "base_prep_weeks": 8,
    },
    "Amazon": {
        "required_skills": ["DSA", "System Design", "Java", "AWS", "SQL", "Docker", "REST API"],
        "interview_difficulty": "Hard",
        "base_prep_weeks": 6,
    },
    "Microsoft": {
        "required_skills": ["DSA", "C++", "C#", ".NET", "Algorithms", "System Design", "SQL"],
        "interview_difficulty": "Hard",
        "base_prep_weeks": 7,
    },
    "Adobe": {
        "required_skills": ["DSA", "Java", "C++", "JavaScript", "Algorithms", "OOP"],
        "interview_difficulty": "Hard",
        "base_prep_weeks": 6,
    },
    "Oracle": {
        "required_skills": ["SQL", "Java", "DBMS", "DSA", "OOP", "PL/SQL"],
        "interview_difficulty": "Medium",
        "base_prep_weeks": 5,
    },
    "Flipkart": {
        "required_skills": ["DSA", "Java", "System Design", "SQL", "Algorithms"],
        "interview_difficulty": "Hard",
        "base_prep_weeks": 6,
    },
    "Atlassian": {
        "required_skills": ["DSA", "Java", "React", "REST API", "Git", "Agile"],
        "interview_difficulty": "Medium",
        "base_prep_weeks": 5,
    },
    "NVIDIA": {
        "required_skills": ["C", "C++", "Operating Systems", "Computer Networks", "Algorithms", "Python"],
        "interview_difficulty": "Hard",
        "base_prep_weeks": 7,
    },
    "Uber": {
        "required_skills": ["DSA", "System Design", "Java", "SQL", "Microservices", "Docker"],
        "interview_difficulty": "Hard",
        "base_prep_weeks": 6,
    },
    "Goldman Sachs": {
        "required_skills": ["DSA", "Java", "Python", "SQL", "OOP", "Algorithms"],
        "interview_difficulty": "Hard",
        "base_prep_weeks": 6,
    },
    "JP Morgan": {
        "required_skills": ["Java", "SQL", "DSA", "OOP", "Spring Boot"],
        "interview_difficulty": "Medium",
        "base_prep_weeks": 5,
    },
    "TCS": {
        "required_skills": ["Java", "SQL", "OOP", "DBMS", "Computer Networks"],
        "interview_difficulty": "Easy",
        "base_prep_weeks": 3,
    },
    "Infosys": {
        "required_skills": ["Java", "SQL", "Python", "OOP", "Communication"],
        "interview_difficulty": "Easy",
        "base_prep_weeks": 3,
    },
    "Accenture": {
        "required_skills": ["SQL", "Java", "Python", "Communication", "OOP"],
        "interview_difficulty": "Easy",
        "base_prep_weeks": 3,
    },
    "Wipro": {
        "required_skills": ["Java", "SQL", "OOP", "DBMS"],
        "interview_difficulty": "Easy",
        "base_prep_weeks": 3,
    },
    "Zoho": {
        "required_skills": ["DSA", "Java", "SQL", "OOP", "Algorithms"],
        "interview_difficulty": "Medium",
        "base_prep_weeks": 5,
    },
    "Startups": {
        # Deliberately different emphasis from the big-company
        # profiles above: startups typically value full-stack
        # breadth and shipping ability over heavy DSA/algorithms
        # depth, since small teams need people who can own a feature
        # end-to-end rather than specialize narrowly.
        "required_skills": ["React", "Node.js", "REST API", "Git", "SQL", "MongoDB", "System Design"],
        "interview_difficulty": "Medium",
        "base_prep_weeks": 4,
    },
}


def _readiness_label(score: int) -> str:
    if score >= 80:
        return "Ready"
    if score >= 60:
        return "Almost Ready"
    if score >= 35:
        return "Needs Improvement"
    return "Not Ready"


def _hiring_chances(score: int, interview_difficulty: str) -> str:
    """
    Distinct from readiness_label: readiness describes YOUR
    preparedness, hiring chances additionally factors in how
    competitive/difficult this specific company's interview process
    is known to be — the same 70% readiness means something
    different at a company with an "Easy" bar vs a "Hard" one.
    """
    if interview_difficulty == "Hard":
        if score >= 85:
            return "Good chance — but expect a rigorous, multi-round technical process"
        if score >= 65:
            return "Moderate chance — competitive; strong DSA/system design prep will matter a lot"
        return "Low chance right now — this is a highly competitive bar to clear"
    if interview_difficulty == "Medium":
        if score >= 75:
            return "Good chance"
        if score >= 50:
            return "Moderate chance — a few solid weeks of prep would meaningfully help"
        return "Low chance right now — meaningful gaps to close first"
    # Easy
    if score >= 60:
        return "Good chance"
    if score >= 35:
        return "Moderate chance — a bit more preparation would help"
    return "Low chance right now — core fundamentals need work first"


def _estimate_prep_time(score: int, base_weeks: int) -> str:
    """
    Scales the company's baseline prep time down as the candidate's
    match score increases — a higher match means less catch-up work.
    """
    if score >= 80:
        weeks = max(1, round(base_weeks * 0.25))
    elif score >= 60:
        weeks = max(1, round(base_weeks * 0.5))
    elif score >= 35:
        weeks = round(base_weeks * 0.8)
    else:
        weeks = base_weeks

    return f"{weeks} Week{'s' if weeks != 1 else ''}"


def get_company_list() -> List[str]:
    return list(COMPANY_PROFILES.keys())


def check_company_readiness(resume: Dict[str, Any], company_name: str) -> Dict[str, Any]:
    """
    Computes readiness for a single named company. Reuses
    job_matcher.py's granular section-specific scorers — treating a
    company's required_skills list exactly like a job description's
    keyword list — instead of the crude "does this section have any
    content at all = 100%, else 0%" placeholder this used to run,
    which couldn't distinguish one thin bullet from ten strong,
    directly-relevant ones.
    """
    profile = COMPANY_PROFILES.get(company_name)
    if not profile:
        return {
            "success": False,
            "error": f"Unknown company: {company_name}",
        }

    required_skills = profile["required_skills"]

    skills_result = score_skills_match(resume, required_skills)
    project_result = score_project_match(resume, required_skills)
    experience_result = score_experience_match(resume, required_skills)

    skills = resume.get("skills") or []
    skills_lower = [str(s).lower() for s in skills] if isinstance(skills, list) else []
    bullet_text = " ".join([str(resume.get("projects") or ""), str(resume.get("experience") or "")]).lower()

    matched_skills, missing_skills = [], []
    for skill in required_skills:
        skill_lower = skill.lower()
        if skill_lower in skills_lower or any(skill_lower in s for s in skills_lower) or skill_lower in bullet_text:
            matched_skills.append(skill)
        else:
            missing_skills.append(skill)

    skills_match_pct = skills_result["score"]

    # Real, granular weighting — replaces the old crude blend of
    # binary section-presence flags.
    overall_score = round(
        skills_match_pct * 0.45
        + project_result["score"] * 0.30
        + experience_result["score"] * 0.25
    )

    # Strengths: skills genuinely demonstrated in a project/experience
    # bullet, not just present in the Skills list — a real signal of
    # depth, not just a keyword match.
    strengths = []
    demonstrated = [s for s in matched_skills if s.lower() in bullet_text]
    if demonstrated:
        strengths.append(f"Hands-on use of {', '.join(demonstrated[:5])} shown in your projects/experience")
    if project_result["score"] >= 70:
        strengths.append("Solid project depth relevant to this company's typical stack")
    if experience_result["score"] >= 60 and str(resume.get("experience") or "").strip():
        strengths.append("Relevant experience/internship content on your resume")
    if not strengths:
        strengths.append("A foundation to build on — no standout matches yet, but the gaps below are addressable")

    # Weaknesses: qualitative gaps beyond just "missing skill X" —
    # distinct from missing_skills, which is a flat skill list.
    weaknesses = []
    if not str(resume.get("experience") or "").strip():
        weaknesses.append("No formal work experience/internship section yet")
    if project_result["score"] < 50:
        weaknesses.append("Project section doesn't strongly reflect this company's typical tech stack")
    if len(missing_skills) > len(matched_skills):
        weaknesses.append(f"More than half of the commonly-expected skills aren't yet demonstrated: {', '.join(missing_skills[:4])}")
    if not weaknesses:
        weaknesses.append("No major gaps — focus on interview practice and staying sharp")

    top_improvements = []
    if missing_skills:
        top_improvements.append(f"Learn/strengthen: {', '.join(missing_skills[:4])}")
    if project_result["score"] < 50:
        top_improvements.append("Add a project that more directly reflects this company's typical tech stack")
    if not str(resume.get("experience") or "").strip():
        top_improvements.append("Gain any relevant internship/hackathon experience")
    if not top_improvements:
        top_improvements.append("Keep practicing DSA and mock interviews to stay sharp")

    return {
        "success": True,
        "company": company_name,
        "match_percentage": overall_score,
        "skills_match_percentage": skills_match_pct,
        "required_skills": required_skills,
        "matched_skills": matched_skills,
        "missing_skills": missing_skills,
        "interview_difficulty": profile["interview_difficulty"],
        "readiness_label": _readiness_label(overall_score),
        "preparation_time": _estimate_prep_time(overall_score, profile["base_prep_weeks"]),
        "top_improvements": top_improvements,

        # New, additive fields.
        "strengths": strengths,
        "weaknesses": weaknesses,
        "hiring_chances": _hiring_chances(overall_score, profile["interview_difficulty"]),
        "category_breakdown": [
            {"label": "Skills Match", "score": skills_result["score"], "explanation": skills_result["explanation"]},
            {"label": "Project Relevance", "score": project_result["score"], "explanation": project_result["explanation"]},
            {"label": "Experience Relevance", "score": experience_result["score"], "explanation": experience_result["explanation"]},
        ],
    }


def check_all_companies(resume: Dict[str, Any]) -> List[Dict[str, Any]]:
    """
    Returns a readiness summary for every known company, sorted by
    match percentage descending — used for the initial card-grid view
    before the user drills into any one company.
    """
    results = [check_company_readiness(resume, name) for name in COMPANY_PROFILES]
    results.sort(key=lambda r: r.get("match_percentage", 0), reverse=True)
    return results