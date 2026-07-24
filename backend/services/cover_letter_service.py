"""
cover_letter_service.py

Deterministic cover letter generation — no external API calls, so it
can't produce truly free-form text. What this file DOES do to avoid
feeling like four fixed mad-libs templates:

1. Pulls a specific, real sentence out of the job description and
   directly responds to it, rather than only reordering skills by
   JD relevance.
2. Pairs each referenced project with a real descriptive bullet about
   it (not just the project's title/tech-stack line), and references
   up to two distinct projects instead of always just the first one.
3. Selects among several real phrasing variants for each part of the
   letter, chosen deterministically from a hash of company+role+resume
   name — so the SAME inputs always produce the SAME letter
   (reproducible, testable), but DIFFERENT companies/roles produce
   visibly different phrasing rather than the same fill-in-the-blank
   sentence every time.

Facts are still drawn only from the parsed resume and the job
description — nothing invented. Also provides PDF and DOCX export.
"""

import hashlib
import io
import re
from datetime import date
from typing import Dict, Any, Optional, List, Tuple

from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle

from docx import Document
from docx.shared import Pt

from services.text_analysis import split_bullets


def _pick(seed: str, options: List[str]) -> str:
    """
    Deterministically selects one of several phrasing options based
    on a hash of the seed string — same seed always picks the same
    option (reproducible), different seeds (e.g. a different company
    or role) usually pick a different one, so consecutive letters
    don't read like the same template with words swapped.
    """
    if not options:
        return ""
    digest = hashlib.sha256(seed.encode("utf-8")).hexdigest()
    index = int(digest, 16) % len(options)
    return options[index]


def _top_skills(resume: Dict[str, Any], job_text: str, limit: int = 4) -> List[str]:
    skills = resume.get("skills") or []
    if not isinstance(skills, list):
        return []

    if job_text and job_text.strip():
        from job_matcher import extract_jd_keywords
        jd_keywords_lower = {k.lower() for k in extract_jd_keywords(job_text)}
        prioritized = [s for s in skills if s.lower() in jd_keywords_lower]
        rest = [s for s in skills if s.lower() not in jd_keywords_lower]
        ordered = prioritized + rest
    else:
        ordered = skills

    return ordered[:limit]


def _greeting(hiring_manager: Optional[str]) -> str:
    if hiring_manager and hiring_manager.strip():
        return "Dear " + hiring_manager.strip() + ","
    return "Dear Hiring Manager,"


# ─────────────────────────────────────────────
# JD REQUIREMENT SNIPPET
# Pulls one real, specific sentence out of the job description to
# directly respond to — the single biggest thing separating a
# generic-sounding cover letter from one that reads like it was
# actually written for this posting.
# ─────────────────────────────────────────────
REQUIREMENT_SIGNAL_WORDS = [
    "experience", "proficien", "strong", "solid", "skilled", "familiar",
    "expertise", "background", "knowledge", "ability to", "comfortable",
]


def _extract_jd_requirement_snippet(job_text: str, max_len: int = 160) -> Optional[str]:
    if not job_text or not job_text.strip():
        return None

    # Split on newlines, or on a period that's followed by whitespace
    # + an uppercase letter (a real sentence boundary) — NOT on every
    # period, which would break apart tech names containing a dot
    # (e.g. "Node.js" -> "Node", "js").
    fragments = re.split(r"(?<=[a-z0-9])\.\s+(?=[A-Z])|\n", job_text)
    for frag in fragments:
        clean = frag.strip(" -•*\t")
        # The regex above only splits on a period followed by more
        # text (whitespace + an uppercase letter) — it deliberately
        # can't tell "Node.js" apart from a real sentence boundary at
        # the very end of the job description, since there's nothing
        # after that final period to check. That left the trailing
        # period attached to the snippet, which then got doubled up
        # ("...AWS..") once the caller wrapped it in its own closing
        # period. Stripping any trailing period here (only if it's
        # not immediately preceded by another letter+dot pattern like
        # ".js"/".NET", so real abbreviations are left alone) fixes it.
        if clean.endswith(".") and not re.search(r"\.[A-Za-z]{1,4}\.$", clean):
            clean = clean[:-1]
        if not clean or len(clean) < 20 or len(clean) > max_len:
            continue
        low = clean.lower()
        if any(sig in low for sig in REQUIREMENT_SIGNAL_WORDS):
            # Skip generic headers like "Requirements:" with nothing after them.
            if clean.rstrip(":").lower() in ("requirements", "qualifications", "preferred qualifications", "responsibilities"):
                continue
            return clean

    return None


