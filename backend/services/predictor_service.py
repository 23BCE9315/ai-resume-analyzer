"""
predictor_service.py

Deterministic placement-probability prediction. Blends the real ATS
score (services/ats_engine.py — the same one every other page uses),
resume quality score, job-match score (if a JD is supplied), and
project/skill counts into a single probability, plus recommended
companies (filtered from company_match.py's profiles by score
tier), an expected-salary band (heuristic, India-market-oriented
since this project targets campus placements), role suggestions,
and improvement tips. No external API calls.
"""

from typing import Dict, Any, List

from services.text_analysis import split_bullets


def _project_count(resume: Dict[str, Any]) -> int:
    # Uses the shared, canonical bullet-splitter (text_analysis.py)
    # instead of a 6th separate copy of the same regex — this used
    # to be its own ad-hoc split that (like the other five copies
    # found and fixed earlier this session) didn't recognize en-dash
    # bullet markers.
    return len(split_bullets(resume.get("projects")))


def _skill_count(resume: Dict[str, Any]) -> int:
    skills = resume.get("skills") or []
    return len(skills) if isinstance(skills, list) else 0


def _role_suggestions(resume: Dict[str, Any]) -> List[str]:
    skills = {s.lower() for s in (resume.get("skills") or [])}
    roles = []

    if skills & {"python", "machine learning", "tensorflow", "pytorch", "scikit-learn"}:
        roles.append("Machine Learning / Data Science Intern")
    if skills & {"react", "javascript", "html", "css", "node.js"}:
        roles.append("Frontend / Full-Stack Developer")
    if skills & {"java", "c++", "sql", "dbms"}:
        roles.append("Software Development Engineer (SDE)")
    if skills & {"flutter", "android", "react native"}:
        roles.append("Mobile App Developer")

    if not roles:
        roles.append("Software Engineer Trainee")

    return roles


def _expected_salary_band(overall_score: int, role_hint: str = "") -> str:
    """
    Rough India-market campus-placement salary band heuristic, in
    LPA (lakhs per annum), purely indicative — not a guarantee.
    """
    if overall_score >= 80:
        return "₹8–18 LPA (product companies, strong profile)"
    if overall_score >= 60:
        return "₹5–9 LPA (mid-tier product/service companies)"
    if overall_score >= 35:
        return "₹3.5–6 LPA (service-based IT companies)"
    return "₹3–4 LPA (entry-level service companies, with room to grow)"


def predict_placement(
    resume: Dict[str, Any], job_text: str = ""
) -> Dict[str, Any]:
    """
    Top-level entry point: computes a blended placement probability
    and returns recommended companies, expected salary band, role
    suggestions, and improvement tips.
    """
    from services.quality_service import analyze_resume_quality
    from services.company_match import check_all_companies
    from services.ats_engine import calculate_ats_score

    ats_score = calculate_ats_score(resume, job_text or "").get("overall_score", 0)
    quality_result = analyze_resume_quality(resume)
    quality_score = quality_result["overall_score"]

    job_match_score = None
    if job_text and job_text.strip():
        from job_matcher import match_resume_to_job
        job_match_score = match_resume_to_job(resume, job_text)["score"]

    project_count = _project_count(resume)
    skill_count = _skill_count(resume)

    project_signal = min(100, project_count * 35)
    skill_signal = min(100, skill_count * 10)

    # Weighted blend. If a job match score exists, it factors in;
    # otherwise weight is redistributed across the other signals.
    if job_match_score is not None:
        probability = round(
            ats_score * 0.25
            + quality_score * 0.25
            + job_match_score * 0.25
            + project_signal * 0.15
            + skill_signal * 0.10
        )
    else:
        probability = round(
            ats_score * 0.35
            + quality_score * 0.35
            + project_signal * 0.20
            + skill_signal * 0.10
        )

    probability = max(0, min(100, probability))

    company_results = check_all_companies(resume)
    recommended_companies = [
        {"company": c["company"], "match_percentage": c["match_percentage"], "readiness_label": c["readiness_label"]}
        for c in company_results
        if c["match_percentage"] >= 40
    ][:8]

    if not recommended_companies:
        recommended_companies = [
            {"company": c["company"], "match_percentage": c["match_percentage"], "readiness_label": c["readiness_label"]}
            for c in company_results[:5]
        ]

    improvement_tips = []
    if ats_score < 80:
        improvement_tips.append("Strengthen ATS score by filling in any missing core sections")
    if quality_score < 75:
        weakest = min(quality_result["categories"].items(), key=lambda kv: kv[1]["score"])
        improvement_tips.append(f"Focus on improving '{weakest[0].replace('_', ' ')}': {weakest[1]['feedback']}")
    if project_count < 2:
        improvement_tips.append("Add at least one more solid project with a measurable outcome")
    if skill_count < 8:
        improvement_tips.append("List more relevant technical skills (aim for 8-12)")
    if job_match_score is not None and job_match_score < 50:
        improvement_tips.append("Tailor your resume further to this specific job description")
    if not improvement_tips:
        improvement_tips.append("Keep practicing mock interviews and DSA to stay sharp")

    return {
        "placement_probability": probability,
        "ats_score": ats_score,
        "quality_score": quality_score,
        "job_match_score": job_match_score,
        "recommended_companies": recommended_companies,
        "expected_salary_band": _expected_salary_band(probability),
        "role_suggestions": _role_suggestions(resume),
        "improvement_tips": improvement_tips,
    }