"""
text_analysis.py

Low-level, reusable text-analysis primitives shared by ats_engine.py
and quality_service.py (and available to any other service that
needs them). Extracted specifically to kill duplication: bullet-list
splitting used to be implemented three separate times with three
slightly different regexes — quality_service.py's `_clean_items`,
resume_rewriter.py's `_resume_section_items`, and the frontend's
`splitBulletString` in ats.js. Backend-side, there's now exactly one
implementation; the other two are thin wrappers kept for backward
compatibility with existing call sites.

Everything here is deterministic and explainable — no ML/embedding
calls — so every score derived from these helpers can point to the
literal text that produced it.
"""

import re
from typing import Dict, List


def split_bullets(value) -> List[str]:
    """
    Normalizes a resume section (list OR raw bulleted string) into a
    clean list of individual bullet strings. Handles both shapes
    because the parsed resume backend returns section text as
    bullet-joined strings, while some callers pass an already-split
    list.

    Recognizes "•", "-", "*", and both dash variants resume templates
    commonly use for sub-bullets: "–" (en dash, U+2013) and "—" (em
    dash, U+2014) — not just a plain hyphen. Missing the dash
    variants used to merge an entire project block (title + tech
    stack + every detail line) into one giant "bullet" whenever a
    resume used "–" for its detail bullets (a very common resume
    template convention), which silently degraded every score/rewrite
    built on top of this: quality scoring, ATS scoring, and the
    resume optimizer's bullet-level rewriting all evaluated one
    mega-blob per project instead of each individual bullet.
    """
    if isinstance(value, list):
        return [str(v).strip() for v in value if str(v).strip()]
    if isinstance(value, str) and value.strip():
        parts = re.split(r"(?:^|\n)\s*[•*\-–—]\s*", value.strip())
        cleaned = [re.sub(r"\s+", " ", p).strip() for p in parts if p.strip()]
        return cleaned if cleaned else [value.strip()]
    return []


# ─────────────────────────────────────────────
# ACTION VERBS
# A resume bullet "counts" as using a strong action verb if its
# first word (after stripping any leading "–"/"-" detail marker)
# matches this set case-insensitively. Deliberately broad — covers
# both technical (Engineered, Deployed, Refactored) and general
# professional verbs (Led, Coordinated, Delivered) so it's fair to
# both software-heavy and general resumes.
# ─────────────────────────────────────────────
STRONG_ACTION_VERBS = {
    "achieved", "accelerated", "adapted", "administered", "analyzed", "architected",
    "automated", "boosted", "budgeted", "built", "collaborated", "conducted",
    "configured", "constructed", "coordinated", "created", "cut", "debugged",
    "delivered", "deployed", "designed", "developed", "devised", "directed",
    "drove", "eliminated", "engineered", "enhanced", "established", "executed",
    "expanded", "facilitated", "founded", "generated", "grew", "implemented",
    "improved", "increased", "influenced", "initiated", "innovated", "integrated",
    "launched", "led", "leveraged", "managed", "mentored", "migrated",
    "negotiated", "optimized", "orchestrated", "organized", "overhauled",
    "partnered", "pioneered", "presented", "produced", "programmed", "published",
    "reduced", "refactored", "researched", "resolved", "restructured", "revamped",
    "scaled", "secured", "shipped", "simplified", "spearheaded", "standardized",
    "streamlined", "strengthened", "supervised", "tested", "trained", "transformed",
    "upgraded", "validated", "won",
}

# Weak/passive openings that indicate a bullet is NOT using a strong
# action verb, even though the sentence might not start with a
# recognizable verb at all — useful for producing a more specific
# suggestion than just "not a strong verb."
WEAK_OPENERS = {
    "i", "was", "worked", "helped", "responsible", "did", "made",
    "involved", "participated", "assisted", "handled", "used",
}


def first_word(bullet: str) -> str:
    match = re.match(r"^[\W_]*([A-Za-z]+)", bullet)
    return match.group(1).lower() if match else ""


def action_verb_stats(bullets: List[str]) -> Dict:
    """
    Returns {total, strong_count, ratio, weak_examples} — weak_examples
    lists up to 3 bullets (truncated) that don't open with a strong
    verb, so the UI/PDF can show *which* bullets to fix, not just a
    percentage.
    """
    if not bullets:
        return {"total": 0, "strong_count": 0, "ratio": 0.0, "weak_examples": []}

    strong_count = 0
    weak_examples = []

    for b in bullets:
        w = first_word(b)
        if w in STRONG_ACTION_VERBS:
            strong_count += 1
        elif len(weak_examples) < 3:
            weak_examples.append(b[:80] + ("…" if len(b) > 80 else ""))

    return {
        "total": len(bullets),
        "strong_count": strong_count,
        "ratio": strong_count / len(bullets),
        "weak_examples": weak_examples,
    }