def _extract_project_pairs(resume: Dict[str, Any]) -> List[Tuple[str, str]]:
    """
    Returns (project_name, first_detail_bullet) pairs — pairing each
    project's actual name with a real descriptive bullet about it,
    rather than naively taking the first couple of split_bullets()
    chunks, which include the title+tech-stack line itself (no
    action verb, reads awkwardly when dropped into a sentence like
    "I built {chunk}").
    """
    projects_text = resume.get("projects") or ""
    if not isinstance(projects_text, str) or not projects_text.strip():
        return []

    pairs = []
    current_name = None
    seen_names = set()

    for line in projects_text.split("\n"):
        stripped = line.strip()
        if not stripped:
            continue

        title_match = re.match(r"^[•\*]\s+(.+)", stripped)
        if title_match:
            current_name = title_match.group(1).strip()
            continue

        detail_match = re.match(r"^[\-–—]\s+(.+)", stripped)
        if detail_match and current_name and current_name not in seen_names:
            pairs.append((current_name, detail_match.group(1).strip()))
            seen_names.add(current_name)

    return pairs


def _phrase_project_sentence(name: str, bullet: str) -> str:
    """
    Turns a (project name, "Built an X..." bullet) pair into a
    natural sentence — "for my {name} project, I built an X..." —
    rather than double-stacking verbs like "worked on Built an X...".
    Strips the bullet's own trailing period first, since this
    fragment gets embedded inside a larger sentence that adds its
    own closing punctuation.

    Handles gerund-form bullets too (common for "(Ongoing)" projects
    described as "Developing a..." rather than "Built a..."):
    lowercasing "Developing" and prepending bare "I" would produce
    "I developing" — ungrammatical — so a verb ending in "-ing" gets
    "I'm" instead of "I".
    """
    bullet = bullet.rstrip(".").strip()
    words = bullet.split(" ", 1)
    if len(words) == 2 and words[0][:1].isupper():
        verb, rest = words
        verb_lower = verb[0].lower() + verb[1:]
        subject = "I'm" if verb_lower.endswith("ing") else "I"
        return f"for my {name} project, {subject} {verb_lower} {rest}"
    return f"for my {name} project: {bullet}"


def _build_body_paragraphs(
    resume: Dict[str, Any],
    job_text: str,
    company_name: str,
    role: str,
    template: str,
) -> List[str]:
    top_skills = _top_skills(resume, job_text)
    skills_phrase = ", ".join(top_skills) if top_skills else "a strong technical foundation"

    project_pairs = _extract_project_pairs(resume)
    project_sentences = [_phrase_project_sentence(name, bullet) for name, bullet in project_pairs[:2]]

    certifications = split_bullets(resume.get("certifications"))
    cert_phrase = certifications[0][:90] if certifications else None

    education = split_bullets(resume.get("education"))
    education_phrase = None
    if education:
        raw = education[0]
        education_phrase = raw[:100].rsplit(" ", 1)[0] if len(raw) > 100 else raw

    role_phrase = role.strip() if role and role.strip() else "this role"
    company_phrase = company_name.strip() if company_name and company_name.strip() else "your company"
    seed_base = f"{company_phrase}|{role_phrase}|{resume.get('name') or ''}|{template}"

    requirement_snippet = _extract_jd_requirement_snippet(job_text)

    # ── Opening: several real phrasing variants per template, picked
    # deterministically so the same inputs always produce the same
    # letter, but different companies/roles read differently. ──
    OPENINGS = {
        "modern": [
            f"I'm excited to apply for the {role_phrase} position at {company_phrase}. With hands-on experience in {skills_phrase}, I'm confident I can contribute meaningfully to your team.",
            f"I came across the {role_phrase} opening at {company_phrase} and immediately wanted to apply — my background in {skills_phrase} lines up closely with what you're looking for.",
            f"The {role_phrase} role at {company_phrase} caught my attention right away, especially given my hands-on work with {skills_phrase}.",
        ],
        "formal": [
            f"I am writing to formally express my interest in the {role_phrase} position at {company_phrase}. With a background in {skills_phrase}, I believe I would be a valuable addition to your team.",
            f"I am writing to apply for the {role_phrase} position at {company_phrase}, having developed relevant capabilities in {skills_phrase} through my academic and project work.",
        ],
        "startup": [
            f"I'd love to bring my energy and skills in {skills_phrase} to the {role_phrase} role at {company_phrase}. I'm drawn to teams that move fast and build things that matter.",
            f"I want to help {company_phrase} build — the {role_phrase} role is exactly the kind of hands-on challenge I'm looking for, and {skills_phrase} is where I've been spending my time.",
        ],
        "corporate": [
            f"I am pleased to submit my application for the {role_phrase} position at {company_phrase}. My qualifications in {skills_phrase} align well with the requirements of this role.",
            f"I am submitting my candidacy for the {role_phrase} position at {company_phrase}, bringing demonstrated capability in {skills_phrase} developed through focused academic and project work.",
        ],
    }
    opening = _pick(seed_base + "|opening", OPENINGS.get(template, OPENINGS["modern"]))

    # ── Middle: genuinely responds to a real JD sentence when one was
    # found, referencing up to two projects by name with a real
    # descriptive bullet — not always just one truncated fragment. ──
    middle_parts = []
    if requirement_snippet:
        RESPONSE_TO_JD = [
            f"Your posting specifically mentions \"{requirement_snippet}\" — this is an area I've built directly through my project work.",
            f"I noticed the role calls for \"{requirement_snippet}.\" That's exactly the kind of hands-on work reflected in my projects below.",
            f"You've highlighted \"{requirement_snippet}\" as part of this role, which matches closely with what I've focused on in my own work.",
        ]
        middle_parts.append(_pick(seed_base + "|jdresponse", RESPONSE_TO_JD))

    if project_sentences:
        if len(project_sentences) == 1:
            middle_parts.append(f"For example, {project_sentences[0]}, which sharpened my practical experience with {skills_phrase}.")
        else:
            middle_parts.append(
                f"For example, {project_sentences[0]}. Separately, {project_sentences[1]} — together, these sharpened my practical experience with {skills_phrase}."
            )
    else:
        middle_parts.append(f"My academic work has given me practical exposure to {skills_phrase}.")

    if cert_phrase:
        middle_parts.append(f"I've also completed {cert_phrase}, which reinforced this background.")
    elif education_phrase and template in ("corporate", "formal"):
        middle_parts.append(f"This is grounded in my studies, including {education_phrase}.")

    middle = " ".join(middle_parts)

    # ── Closing: variants per template. ──
    CLOSINGS = {
        "modern": [
            f"I'd welcome the chance to discuss how my background fits {company_phrase}'s goals. Thank you for considering my application.",
            f"I'd love the opportunity to talk through how I could contribute at {company_phrase}. Thanks for your time and consideration.",
        ],
        "formal": [
            f"I would welcome the opportunity to discuss how my background aligns with the needs of {company_phrase}. Thank you for your time and consideration.",
            f"I would appreciate the opportunity to further discuss my candidacy for this position at {company_phrase}. Thank you for considering my application.",
        ],
        "startup": [
            f"I'd love to chat about how I could contribute to what {company_phrase} is building. Looking forward to hearing from you.",
            f"Would love to grab time to talk through this further — excited about what {company_phrase} is building.",
        ],
        "corporate": [
            f"I am confident that my skills and dedication would make a meaningful contribution to {company_phrase}, and I look forward to the possibility of an interview.",
            f"I would welcome the chance to further discuss my qualifications for this role at {company_phrase} at your convenience.",
        ],
    }
    closing = _pick(seed_base + "|closing", CLOSINGS.get(template, CLOSINGS["modern"]))

    return [opening, middle, closing]


