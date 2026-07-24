from fastapi import FastAPI, UploadFile, File, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from typing import Any, Dict, List, Optional
from sqlalchemy.orm import Session
import tempfile
import os
import io
import logging

# Basic structured logging — previously there was no logging
# configuration anywhere in this file, meaning a production error
# left zero server-side record of what happened beyond whatever
# exception string got sent back to the client (itself a separate
# information-disclosure problem — see the /upload error handler).
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s: %(message)s",
)
logger = logging.getLogger("ai_placement_assistant")

from pdf_extractor import extract_text_from_pdf, extract_pdf_text_and_links, parse_resume
from job_matcher import match_resume_to_job
from services.resume_rewriter import build_optimized_resume, render_optimized_resume_pdf, render_resume_comparison_pdf
from services.interview_generator import generate_full_question_set, generate_questions_for_category
from services.interview_practice_service import score_answer
from services.chatbot import answer as chatbot_answer
from services.company_match import (
    check_company_readiness,
    check_all_companies,
    get_company_list,
)
from services.roadmap_service import build_roadmap
from services.quality_service import analyze_resume_quality
from services.portfolio_service import generate_portfolio
from services.predictor_service import predict_placement
from services.cover_letter_service import (
    generate_cover_letter,
    render_cover_letter_pdf,
    render_cover_letter_docx,
)
from services.report_service import generate_report_pdf
from services.ats_engine import calculate_ats_score
from services.pdf_export_service import (
    render_interview_questions_pdf,
    render_roadmap_pdf,
    render_company_readiness_pdf,
)

# Authentication (Phase 1) — additive only, does not touch any
# existing route or behavior above.
from database import init_db, get_db
from auth_routes import router as auth_router, get_optional_current_user, get_current_user
from models import User

# History (Phase 2) — auto-saves feature results for logged-in users
# and exposes them via /history/*. Entirely additive: every endpoint
# below still works exactly as before for anonymous/guest usage,
# since save_* helpers are no-ops when current_user is None.
from history_routes import router as history_router
from dashboard_service import build_dashboard_summary
from history_service import (
    save_resume_history,
    save_cover_letter_history,
    save_job_match_history,
    save_portfolio_history,
    save_learning_history,
)

app = FastAPI()

# Creates the SQLite tables on startup if they don't already exist.
# Safe to call every time — does not affect existing data.
init_db()

app.include_router(auth_router)
app.include_router(history_router)

# ----------------------------
# CORS
# ----------------------------
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ----------------------------
# Request Models
# ----------------------------
class JobMatchRequest(BaseModel):
    resume: Dict[str, Any]
    job_text: str


class RewriteRequest(BaseModel):
    resume: Dict[str, Any]
    job_text: Optional[str] = ""


class InterviewRequest(BaseModel):
    resume: Dict[str, Any]
    job_text: Optional[str] = ""
    per_category: Optional[int] = 5


class PracticeNextQuestionRequest(BaseModel):
    resume: Dict[str, Any]
    job_text: Optional[str] = ""
    category: str = "technical"
    exclude_questions: Optional[List[str]] = None


class PracticeScoreAnswerRequest(BaseModel):
    question: Dict[str, Any]
    answer: str


class ChatRequest(BaseModel):
    resume: Dict[str, Any]
    job_text: Optional[str] = ""
    question: str


class CompanyRequest(BaseModel):
    resume: Dict[str, Any]
    company: str


class CompanyAllRequest(BaseModel):
    resume: Dict[str, Any]


class CompanyDownloadRequest(BaseModel):
    resume: Dict[str, Any]
    company: Optional[str] = None


class RoadmapRequest(BaseModel):
    resume: Dict[str, Any]
    job_text: Optional[str] = ""
    target_company: Optional[str] = None


class QualityRequest(BaseModel):
    resume: Dict[str, Any]


class ATSScoreRequest(BaseModel):
    resume: Dict[str, Any]
    job_text: Optional[str] = ""


class PortfolioRequest(BaseModel):
    resume: Dict[str, Any]


class PredictorRequest(BaseModel):
    resume: Dict[str, Any]
    job_text: Optional[str] = ""


class CoverLetterRequest(BaseModel):
    resume: Dict[str, Any]
    job_text: Optional[str] = ""
    company_name: Optional[str] = ""
    role: Optional[str] = ""
    hiring_manager: Optional[str] = ""
    template: Optional[str] = "modern"


