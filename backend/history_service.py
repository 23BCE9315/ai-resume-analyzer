"""
history_service.py

Best-effort "auto-save" helpers called from the feature endpoints in
main.py right after a successful generation (upload, cover letter,
job match, portfolio, roadmap). Each helper is a thin wrapper around
one of the five History ORM models in models.py.

Design choices:
- Only called when a user is authenticated (main.py passes
  current_user=None for anonymous/guest usage, in which case these
  are simply not invoked — guests keep working exactly as before).
- Every helper swallows its own exceptions and returns silently on
  failure. History is a nice-to-have side effect; it must never be
  the reason a resume upload or cover letter generation fails.
- No new tables/columns are introduced — this only writes rows using
  the schema that was already defined in models.py.
"""

from typing import Any, Dict, List, Optional

from sqlalchemy.orm import Session

from models import (
    User,
    ResumeHistory,
    CoverLetterHistory,
    JobMatchHistory,
    PortfolioHistory,
    LearningHistory,
)


def _safe_commit(db: Session, obj) -> None:
    try:
        db.add(obj)
        db.commit()
    except Exception:
        db.rollback()


def save_resume_history(
    db: Session,
    user: Optional[User],
    file_name: Optional[str],
    resume_data: Dict[str, Any],
    ats_score: Optional[int] = None,
    quality_score: Optional[int] = None,
) -> None:
    if not user:
        return
    _safe_commit(db, ResumeHistory(
        user_id=user.id,
        file_name=file_name,
        resume_data=resume_data,
        ats_score=ats_score,
        quality_score=quality_score,
    ))


def save_cover_letter_history(
    db: Session,
    user: Optional[User],
    company_name: Optional[str],
    role: Optional[str],
    template: Optional[str],
    letter_text: Optional[str],
) -> None:
    if not user:
        return
    _safe_commit(db, CoverLetterHistory(
        user_id=user.id,
        company_name=company_name,
        role=role,
        template=template,
        letter_text=letter_text,
    ))


def save_job_match_history(
    db: Session,
    user: Optional[User],
    job_text: str,
    match_score: Optional[int],
    matched_keywords: Optional[List[str]],
    missing_keywords: Optional[List[str]],
) -> None:
    if not user:
        return
    snippet = (job_text or "").strip().replace("\n", " ")[:300]
    _safe_commit(db, JobMatchHistory(
        user_id=user.id,
        job_text_snippet=snippet,
        match_score=match_score,
        matched_keywords=matched_keywords,
        missing_keywords=missing_keywords,
    ))


def save_portfolio_history(db: Session, user: Optional[User], html_snapshot: str) -> None:
    if not user:
        return
    _safe_commit(db, PortfolioHistory(
        user_id=user.id,
        html_snapshot=html_snapshot,
    ))


def save_learning_history(
    db: Session,
    user: Optional[User],
    roadmap_data: Dict[str, Any],
    total_weeks: Optional[int],
) -> None:
    if not user:
        return
    _safe_commit(db, LearningHistory(
        user_id=user.id,
        roadmap_data=roadmap_data,
        total_weeks=total_weeks,
    ))