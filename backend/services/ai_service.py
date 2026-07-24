"""
ai_service.py

Defines a stable interface for AI-driven text operations used across
the placement assistant (rewriting, question generation, chat answers).

The current implementation (DeterministicAIService) does everything
with rule-based Python logic — no external API calls, no API key
required, fully free and offline.

To later plug in a real LLM (OpenAI, Claude, Gemini), implement a new
class with the same method signatures (e.g. OpenAIAIService) and swap
the `get_ai_service()` factory below to return it. Every caller in
resume_rewriter.py, interview_generator.py, and chatbot.py depends
only on this interface, never on the concrete implementation, so no
other file needs to change when you swap providers.
"""

from abc import ABC, abstractmethod
from typing import List, Dict, Any


class AIService(ABC):
    """
    Abstract interface every AI backend (deterministic or LLM-backed)
    must implement. Method signatures are intentionally generic
    (plain strings/dicts in, plain strings/dicts out) so a future LLM
    implementation can satisfy the same contract without requiring
    callers to change.
    """

    @abstractmethod
    def rewrite_text(self, original_text: str, context: Dict[str, Any]) -> str:
        """
        Rewrites a piece of resume text (a bullet, a summary, a
        project description) to be stronger and more ATS-friendly,
        optionally weaving in missing JD keywords supplied in
        context. Must never invent facts not present in original_text.
        """
        raise NotImplementedError

    @abstractmethod
    def generate_questions(
        self, resume: Dict[str, Any], job_text: str, category: str, count: int
    ) -> List[Dict[str, Any]]:
        """
        Generates a list of interview question dicts for the given
        category ("technical", "project", "behavioral", "hr",
        "company"), each with at least: question, difficulty,
        ideal_answer.
        """
        raise NotImplementedError

    @abstractmethod
    def answer_question(
        self, resume: Dict[str, Any], job_text: str, question: str
    ) -> str:
        """
        Answers a free-form question about the resume (optionally
        considering a job description), using only information
        present in the resume/job_text — no fabrication.
        """
        raise NotImplementedError


class DeterministicAIService(AIService):
    """
    Rule-based implementation requiring no external API calls.
    Delegates the actual logic to the dedicated service modules
    (resume_rewriter, interview_generator, chatbot) so this class
    stays a thin, swappable façade rather than duplicating logic.
    """

    def rewrite_text(self, original_text: str, context: Dict[str, Any]) -> str:
        from services.resume_rewriter import rewrite_bullet
        return rewrite_bullet(original_text, context.get("missing_keywords", []))

    def generate_questions(
        self, resume: Dict[str, Any], job_text: str, category: str, count: int
    ) -> List[Dict[str, Any]]:
        from services.interview_generator import generate_questions_for_category
        return generate_questions_for_category(resume, job_text, category, count)

    def answer_question(
        self, resume: Dict[str, Any], job_text: str, question: str
    ) -> str:
        from services.chatbot import answer
        return answer(resume, job_text, question)


_active_service: AIService = None


def get_ai_service() -> AIService:
    """
    Factory returning the currently active AIService implementation.
    Swap this to return an LLM-backed implementation later without
    touching any calling code.
    """
    global _active_service
    if _active_service is None:
        _active_service = DeterministicAIService()
    return _active_service