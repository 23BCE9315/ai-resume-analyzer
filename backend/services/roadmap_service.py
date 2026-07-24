"""
roadmap_service.py

Deterministic personalized learning roadmap. Builds a week-by-week
plan driven by four real signals: the resume itself, its ATS score
breakdown, genuinely missing skills (from a job description and/or
a named target company), and — for each skill — a suggested practice
project and an estimated hour commitment, not just a week count.
No external API calls.
"""

from typing import Dict, Any, List, Optional


# ─────────────────────────────────────────────
# SKILL METADATA
# Used to populate difficulty, estimated time/hours, learning
# resources, and a suggested practice project for each roadmap item.
# Skills not in this table fall back to generic defaults.
# ─────────────────────────────────────────────
SKILL_METADATA = {
    "dsa": {"difficulty": "Hard", "weeks": 3, "hours_per_week": 10, "priority": "High",
            "resources": ["Striver's SDE Sheet", "LeetCode (Top 150)", "GeeksforGeeks DSA course"],
            "practice_project": "Solve 10 array/string problems and 5 tree/graph problems on LeetCode, then write up your approach for each"},
    "algorithms": {"difficulty": "Hard", "weeks": 2, "hours_per_week": 8, "priority": "High",
                   "resources": ["LeetCode", "CLRS (selected chapters)", "NeetCode.io"],
                   "practice_project": "Implement sorting, searching, and a basic graph traversal (BFS/DFS) from scratch without library helpers"},
    "system design": {"difficulty": "Hard", "weeks": 2, "hours_per_week": 6, "priority": "Medium",
                       "resources": ["Grokking the System Design Interview", "ByteByteGo YouTube"],
                       "practice_project": "Design and diagram a URL shortener or rate limiter, including data model and API contract"},
    "react": {"difficulty": "Medium", "weeks": 1, "hours_per_week": 10, "priority": "High",
              "resources": ["React official docs", "freeCodeCamp React course"],
              "practice_project": "Build a small CRUD app (e.g. a task tracker) using hooks and at least one API call"},
    "sql": {"difficulty": "Easy", "weeks": 1, "hours_per_week": 8, "priority": "High",
            "resources": ["SQLZoo", "LeetCode SQL 50", "Mode Analytics SQL tutorial"],
            "practice_project": "Design a small relational schema (e.g. a library system) and write 10 queries including joins and aggregations"},
    "docker": {"difficulty": "Medium", "weeks": 1, "hours_per_week": 6, "priority": "Medium",
               "resources": ["Docker official Get Started guide", "freeCodeCamp Docker course"],
               "practice_project": "Containerize one of your existing projects with a Dockerfile and docker-compose"},
    "aws": {"difficulty": "Medium", "weeks": 2, "hours_per_week": 6, "priority": "Medium",
            "resources": ["AWS Cloud Practitioner Essentials", "AWS free tier hands-on labs"],
            "practice_project": "Deploy one of your existing projects to AWS (EC2 or Elastic Beanstalk) using the free tier"},
    "git": {"difficulty": "Easy", "weeks": 1, "hours_per_week": 4, "priority": "High",
            "resources": ["Git official docs", "Learn Git Branching (interactive)"],
            "practice_project": "Practice a feature-branch workflow: branch, commit, open a PR, and resolve a deliberate merge conflict"},
    "rest api": {"difficulty": "Easy", "weeks": 1, "hours_per_week": 6, "priority": "High",
                 "resources": ["MDN HTTP/REST guide", "Postman learning center"],
                 "practice_project": "Design and build a small REST API with proper status codes, and test it in Postman"},
    "machine learning": {"difficulty": "Hard", "weeks": 3, "hours_per_week": 8, "priority": "Medium",
                          "resources": ["Andrew Ng's ML course (Coursera)", "Kaggle Learn"],
                          "practice_project": "Train and evaluate a classifier on a Kaggle beginner dataset, and document your metrics"},
    "mongodb": {"difficulty": "Easy", "weeks": 1, "hours_per_week": 6, "priority": "Medium",
                "resources": ["MongoDB University M001", "MongoDB official docs"],
                "practice_project": "Model a small app's data in MongoDB and add an index to speed up a real query"},
    "oop": {"difficulty": "Easy", "weeks": 1, "hours_per_week": 6, "priority": "High",
            "resources": ["GeeksforGeeks OOP concepts", "Refactoring.Guru design patterns"],
            "practice_project": "Refactor a past script into classes demonstrating encapsulation, inheritance, and polymorphism"},
    "operating systems": {"difficulty": "Medium", "weeks": 2, "hours_per_week": 6, "priority": "Medium",
                           "resources": ["Operating System Concepts (Galvin)", "GateSmashers YouTube"],
                           "practice_project": "Write a short program demonstrating a producer-consumer problem using threads/locks"},
    "computer networks": {"difficulty": "Medium", "weeks": 2, "hours_per_week": 6, "priority": "Medium",
                           "resources": ["Computer Networking: A Top-Down Approach", "GateSmashers YouTube"],
                           "practice_project": "Use Wireshark to capture and explain a simple HTTP request/response cycle"},
    "dbms": {"difficulty": "Medium", "weeks": 1, "hours_per_week": 6, "priority": "Medium",
             "resources": ["GeeksforGeeks DBMS notes", "Khan Academy databases"],
             "practice_project": "Normalize a deliberately denormalized schema to 3NF and explain each step"},
    "behavioral interview": {"difficulty": "Easy", "weeks": 1, "hours_per_week": 3, "priority": "Medium",
                              "resources": ["STAR method guide", "Pramp mock interviews"],
                              "practice_project": "Write out and rehearse STAR-structured answers for your 3 most likely behavioral questions"},
}