class CoverLetterExportRequest(BaseModel):
    letter_text: str
    format: str  # "pdf" or "docx"


class ReportRequest(BaseModel):
    resume: Dict[str, Any]
    job_text: Optional[str] = ""
    company_name: Optional[str] = None


# ----------------------------
# Home Route
# ----------------------------
@app.get("/")
def home():
    return {"message": "Backend connected successfully 🚀"}


# ----------------------------
# Upload Resume
# ----------------------------
MAX_UPLOAD_SIZE_BYTES = 10 * 1024 * 1024  # 10MB — was previously unbounded, a memory-exhaustion vector


@app.post("/upload")
async def upload_resume(
    file: UploadFile = File(...),
    current_user: Optional[User] = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    if file.content_type != "application/pdf" and not (file.filename or "").lower().endswith(".pdf"):
        return {"success": False, "error": "Please upload a PDF file."}

    contents = await file.read()
    if len(contents) > MAX_UPLOAD_SIZE_BYTES:
        return {"success": False, "error": "File too large — please upload a PDF under 10MB."}
    if len(contents) == 0:
        return {"success": False, "error": "The uploaded file is empty."}

    temp_pdf_path = None
    try:
        # Save uploaded PDF temporarily
        with tempfile.NamedTemporaryFile(delete=False, suffix=".pdf") as temp_pdf:
            temp_pdf.write(contents)
            temp_pdf_path = temp_pdf.name

        # Column-aware extraction (handles multi-column resume
        # templates correctly, plus font-size-based name detection),
        # plus the PDF's actual LinkedIn/GitHub hyperlink targets —
        # the only reliable way to recover a link when the resume
        # shows just the word "LinkedIn"/"GitHub" with no visible URL
        # text, which pure text extraction can never see.
        text, doc_links = extract_pdf_text_and_links(temp_pdf_path)

        # Parse Resume
        resume = parse_resume(text)

        # Prefer the hyperlink-annotation-based link (more reliable —
        # it's the actual click target) over parse_resume()'s own
        # text-based regex fallback, which only catches a literal
        # printed URL.
        resume["linkedin"] = doc_links.get("linkedin") or resume.get("linkedin") or ""
        resume["github"] = doc_links.get("github") or resume.get("github") or ""

        # Auto-save to history for logged-in users (no-op for guests).
        ats_score = calculate_ats_score(resume).get("overall_score")
        quality_score = analyze_resume_quality(resume).get("overall_score")
        save_resume_history(db, current_user, file.filename, resume, ats_score, quality_score)

        return resume

    except Exception as e:
        # Log the real exception server-side; never leak internal
        # details (file paths, library internals, stack info) to the
        # client — this endpoint used to return str(e) directly.
        logger.exception("Resume upload/parse failed for file=%s", file.filename)
        return {
            "success": False,
            "error": "We couldn't read that PDF. Please make sure it's a valid, unencrypted PDF and try again.",
        }
    finally:
        # Previously only removed on the success path — if parsing
        # threw, the temp file was never cleaned up, leaking disk
        # space on every failed upload.
        if temp_pdf_path and os.path.exists(temp_pdf_path):
            os.remove(temp_pdf_path)


# ----------------------------
# Match Resume to Job Description
# ----------------------------
@app.post("/match-job")
async def match_job(
    payload: JobMatchRequest,
    current_user: Optional[User] = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    try:
        result = match_resume_to_job(payload.resume, payload.job_text)
        save_job_match_history(
            db, current_user, payload.job_text,
            result.get("score"), result.get("matched_keywords"), result.get("missing_keywords"),
        )
        return {
            "success": True,
            **result,
        }
    except Exception as e:
        return {
            "success": False,
            "error": str(e)
        }


# ----------------------------
# Feature: AI Resume Rewriter
# ----------------------------
@app.post("/rewrite-resume")
async def rewrite_resume_endpoint(payload: RewriteRequest):
    try:
        result = build_optimized_resume(payload.resume, payload.job_text or "")
        return {
            "success": True,
            **result,
        }
    except Exception as e:
        return {
            "success": False,
            "error": str(e)
        }


@app.post("/rewrite-resume/download")
async def rewrite_resume_download_endpoint(payload: RewriteRequest):
    """
    Returns the optimized resume as a professionally-formatted,
    single-column, ATS-friendly PDF (not plain text) — name header,
    contact line, and Skills/Education/Experience/Projects/
    Certifications as proper bulleted sections.

    This is the clean, submittable resume — also used by Export
    Center's "Download Tailored Resume". Left unchanged deliberately;
    see /rewrite-resume/comparison-download below for the annotated
    before/after report.
    """
    try:
        result = build_optimized_resume(payload.resume, payload.job_text or "")
        pdf_bytes = render_optimized_resume_pdf(result["optimized_resume"])
        return StreamingResponse(
            io.BytesIO(pdf_bytes),
            media_type="application/pdf",
            headers={"Content-Disposition": 'attachment; filename="optimized_resume.pdf"'},
        )
    except Exception as e:
        return {
            "success": False,
            "error": str(e)
        }


@app.post("/rewrite-resume/comparison-download")
async def rewrite_resume_comparison_download_endpoint(payload: RewriteRequest):
    """
    The ResumeWorded-style comparison report: every changed bullet
    with the specific words that changed highlighted (strikethrough
    for removed, colored for added), the reason each change was
    made, keyword coverage against the job description (if
    supplied), and the ATS score before/after. A separate document
    from the clean optimized resume above — this one is for
    reviewing what changed and why, not for submitting to a job
    application.
    """
    try:
        result = build_optimized_resume(payload.resume, payload.job_text or "")
        pdf_bytes = render_resume_comparison_pdf(result)
        return StreamingResponse(
            io.BytesIO(pdf_bytes),
            media_type="application/pdf",
            headers={"Content-Disposition": 'attachment; filename="resume_comparison_report.pdf"'},
        )
    except Exception as e:
        return {
            "success": False,
            "error": str(e)
        }


# ----------------------------
# Feature: AI Interview Question Generator
# ----------------------------
@app.post("/generate-questions")
async def generate_questions_endpoint(payload: InterviewRequest):
    try:
        result = generate_full_question_set(
            payload.resume,
            payload.job_text or "",
            per_category=payload.per_category or 5,
        )
        return {
            "success": True,
            "questions": result,
        }
    except Exception as e:
        return {
            "success": False,
            "error": str(e)
        }


@app.post("/generate-questions/download")
async def generate_questions_download_endpoint(payload: InterviewRequest):
    try:
        result = generate_full_question_set(
            payload.resume,
            payload.job_text or "",
            per_category=payload.per_category or 5,
        )
        pdf_bytes = render_interview_questions_pdf(payload.resume, result, payload.job_text or "")
        return StreamingResponse(
            io.BytesIO(pdf_bytes),
            media_type="application/pdf",
            headers={"Content-Disposition": 'attachment; filename="interview_questions.pdf"'},
        )
    except Exception as e:
        return {
            "success": False,
            "error": str(e)
        }


# ----------------------------
# Feature: Interview Practice Chat
# Continues past the static question list — pick a category, answer
# a question, get a deterministic coverage check (see
# interview_practice_service.py's module docstring for why this is
# explicitly NOT called a "grade"), then request another question.
# ----------------------------
@app.post("/interview-practice/next-question")
async def interview_practice_next_question_endpoint(payload: PracticeNextQuestionRequest):
    try:
        # Requests a larger pool than needed so there's room to skip
        # ones already asked in this practice session.
        exclude = set(payload.exclude_questions or [])
        pool = generate_questions_for_category(
            payload.resume, payload.job_text or "", payload.category, count=12,
        )
        remaining = [q for q in pool if q["question"] not in exclude]

        if not remaining:
            return {
                "success": True,
                "question": None,
                "exhausted": True,
                "message": f"You've worked through all the {payload.category} questions available for this resume/job description right now — try another category, or add a job description for more targeted ones.",
            }

        return {"success": True, "question": remaining[0], "exhausted": False}
    except Exception as e:
        return {
            "success": False,
            "error": str(e)
        }


@app.post("/interview-practice/score-answer")
async def interview_practice_score_answer_endpoint(payload: PracticeScoreAnswerRequest):
    try:
        result = score_answer(payload.question, payload.answer)
        return {"success": True, **result}
    except Exception as e:
        return {
            "success": False,
            "error": str(e)
        }


# ----------------------------
# Feature: AI Resume Chatbot
# ----------------------------
@app.post("/chat")
async def chat_endpoint(payload: ChatRequest):
    try:
        reply = chatbot_answer(payload.resume, payload.job_text or "", payload.question)
        return {
            "success": True,
            "answer": reply,
        }
    except Exception as e:
        return {
            "success": False,
            "error": str(e)
        }


# ----------------------------
# Feature: Company Readiness Checker
# ----------------------------
@app.get("/dashboard/summary")
async def dashboard_summary_endpoint(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Real, backend-derived dashboard data — Profile Strength, ATS
    Trend, Recent Uploads, Recent Job Matches, Improvement Progress,
    and Learning Progress — all aggregated from the user's actual
    history tables (services/dashboard_service.py). Requires login,
    since history is per-account.
    """
    try:
        result = build_dashboard_summary(db, current_user)
        return {"success": True, **result}
    except Exception as e:
        return {"success": False, "error": str(e)}


@app.get("/companies")
def list_companies():
    return {
        "success": True,
        "companies": get_company_list(),
    }


@app.post("/company-readiness")
async def company_readiness_endpoint(payload: CompanyRequest):
    try:
        result = check_company_readiness(payload.resume, payload.company)
        return result
    except Exception as e:
        return {
            "success": False,
            "error": str(e)
        }


@app.post("/company-readiness/all")
async def company_readiness_all_endpoint(payload: CompanyAllRequest):
    try:
        results = check_all_companies(payload.resume)
        return {
            "success": True,
            "companies": results,
        }
    except Exception as e:
        return {
            "success": False,
            "error": str(e)
        }


@app.post("/company-readiness/download")
async def company_readiness_download_endpoint(payload: CompanyDownloadRequest):
    try:
        if payload.company:
            result = check_company_readiness(payload.resume, payload.company)
            if not result.get("success"):
                return result
        else:
            # No company specified — use the best overall match so the
            # Export Center's one-click download always has something
            # meaningful to hand back.
            all_results = check_all_companies(payload.resume)
            if not all_results:
                return {"success": False, "error": "No company profiles available"}
            result = all_results[0]

        pdf_bytes = render_company_readiness_pdf(payload.resume, result)
        filename = f'{result["company"].replace(" ", "_").lower()}_readiness.pdf'
        return StreamingResponse(
            io.BytesIO(pdf_bytes),
            media_type="application/pdf",
            headers={"Content-Disposition": f'attachment; filename="{filename}"'},
        )
    except Exception as e:
        return {
            "success": False,
            "error": str(e)
        }


# ----------------------------
# Feature: Personalized Learning Roadmap
# ----------------------------
@app.post("/learning-roadmap")
async def learning_roadmap_endpoint(
    payload: RoadmapRequest,
    current_user: Optional[User] = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    try:
        result = build_roadmap(payload.resume, payload.job_text or "", payload.target_company)
        save_learning_history(db, current_user, result, result.get("total_weeks"))
        return {
            "success": True,
            **result,
        }
    except Exception as e:
        return {
            "success": False,
            "error": str(e)
        }


@app.post("/learning-roadmap/download")
async def learning_roadmap_download_endpoint(payload: RoadmapRequest):
    try:
        result = build_roadmap(payload.resume, payload.job_text or "", payload.target_company)
        pdf_bytes = render_roadmap_pdf(payload.resume, result)
        return StreamingResponse(
            io.BytesIO(pdf_bytes),
            media_type="application/pdf",
            headers={"Content-Disposition": 'attachment; filename="learning_roadmap.pdf"'},
        )
    except Exception as e:
        return {
            "success": False,
            "error": str(e)
        }


# ----------------------------
# Feature: Resume Quality Analyzer
# ----------------------------
@app.post("/quality-analysis")
async def quality_analysis_endpoint(payload: QualityRequest):
    try:
        result = analyze_resume_quality(payload.resume)
        return {
            "success": True,
            **result,
        }
    except Exception as e:
        return {
            "success": False,
            "error": str(e)
        }


@app.post("/ats-score")
async def ats_score_endpoint(payload: ATSScoreRequest):
    """
    The single canonical ATS scoring endpoint (services/ats_engine.py).
    Replaces four previously-separate, inconsistent score
    calculations that used to live in main.py, report_service.py,
    resume_rewriter.py, and the frontend's ats.js — the same resume
    could show a different "ATS score" depending on which page you
    looked at. Every category returned here includes the specific
    evidence behind its score and a concrete suggestion, not just a
    number.
    """
    try:
        result = calculate_ats_score(payload.resume, payload.job_text or "")
        return {
            "success": True,
            **result,
        }
    except Exception as e:
        return {
            "success": False,
            "error": str(e)
        }


# ----------------------------
# Feature: Portfolio Generator
# ----------------------------
@app.post("/generate-portfolio")
async def generate_portfolio_endpoint(
    payload: PortfolioRequest,
    current_user: Optional[User] = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    try:
        result = generate_portfolio(payload.resume)
        save_portfolio_history(db, current_user, result.get("html"))
        return {
            "success": True,
            **result,
        }
    except Exception as e:
        return {
            "success": False,
            "error": str(e)
        }


@app.post("/generate-portfolio/download")
async def generate_portfolio_download_endpoint(payload: PortfolioRequest):
    try:
        result = generate_portfolio(payload.resume)
        html_bytes = result["html"].encode("utf-8")
        return StreamingResponse(
            io.BytesIO(html_bytes),
            media_type="text/html",
            headers={"Content-Disposition": f'attachment; filename="{result["filename"]}"'},
        )
    except Exception as e:
        return {
            "success": False,
            "error": str(e)
        }


# ----------------------------
# Feature: Placement Predictor
# ----------------------------
@app.post("/placement-predictor")
async def placement_predictor_endpoint(payload: PredictorRequest):
    try:
        result = predict_placement(payload.resume, payload.job_text or "")
        return {
            "success": True,
            **result,
        }
    except Exception as e:
        return {
            "success": False,
            "error": str(e)
        }


# ----------------------------
# Feature: Cover Letter Generator
# ----------------------------
@app.post("/cover-letter")
async def cover_letter_endpoint(
    payload: CoverLetterRequest,
    current_user: Optional[User] = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    try:
        result = generate_cover_letter(
            payload.resume,
            payload.job_text or "",
            payload.company_name or "",
            payload.role or "",
            payload.hiring_manager or "",
            payload.template or "modern",
        )
        save_cover_letter_history(
            db, current_user, payload.company_name, payload.role, payload.template, result.get("full_text"),
        )
        return {
            "success": True,
            **result,
        }
    except Exception as e:
        return {
            "success": False,
            "error": str(e)
        }


@app.post("/cover-letter/download")
async def cover_letter_download_endpoint(
    payload: CoverLetterRequest,
    current_user: Optional[User] = Depends(get_optional_current_user),
    db: Session = Depends(get_db),
):
    """
    Combined generate+render endpoint used by the Export Center's
    one-click "Download Cover Letter" — unlike /cover-letter/export,
    it doesn't require the person to have already visited the Cover
    Letter page and generated text there first.
    """
    try:
        result = generate_cover_letter(
            payload.resume,
            payload.job_text or "",
            payload.company_name or "",
            payload.role or "",
            payload.hiring_manager or "",
            payload.template or "modern",
        )
        save_cover_letter_history(
            db, current_user, payload.company_name, payload.role, payload.template, result.get("full_text"),
        )
        pdf_bytes = render_cover_letter_pdf(result["full_text"])
        return StreamingResponse(
            io.BytesIO(pdf_bytes),
            media_type="application/pdf",
            headers={"Content-Disposition": 'attachment; filename="cover_letter.pdf"'},
        )
    except Exception as e:
        return {
            "success": False,
            "error": str(e)
        }


@app.post("/cover-letter/export")
async def cover_letter_export_endpoint(payload: CoverLetterExportRequest):
    try:
        if payload.format == "docx":
            file_bytes = render_cover_letter_docx(payload.letter_text)
            media_type = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            filename = "cover_letter.docx"
        else:
            file_bytes = render_cover_letter_pdf(payload.letter_text)
            media_type = "application/pdf"
            filename = "cover_letter.pdf"

        return StreamingResponse(
            io.BytesIO(file_bytes),
            media_type=media_type,
            headers={"Content-Disposition": f'attachment; filename="{filename}"'},
        )
    except Exception as e:
        return {
            "success": False,
            "error": str(e)
        }


# ----------------------------
# Feature: PDF Report Export
# ----------------------------
@app.post("/report")
async def report_endpoint(payload: ReportRequest):
    try:
        pdf_bytes = generate_report_pdf(
            payload.resume,
            payload.job_text or "",
            payload.company_name,
        )
        return StreamingResponse(
            io.BytesIO(pdf_bytes),
            media_type="application/pdf",
            headers={"Content-Disposition": 'attachment; filename="resume_report.pdf"'},
        )
    except Exception as e:
        return {
            "success": False,
            "error": str(e)
        }