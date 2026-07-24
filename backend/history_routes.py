"""
history_routes.py

Read/delete endpoints over the five per-feature history tables
(resume uploads, cover letters, job matches, portfolios, roadmaps),
plus a combined /history/all timeline endpoint that the frontend's
History page uses to render a single chronological feed.

Rows are only ever readable/deletable by the user who owns them —
every query filters on user_id == current_user.id.
"""

from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from database import get_db
from models import (
    User,
    ResumeHistory,
    CoverLetterHistory,
    JobMatchHistory,
    PortfolioHistory,
    LearningHistory,
)
from auth_routes import get_current_user

router = APIRouter(prefix="/history", tags=["history"])


def _resume_to_dict(row: ResumeHistory):
    return {
        "id": row.id,
        "type": "resume",
        "title": (row.resume_data or {}).get("name") or row.file_name or "Resume upload",
        "subtitle": f"ATS {row.ats_score if row.ats_score is not None else '—'}/100 · Quality {row.quality_score if row.quality_score is not None else '—'}/100",
        "date": row.uploaded_at,
        "meta": {"file_name": row.file_name, "ats_score": row.ats_score, "quality_score": row.quality_score},
    }


def _cover_letter_to_dict(row: CoverLetterHistory):
    return {
        "id": row.id,
        "type": "cover_letter",
        "title": row.company_name or "Cover letter",
        "subtitle": (row.role or "") + (f" · {row.template} template" if row.template else ""),
        "date": row.created_at,
        "meta": {"company_name": row.company_name, "role": row.role, "template": row.template},
    }


def _job_match_to_dict(row: JobMatchHistory):
    return {
        "id": row.id,
        "type": "job_match",
        "title": f"Job match — {row.match_score if row.match_score is not None else '—'}%",
        "subtitle": row.job_text_snippet or "",
        "date": row.created_at,
        "meta": {
            "match_score": row.match_score,
            "matched_keywords": row.matched_keywords,
            "missing_keywords": row.missing_keywords,
        },
    }


def _portfolio_to_dict(row: PortfolioHistory):
    return {
        "id": row.id,
        "type": "portfolio",
        "title": "Portfolio generated",
        "subtitle": "Standalone HTML portfolio site",
        "date": row.created_at,
        "meta": {},
    }


def _roadmap_to_dict(row: LearningHistory):
    return {
        "id": row.id,
        "type": "roadmap",
        "title": f"Learning roadmap — {row.total_weeks if row.total_weeks is not None else '?'} weeks",
        "subtitle": (row.roadmap_data or {}).get("message", ""),
        "date": row.created_at,
        "meta": {"total_weeks": row.total_weeks},
    }


@router.get("/resumes")
def list_resume_history(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.query(ResumeHistory).filter(ResumeHistory.user_id == current_user.id).order_by(ResumeHistory.uploaded_at.desc()).all()
    return {"success": True, "items": [_resume_to_dict(r) for r in rows]}


@router.get("/cover-letters")
def list_cover_letter_history(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.query(CoverLetterHistory).filter(CoverLetterHistory.user_id == current_user.id).order_by(CoverLetterHistory.created_at.desc()).all()
    return {"success": True, "items": [_cover_letter_to_dict(r) for r in rows]}


@router.get("/job-matches")
def list_job_match_history(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.query(JobMatchHistory).filter(JobMatchHistory.user_id == current_user.id).order_by(JobMatchHistory.created_at.desc()).all()
    return {"success": True, "items": [_job_match_to_dict(r) for r in rows]}


@router.get("/portfolios")
def list_portfolio_history(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.query(PortfolioHistory).filter(PortfolioHistory.user_id == current_user.id).order_by(PortfolioHistory.created_at.desc()).all()
    return {"success": True, "items": [_portfolio_to_dict(r) for r in rows]}


@router.get("/roadmaps")
def list_roadmap_history(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.query(LearningHistory).filter(LearningHistory.user_id == current_user.id).order_by(LearningHistory.created_at.desc()).all()
    return {"success": True, "items": [_roadmap_to_dict(r) for r in rows]}


@router.get("/all")
def list_all_history(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """
    Combined, chronologically-sorted feed used by the History page —
    one card per generation event, regardless of which feature
    produced it.
    """
    items: List[dict] = []

    items += [_resume_to_dict(r) for r in db.query(ResumeHistory).filter(ResumeHistory.user_id == current_user.id).all()]
    items += [_cover_letter_to_dict(r) for r in db.query(CoverLetterHistory).filter(CoverLetterHistory.user_id == current_user.id).all()]
    items += [_job_match_to_dict(r) for r in db.query(JobMatchHistory).filter(JobMatchHistory.user_id == current_user.id).all()]
    items += [_portfolio_to_dict(r) for r in db.query(PortfolioHistory).filter(PortfolioHistory.user_id == current_user.id).all()]
    items += [_roadmap_to_dict(r) for r in db.query(LearningHistory).filter(LearningHistory.user_id == current_user.id).all()]

    items.sort(key=lambda i: i["date"] or "", reverse=True)

    return {"success": True, "items": items, "total": len(items)}


_TYPE_MODEL_MAP = {
    "resume": ResumeHistory,
    "cover_letter": CoverLetterHistory,
    "job_match": JobMatchHistory,
    "portfolio": PortfolioHistory,
    "roadmap": LearningHistory,
}


@router.delete("/{item_type}/{item_id}")
def delete_history_item(item_type: str, item_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    model = _TYPE_MODEL_MAP.get(item_type)
    if not model:
        raise HTTPException(status_code=400, detail=f"Unknown history type: {item_type}")

    row = db.query(model).filter(model.id == item_id, model.user_id == current_user.id).first()
    if not row:
        raise HTTPException(status_code=404, detail="History item not found")

    db.delete(row)
    db.commit()
    return {"success": True}