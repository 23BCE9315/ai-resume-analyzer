"""
dashboard_service.py

Aggregates real data from the history tables (resume_history,
job_matches, learning_history, cover_letters, portfolio_history)
into a single dashboard summary. Before this existed, DashboardHome.jsx
showed a hardcoded "Last Login: Today" and "Recent Activity" backed
by nothing but the current browser session's in-memory resume state —
none of it reflected anything real about the user's account history.

Every number here traces back to an actual row in the database.
"""

from typing import Dict, Any, List
from sqlalchemy.orm import Session

from models import ResumeHistory, JobMatchHistory, LearningHistory, CoverLetterHistory, PortfolioHistory, User


def _profile_strength(latest_resume) -> Dict[str, Any]:
    if not latest_resume or latest_resume.ats_score is None:
        return {"score": None, "label": "No resume uploaded yet"}

    score = latest_resume.ats_score
    if score >= 80:
        label = "Excellent"
    elif score >= 60:
        label = "Good"
    elif score >= 40:
        label = "Needs Work"
    else:
        label = "Weak"

    return {"score": score, "label": label}


def build_dashboard_summary(db: Session, user: User) -> Dict[str, Any]:
    resumes = (
        db.query(ResumeHistory)
        .filter(ResumeHistory.user_id == user.id)
        .order_by(ResumeHistory.uploaded_at.asc())
        .all()
    )
    job_matches = (
        db.query(JobMatchHistory)
        .filter(JobMatchHistory.user_id == user.id)
        .order_by(JobMatchHistory.created_at.desc())
        .all()
    )
    roadmaps = (
        db.query(LearningHistory)
        .filter(LearningHistory.user_id == user.id)
        .order_by(LearningHistory.created_at.desc())
        .all()
    )
    cover_letters_count = db.query(CoverLetterHistory).filter(CoverLetterHistory.user_id == user.id).count()
    portfolios_count = db.query(PortfolioHistory).filter(PortfolioHistory.user_id == user.id).count()

    latest_resume = resumes[-1] if resumes else None

    # ATS Trend: every upload's score in chronological order, so the
    # frontend can plot a real trend line instead of a fake one.
    ats_trend = [
        {"date": r.uploaded_at.isoformat() if r.uploaded_at else None, "score": r.ats_score}
        for r in resumes
        if r.ats_score is not None
    ]

    # Improvement Progress: genuinely compares the FIRST uploaded
    # resume's score to the MOST RECENT one — if there's only one
    # resume, there's nothing to compare yet, and that's shown
    # honestly rather than faking a percentage.
    improvement_progress = {"first_score": None, "latest_score": None, "delta": None, "has_enough_data": False}
    if len(ats_trend) >= 2:
        first_score = ats_trend[0]["score"]
        latest_score = ats_trend[-1]["score"]
        improvement_progress = {
            "first_score": first_score,
            "latest_score": latest_score,
            "delta": latest_score - first_score,
            "has_enough_data": True,
        }
    elif len(ats_trend) == 1:
        improvement_progress = {
            "first_score": ats_trend[0]["score"], "latest_score": ats_trend[0]["score"],
            "delta": 0, "has_enough_data": False,
        }

    recent_uploads = [
        {
            "id": r.id,
            "file_name": r.file_name,
            "ats_score": r.ats_score,
            "quality_score": r.quality_score,
            "uploaded_at": r.uploaded_at.isoformat() if r.uploaded_at else None,
        }
        for r in list(reversed(resumes))[:5]
    ]

    recent_job_matches = [
        {
            "id": jm.id,
            "match_score": jm.match_score,
            "job_text_snippet": jm.job_text_snippet,
            "created_at": jm.created_at.isoformat() if jm.created_at else None,
        }
        for jm in job_matches[:5]
    ]

    learning_progress = {
        "roadmaps_generated": len(roadmaps),
        "latest_total_weeks": roadmaps[0].total_weeks if roadmaps else None,
        "latest_created_at": roadmaps[0].created_at.isoformat() if roadmaps and roadmaps[0].created_at else None,
    }

    return {
        "profile_strength": _profile_strength(latest_resume),
        "ats_trend": ats_trend,
        "recent_uploads": recent_uploads,
        "recent_job_matches": recent_job_matches,
        "improvement_progress": improvement_progress,
        "learning_progress": learning_progress,
        "quick_stats": {
            "total_resumes": len(resumes),
            "total_job_matches": len(job_matches),
            "total_cover_letters": cover_letters_count,
            "total_portfolios": portfolios_count,
            "total_roadmaps": len(roadmaps),
        },
    }