def generate_cover_letter(
    resume: Dict[str, Any],
    job_text: str = "",
    company_name: str = "",
    role: str = "",
    hiring_manager: str = "",
    template: str = "modern",
) -> Dict[str, Any]:
    """
    Generates the cover letter text (greeting + 3 body paragraphs +
    signoff) using only facts present in the resume/job_text, with
    the requested template's tone. Returns the plain text plus the
    pieces used, so the frontend can show an editable textarea.
    """
    template = (template or "modern").lower()
    if template not in {"modern", "formal", "startup", "corporate"}:
        template = "modern"

    name = resume.get("name") or "Your Name"
    greeting = _greeting(hiring_manager)
    paragraphs = _build_body_paragraphs(resume, job_text, company_name, role, template)

    signoff = "Sincerely," if template in {"formal", "corporate"} else "Best regards,"

    full_text = "\n\n".join([
        date.today().strftime("%B %d, %Y"),
        greeting,
        *paragraphs,
        signoff,
        name,
    ])

    return {
        "template": template,
        "greeting": greeting,
        "paragraphs": paragraphs,
        "signoff": signoff,
        "name": name,
        "full_text": full_text,
    }


def render_cover_letter_pdf(letter_text: str) -> bytes:
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer, pagesize=A4,
        topMargin=25 * mm, bottomMargin=25 * mm,
        leftMargin=25 * mm, rightMargin=25 * mm,
    )
    styles = getSampleStyleSheet()
    body_style = ParagraphStyle(
        name="LetterBody", fontSize=11, leading=17, fontName="Helvetica", spaceAfter=12,
    )

    elements = []
    for block in letter_text.split("\n\n"):
        clean = block.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
        clean = clean.replace("\n", "<br/>")
        elements.append(Paragraph(clean, body_style))
        elements.append(Spacer(1, 4))

    doc.build(elements)
    buffer.seek(0)
    return buffer.read()


def render_cover_letter_docx(letter_text: str) -> bytes:
    document = Document()
    style = document.styles["Normal"]
    style.font.name = "Calibri"
    style.font.size = Pt(11)

    for block in letter_text.split("\n\n"):
        for line in block.split("\n"):
            document.add_paragraph(line)
        document.add_paragraph("")

    buffer = io.BytesIO()
    document.save(buffer)
    buffer.seek(0)
    return buffer.read()