# ─────────────────────────────────────────────
# QUANTIFIED IMPACT
# Looks for numbers with the surrounding context that makes them a
# genuine metric (%, counts with units, multipliers, currency) rather
# than any bare digit (which would false-positive on things like a
# CGPA or a year and isn't a meaningful "impact" signal on its own).
# ─────────────────────────────────────────────
QUANTIFIED_PATTERN = re.compile(
    r"\d+(\.\d+)?\s*%"                                   # 40%, 12.5%
    r"|\b\d+(\.\d+)?\s*(x|times)\b"                       # 3x, 2 times
    r"|[$₹]\s*\d"                                         # $500, ₹2000
    r"|\b\d{2,}\+?\s*(users|requests|customers|students|members|downloads|"
    r"stars|forks|hours|days|weeks|ms|seconds|records|rows|lines|"
    r"projects|tests|bugs|issues|tickets|clients|orders)\b",
    re.IGNORECASE,
)


def quantified_impact_stats(bullets: List[str]) -> Dict:
    if not bullets:
        return {"total": 0, "quantified_count": 0, "ratio": 0.0, "examples": []}

    quantified = [b for b in bullets if QUANTIFIED_PATTERN.search(b)]
    return {
        "total": len(bullets),
        "quantified_count": len(quantified),
        "ratio": len(quantified) / len(bullets),
        "examples": [b[:80] + ("…" if len(b) > 80 else "") for b in quantified[:3]],
    }


# ─────────────────────────────────────────────
# ACHIEVEMENT LANGUAGE
# Outcome-oriented phrasing distinct from a plain quantified number —
# a bullet can be quantified ("built 3 REST endpoints") without
# actually describing an *improvement/outcome*, and vice versa
# ("significantly improved load time" has no number). Scoring both
# separately (see ats_engine.py) gives more honest, specific feedback
# than collapsing them into one signal.
# ─────────────────────────────────────────────
ACHIEVEMENT_TERMS = [
    "improved", "increased", "decreased", "reduced", "boosted", "grew",
    "optimized", "accelerated", "eliminated", "saved", "cut", "streamlined",
    "resulting in", "leading to", "led to", "achieved", "awarded", "recognized",
    "ranked", "won", "outperformed", "exceeded", "surpassed",
]


def achievement_language_stats(bullets: List[str]) -> Dict:
    if not bullets:
        return {"total": 0, "achievement_count": 0, "ratio": 0.0}

    pattern = re.compile(r"\b(" + "|".join(re.escape(t) for t in ACHIEVEMENT_TERMS) + r")\b", re.IGNORECASE)
    achievement_bullets = [b for b in bullets if pattern.search(b)]
    return {
        "total": len(bullets),
        "achievement_count": len(achievement_bullets),
        "ratio": len(achievement_bullets) / len(bullets),
    }


# ─────────────────────────────────────────────
# GRAMMAR
# Heuristic, not full NLP-grade grammar checking: flags common,
# reliably-detectable issues (missing space after a period, repeated
# words, excessive punctuation) rather than claiming to catch every
# grammatical error. Shared by quality_service.py and ats_engine.py —
# used to be implemented only inside quality_service.py, with
# ats_engine.py having no grammar signal at all.
# ─────────────────────────────────────────────
def grammar_check(resume: Dict) -> Dict:
    text = " ".join([
        str(resume.get("projects") or ""),
        str(resume.get("experience") or ""),
        str(resume.get("education") or ""),
    ])

    issues = []
    score = 100

    if re.search(r"[a-z]\.[A-Za-z]", text):
        issues.append("Missing space after a period in at least one sentence")
        score -= 10

    if re.search(r"\b(\w+)\s+\1\b", text, re.IGNORECASE):
        issues.append("Repeated word detected in resume text")
        score -= 10

    if re.search(r"[!?]{2,}", text):
        issues.append("Excessive punctuation found")
        score -= 5

    if not text.strip():
        score = 50
        issues.append("Not enough text content to evaluate grammar confidently")

    score = max(0, min(100, score))
    return {"score": score, "issues": issues}