DEFAULT_METADATA = {"difficulty": "Medium", "weeks": 1, "hours_per_week": 6, "priority": "Medium",
                     "resources": ["Official documentation", "freeCodeCamp", "YouTube crash course"],
                     "practice_project": "Build a small project that specifically exercises this skill end-to-end"}

# Behavioral prep is always worth including near the end of a roadmap
# regardless of technical gaps, since it's part of every placement process.
ALWAYS_INCLUDE_TAIL = ["behavioral interview"]

# ATS categories that reflect a resume-writing gap rather than a
# missing technical skill — surfaced as non-technical "roadmap"
# action items so the roadmap is genuinely informed by the ATS score,
# not just missing keywords.
ATS_WRITING_CATEGORIES = {"action_verbs", "achievements", "quantified_impact", "grammar"}


def _get_metadata(skill: str) -> Dict[str, Any]:
    return SKILL_METADATA.get(skill.lower(), DEFAULT_METADATA)


def _priority_rank(priority: str) -> int:
    return {"High": 0, "Medium": 1, "Low": 2}.get(priority, 1)


def build_roadmap(resume: Dict[str, Any], job_text: str = "", target_company: Optional[str] = None) -> Dict[str, Any]:
    """
    Builds a prioritized, week-numbered learning roadmap driven by:

    - Resume: the candidate's actual current skills.
    - Missing Skills: genuinely absent skills, sourced from whichever
      of the following is most specific and available — a named
      target_company's typical requirements (most specific), then a
      supplied job_text (via job_matcher, so it stays consistent with
      the rest of the app), then a generic placement baseline.
    - Target Company: when supplied, missing skills are sourced from
      that company's real profile (services/company_match.py) rather
      than a generic list.
    - ATS: low-scoring writing-quality categories (weak action verbs,
      no quantified impact, etc.) are surfaced as non-technical
      roadmap action items — a real resume-quality gap the old
      version never reflected at all.

    Each week now also includes a suggested practice project and an
    estimated hour range (hours_per_week × weeks), not just a week
    count with no sense of the actual time commitment.
    """
    skills_to_learn = []
    source_description = "common placement requirements"

    if target_company and target_company.strip():
        from services.company_match import check_company_readiness
        result = check_company_readiness(resume, target_company.strip())
        if result.get("success"):
            skills_to_learn = result.get("missing_skills", [])
            source_description = f"what {target_company.strip()} typically looks for"
    elif job_text and job_text.strip():
        from job_matcher import match_resume_to_job
        match = match_resume_to_job(resume, job_text)
        skills_to_learn = match.get("missing_keywords", [])
        source_description = "the job description"
    else:
        existing_skills = {s.lower() for s in (resume.get("skills") or [])}
        baseline = ["DSA", "OOP", "SQL", "Git", "System Design", "REST API"]
        skills_to_learn = [s for s in baseline if s.lower() not in existing_skills]

    # Always ensure behavioral interview prep appears near the end.
    skills_lower = {s.lower() for s in skills_to_learn}
    for tail_skill in ALWAYS_INCLUDE_TAIL:
        if tail_skill not in skills_lower:
            skills_to_learn.append(tail_skill.title())

    # ATS-informed resume-quality action items — a real dependency on
    # the ATS engine, not just missing technical skills.
    resume_quality_items = []
    try:
        from services.ats_engine import calculate_ats_score
        ats_result = calculate_ats_score(resume, job_text or "")
        for cat in ats_result["categories"]:
            if cat["key"] in ATS_WRITING_CATEGORIES and cat["score"] < 60 and cat["suggestions"]:
                resume_quality_items.append({
                    "label": cat["label"],
                    "suggestion": cat["suggestions"][0],
                })
    except Exception:
        pass

    if not skills_to_learn and not resume_quality_items:
        return {
            "weeks": [],
            "total_weeks": 0,
            "resume_quality_items": [],
            "message": "This resume already covers the core skills and writing quality well — no major gaps detected.",
        }

    if not skills_to_learn:
        return {
            "weeks": [],
            "total_weeks": 0,
            "resume_quality_items": resume_quality_items,
            "message": "No missing technical skills detected — but your ATS score flags some resume-writing gaps worth fixing first (see below).",
        }

    # Sort by priority (High first) so the most placement-critical
    # gaps are tackled earliest in the roadmap.
    enriched = [(skill, _get_metadata(skill)) for skill in skills_to_learn]
    enriched.sort(key=lambda item: _priority_rank(item[1]["priority"]))

    weeks = []
    current_week = 1

    for skill, meta in enriched:
        total_hours = meta["weeks"] * meta["hours_per_week"]
        weeks.append({
            "week": current_week,
            "week_label": f"Week {current_week}" if meta["weeks"] == 1 else f"Week {current_week}-{current_week + meta['weeks'] - 1}",
            "skill": skill,
            "difficulty": meta["difficulty"],
            "estimated_time": f"{meta['weeks']} week{'s' if meta['weeks'] != 1 else ''}",
            "estimated_hours": f"~{total_hours} hours",
            "priority": meta["priority"],
            "resources": meta["resources"],
            "practice_project": meta["practice_project"],
        })
        current_week += meta["weeks"]

    return {
        "weeks": weeks,
        "total_weeks": current_week - 1,
        "resume_quality_items": resume_quality_items,
        "message": f"Personalized {current_week - 1}-week roadmap based on {source_description}.",
    }