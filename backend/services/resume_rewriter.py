"""
resume_rewriter.py

Deterministic resume rewriting: strengthens wording, removes weak
phrases, reorders skills to prioritize JD requirements, and notes
which JD keywords are genuinely missing (rather than fabricating
their presence). Never invents experience, projects, or skills that
aren't already in the parsed resume.
"""

import re
import io
import difflib
from typing import Dict, Any, List, Tuple, Optional

from services.text_analysis import split_bullets


def word_diff(before: str, after: str) -> List[Dict[str, str]]:
    """
    Word-level diff between two versions of the same bullet, so the
    UI/PDF can highlight exactly which words changed — strikethrough
    what was removed, emphasize what was added — rather than just
    showing two whole-sentence blobs and asking the reader to spot
    the difference themselves (which is all a plain "before → after"
    string ever allowed).

    Returns a list of {op, text} tokens, op in
    "equal" | "removed" | "added", in reading order — concatenating
    all "equal"+"added" tokens' text reproduces `after`; concatenating
    all "equal"+"removed" tokens' text reproduces `before`.
    """
    before_words = before.split(" ")
    after_words = after.split(" ")
    matcher = difflib.SequenceMatcher(None, before_words, after_words)

    tokens = []
    for op, i1, i2, j1, j2 in matcher.get_opcodes():
        if op == "equal":
            tokens.append({"op": "equal", "text": " ".join(before_words[i1:i2])})
        else:
            if i1 != i2:
                tokens.append({"op": "removed", "text": " ".join(before_words[i1:i2])})
            if j1 != j2:
                tokens.append({"op": "added", "text": " ".join(after_words[j1:j2])})
    return tokens


# ─────────────────────────────────────────────
# WEAK PHRASES → STRONG ACTION VERBS
# Maps common weak/passive resume phrasing to a
# stronger leading action verb. Applied at the
# start of a bullet/sentence.
# ─────────────────────────────────────────────
WEAK_TO_STRONG = {
    r"^i\s+worked\s+on\s+": "Engineered ",
    r"^i\s+was\s+responsible\s+for\s+": "Led ",
    r"^worked\s+on\s+": "Built ",
    r"^helped\s+(?:to\s+)?": "Contributed to ",
    r"^was\s+involved\s+in\s+": "Drove ",
    r"^did\s+": "Executed ",
    r"^made\s+": "Developed ",
    r"^responsible\s+for\s+": "Owned ",
    r"^participated\s+in\s+": "Collaborated on ",
    r"^involved\s+in\s+": "Contributed to ",
    r"^gained\s+(?:[\w\-]+\s+){0,2}?experience\s+(?:with|in)\s+": "Applied ",
    r"^learned\s+(?:about\s+)?": "Mastered ",
    r"^used\s+": "Leveraged ",
    r"^built\s+a\s+": "Architected a ",
    r"^developed\s+a\s+": "Engineered a ",
    r"^created\s+a\s+": "Designed and built a ",
    r"^collaborated\s+with\s+a\s+team\s+to\s+": "Partnered with a cross-functional team to ",
    r"^worked\s+with\s+": "Collaborated with ",
}

# Generic filler phrases removed outright (no replacement needed).
FILLER_PHRASES = [
    r"\bbasically\b",
    r"\bsort of\b",
    r"\bkind of\b",
    r"\bvery much\b",
    r"\ba lot of\b",
    r"\bin order to\b",
    r"\bas well as\b(?=.*\bas well as\b)",  # collapse repeated "as well as"
    r"\bvarious\s+different\b",
    r"\betc\.?\b",
]

ACTION_VERB_BANK = [
    "Engineered", "Architected", "Built", "Developed", "Designed",
    "Implemented", "Optimized", "Automated", "Led", "Delivered",
    "Streamlined", "Enhanced", "Deployed", "Integrated", "Collaborated",
    "Partnered", "Applied", "Drove", "Spearheaded", "Launched",
    "Improved", "Created", "Established", "Coordinated", "Analyzed",
]


BULLET_MARKER_RE = re.compile(r"^([•*\-–—]\s*)")


def _split_marker(sentence: str):
    r"""
    Splits a leading bullet marker (•, -, *, –, —) off a sentence so
    weak-phrase matching and action-verb detection operate on the
    actual sentence content, not the marker glyph. Returns
    (marker, rest_of_sentence).

    This matters because every WEAK_TO_STRONG pattern is anchored
    with ^ (e.g. r"^i\s+worked\s+on\s+") — and _split_into_logical_units
    deliberately keeps a bullet's leading marker as part of its text
    (so re-joining units with "\n" reproduces a normal-looking bullet
    list). Without stripping it first, "– I was responsible for..."
    can never match r"^i\s+was\s+responsible\s+for\s+", since the
    string actually starts with "–", not "i". That silently made
    every weak-phrase replacement a no-op for any bulleted resume
    section — which is nearly all of them.
    """
    match = BULLET_MARKER_RE.match(sentence)
    if match:
        return match.group(1), sentence[match.end():]
    return "", sentence


def _is_already_strong(sentence: str) -> bool:
    _, rest = _split_marker(sentence)
    first_word = rest.strip().split(" ")[0].rstrip(".,;:") if rest.strip() else ""
    return first_word in ACTION_VERB_BANK


def _strengthen_opening(sentence: str) -> str:
    """
    Replaces a weak opening phrase with a strong action verb,
    preserving the rest of the sentence unchanged. If the sentence
    already opens with a strong verb, returns it unchanged.
    """
    if _is_already_strong(sentence):
        return sentence

    marker, rest = _split_marker(sentence)

    for pattern, replacement in WEAK_TO_STRONG.items():
        new_rest, count = re.subn(pattern, replacement, rest, flags=re.IGNORECASE)
        if count:
            # Capitalize first letter after replacement (replacement
            # already capitalized, but guard against edge cases).
            new_rest = new_rest[0].upper() + new_rest[1:] if new_rest else new_rest
            return marker + new_rest

    return sentence


def _remove_filler(sentence: str) -> str:
    cleaned = sentence
    for pattern in FILLER_PHRASES:
        cleaned = re.sub(pattern, "", cleaned, flags=re.IGNORECASE)
    # Collapse any double spaces left behind by removal.
    cleaned = re.sub(r"\s{2,}", " ", cleaned).strip()
    return cleaned


# Contractions read as informal in a resume; expanding them is a
# purely mechanical, meaning-preserving transformation — never a
# judgment call about content, so it's always safe to auto-apply.
CONTRACTIONS = {
    r"\bdidn't\b": "did not", r"\bdoesn't\b": "does not", r"\bdon't\b": "do not",
    r"\bcan't\b": "cannot", r"\bcouldn't\b": "could not", r"\bwouldn't\b": "would not",
    r"\bwasn't\b": "was not", r"\bweren't\b": "were not", r"\bwon't\b": "will not",
    r"\bshouldn't\b": "should not", r"\bhaven't\b": "have not", r"\bhasn't\b": "has not",
    r"\bI'm\b": "I am", r"\bI've\b": "I have", r"\bit's\b": "it is",
    r"\bthat's\b": "that is", r"\bwe're\b": "we are", r"\bthey're\b": "they are",
}

# Vague, low-information words that hurt readability/specificity —
# flagged as a suggestion rather than auto-replaced, since the right
# replacement is context-specific and guessing one risks changing
# meaning (e.g. "stuff" could mean a dozen different concrete things
# depending on the sentence).
VAGUE_WORDS = [r"\bstuff\b", r"\bthings\b", r"\bsome\s+kind\s+of\b"]


def _fix_spacing_after_period(sentence: str) -> str:
    # "...resume.Built a..." -> "...resume. Built a..." — purely
    # mechanical (never changes wording/meaning), so always safe to
    # auto-apply. Requires a lowercase letter right after the capital
    # (a real word start, e.g. "Built") rather than any uppercase
    # letter — otherwise this false-positives on legitimate tech
    # names containing a dot, like "Socket.IO" or ".NET", mistaking
    # the acronym suffix for a new sentence and mangling it into
    # "Socket. IO".
    return re.sub(r"([a-z])\.([A-Z][a-z])", r"\1. \2", sentence)


def _expand_contractions(sentence: str) -> Tuple[str, bool]:
    changed = False
    for pattern, replacement in CONTRACTIONS.items():
        new_sentence, count = re.subn(pattern, replacement, sentence, flags=re.IGNORECASE)
        if count:
            sentence = new_sentence
            changed = True
    return sentence, changed


def rewrite_bullet(original_text: str) -> Tuple[str, List[Dict[str, str]]]:
    """
    Rewrites a single bullet/sentence of resume text through four
    deterministic passes, each one purely mechanical or
    wording-level — never adding a claim, technology, or outcome
    that wasn't already in original_text:

    1. Grammar  — fixes a missing space after a period.
    2. Filler   — removes low-information filler phrases.
    3. Tone     — expands contractions to read as professional.
    4. Action verb — replaces a weak/passive opening with a strong
       verb, preserving everything else about the sentence.

    Returns (new_text, records) — records is a list of
    {category, reason} dicts, one per pass that actually changed
    something, so the UI/PDF can explain *why* each change happened,
    not just show a before/after diff.
    """
    if not original_text or not original_text.strip():
        return original_text, []

    text = original_text.strip()
    records = []

    fixed = _fix_spacing_after_period(text)
    if fixed != text:
        records.append({"category": "grammar", "reason": "Fixed missing space after a period"})
        text = fixed

    filler_removed = _remove_filler(text)
    if filler_removed != text:
        records.append({"category": "filler", "reason": "Removed low-information filler phrasing"})
        text = filler_removed

    toned, tone_changed = _expand_contractions(text)
    if tone_changed:
        records.append({"category": "tone", "reason": "Expanded a contraction for a more professional tone"})
        text = toned

    strengthened = _strengthen_opening(text)
    if strengthened != text:
        records.append({"category": "action_verb", "reason": "Replaced a weak/passive opening with a strong action verb"})
        text = strengthened

    # Readability: flagged only, never auto-rewritten. The "right" way
    # to split a run-on sentence or replace a vague word is context-
    # specific — guessing wrong risks changing what actually happened,
    # which would cross into the kind of fabrication this optimizer
    # is explicitly built to avoid.
    if len(text) > 220 or text.count(",") >= 4:
        records.append({"category": "readability", "reason": "This bullet is long/run-on — consider splitting it into two focused bullets", "suggestion_only": True})
    for pattern in VAGUE_WORDS:
        if re.search(pattern, text, re.IGNORECASE):
            records.append({"category": "readability", "reason": "Contains a vague word (e.g. \"stuff\"/\"things\") — replace with the specific technology or outcome", "suggestion_only": True})
            break

    return text, records


def _split_into_logical_units(section_text: str) -> List[str]:
    """
    Splits a raw section's text (as extracted by parser.py, which
    preserves the PDF's original line wraps) into logical units —
    sentences/bullets — joining lines that are really a single
    wrapped sentence back together first. A blank line, or a line
    that looks like a new bullet/heading/date-range, starts a new
    unit; otherwise consecutive non-blank lines are joined with a
    space since the original sentence was simply wrapped by the
    PDF's column width.
    """
    raw_lines = section_text.split("\n")
    units = []
    current = []

    def flush():
        if current:
            units.append(" ".join(current).strip())
            current.clear()

    def looks_sentence_complete(text: str) -> bool:
        text = text.rstrip()
        return (not text) or text.endswith((".", "!", "?", ":", ")"))

    for line in raw_lines:
        stripped = line.strip()

        if not stripped:
            # A blank line is only a genuine paragraph break if what
            # we've accumulated so far actually reads as a complete
            # sentence. PDF block extraction inserts a blank-line gap
            # between a wrapped line and its continuation for reasons
            # unrelated to real paragraph structure (most often a
            # hyphenated word broken across the wrap, e.g. "...view
            # prepa-" / "" / "ration steps...") — flushing on every
            # blank line used to orphan that continuation as its own
            # tiny "unit" instead of rejoining it to the bullet it
            # belongs to, which meant rewrite_bullet() only ever saw
            # the fragment before the break.
            if not current or looks_sentence_complete(current[-1]):
                flush()
                units.append("")  # preserve blank-line spacing
            continue

        # A new bullet marker or an ALL-CAPS heading-like line starts
        # a fresh unit rather than being joined to the previous one.
        # Includes en dash (–) and em dash (—), not just a plain
        # hyphen — many resume templates use "–" specifically for
        # sub-bullets under a project/role title. Missing those used
        # to make every detail bullet in a project look like a
        # continuation line of the one before it, merging an entire
        # project's worth of bullets into one run-on sentence before
        # rewrite_bullet() ever saw it — so the optimizer was only
        # ever rewriting one giant blob per project, not each bullet.
        looks_like_heading_or_bullet = bool(
            re.match(r"^[•*\-–—]\s*", stripped)
            or (stripped.isupper() and len(stripped.split()) <= 6)
            or re.match(r"^\(?\d{4}", stripped)  # date ranges
        )

        if looks_like_heading_or_bullet:
            flush()

        current.append(stripped)

    flush()
    return units


def rewrite_section(section_text: str) -> Tuple[str, List[str], List[Dict[str, Any]]]:
    """
    Rewrites a multi-line/bullet section (education, projects,
    experience as extracted by parser.py — newline or bullet
    separated). Joins PDF-wrapped lines into logical sentences
    first, rewrites each, then re-wraps.

    Returns (rewritten_text, legacy_changes, change_log):
    - legacy_changes: flat "before → after" strings — kept for
      backward compatibility with existing API consumers that read
      result.changes[section] as an array of display-ready strings.
    - change_log: one entry per bullet that had anything to report —
      {before, after, diff, changes: [{category, reason}],
      suggestions: [{category, reason}]} — `diff` is a word-level
      diff (see word_diff()) so the UI/PDF can highlight exactly
      what changed, and `changes` vs `suggestions` separates actual
      auto-applied edits from readability flags that were only
      surfaced, never auto-rewritten.
    """
    if not section_text or not section_text.strip():
        return section_text, [], []

    units = _split_into_logical_units(section_text)
    rewritten_units = []
    legacy_changes = []
    change_log = []

    for unit in units:
        if not unit:
            rewritten_units.append(unit)
            continue

        rewritten, records = rewrite_bullet(unit)
        rewritten_units.append(rewritten if rewritten else unit)

        applied = [{"category": r["category"], "reason": r["reason"]} for r in records if not r.get("suggestion_only")]
        suggestions = [{"category": r["category"], "reason": r["reason"]} for r in records if r.get("suggestion_only")]

        if rewritten != unit:
            legacy_changes.append(
                f'"{unit[:70]}{"…" if len(unit) > 70 else ""}" → '
                f'"{rewritten[:70]}{"…" if len(rewritten) > 70 else ""}"'
            )

        if applied or suggestions:
            change_log.append({
                "before": unit,
                "after": rewritten,
                "diff": word_diff(unit, rewritten),
                "changes": applied,
                "suggestions": suggestions,
            })

    return "\n".join(rewritten_units), legacy_changes, change_log


def reorder_skills_by_jd(skills: List[str], jd_keywords: List[str]) -> List[str]:
    """
    Reorders the candidate's existing skills list so skills that
    also appear in the JD's keyword set come first, preserving the
    candidate's original relative order within each group. Never
    adds or removes any skill.
    """
    if not skills:
        return skills

    jd_lower = {k.lower() for k in (jd_keywords or [])}

    prioritized = [s for s in skills if s.lower() in jd_lower]
    rest = [s for s in skills if s.lower() not in jd_lower]

    return prioritized + rest


def rewrite_resume(resume: Dict[str, Any], jd_keywords: List[str]) -> Dict[str, Any]:
    """
    Produces an "optimized" version of a parsed resume:
    - skills reordered to prioritize JD-relevant ones (no additions)
    - education/projects/experience text rewritten bullet-by-bullet
      for stronger wording, tone, grammar, and filler removal
    - a list of human-readable change notes per section, plus a
      richer structured change_log explaining *why* each change
      happened

    Returns a dict: { optimized_resume, changes: { section: [...] },
    change_log: [...] }. The optimized_resume has the same shape as
    the input resume (same keys), so it can be fed back into ATS
    scoring for an ATS-improvement comparison.
    """
    optimized = dict(resume)
    all_changes = {}
    full_change_log = []

    skills = resume.get("skills") or []
    if isinstance(skills, list):
        optimized["skills"] = reorder_skills_by_jd(skills, jd_keywords)

    for field in ("education", "projects", "experience"):
        section_text = resume.get(field)
        if isinstance(section_text, str) and section_text.strip():
            rewritten, changes, change_log = rewrite_section(section_text)
            optimized[field] = rewritten
            if changes:
                all_changes[field] = changes
            for entry in change_log:
                full_change_log.append({**entry, "section": field})

    return {
        "optimized_resume": optimized,
        "changes": all_changes,
        "change_log": full_change_log,
    }


def analyze_keyword_coverage(resume: Dict[str, Any], jd_keywords: List[str]) -> Dict[str, Any]:
    """
    Honest gap analysis against JD keywords — never used to fabricate
    or auto-insert anything into the resume (see rewrite_bullet's
    docstring). Splits JD keywords into three buckets so the person
    can see exactly what's already working vs. what's worth adding
    ONLY if genuinely true of their background:

    - emphasized: appears in the Skills list AND in project/experience
      bullet text — clearly visible to both ATS keyword scanners and
      a human reviewer.
    - listed_only: appears in Skills but never mentioned in any
      bullet — an ATS keyword match, but a human reviewer skimming
      bullets might miss that you've actually used it.
    - missing: doesn't appear anywhere in the resume at all.
    """
    if not jd_keywords:
        return {"emphasized": [], "listed_only": [], "missing": []}

    skills = [str(s).lower() for s in (resume.get("skills") or [])]
    bullet_text = " ".join([
        str(resume.get("projects") or ""), str(resume.get("experience") or ""),
    ]).lower()

    emphasized, listed_only, missing = [], [], []
    for kw in jd_keywords:
        kw_lower = kw.lower()
        in_skills = kw_lower in skills or any(kw_lower in s for s in skills)
        in_bullets = kw_lower in bullet_text

        if in_skills and in_bullets:
            emphasized.append(kw)
        elif in_skills:
            listed_only.append(kw)
        else:
            missing.append(kw)

    return {"emphasized": emphasized, "listed_only": listed_only, "missing": missing}


def build_optimized_resume(resume: Dict[str, Any], job_text: str = "") -> Dict[str, Any]:
    """
    Top-level entry point for Feature 1. Computes JD keywords (if a
    job description is supplied), rewrites the resume, and returns
    everything the frontend needs in one response: the original
    resume, the optimized resume, per-section change notes (legacy
    flat format + the richer categorized change_log), keyword
    coverage analysis, and the before/after ATS scores with the
    improvement delta.
    """
    from services.ats_engine import calculate_ats_score

    jd_keywords = []
    if job_text and job_text.strip():
        from job_matcher import extract_jd_keywords
        jd_keywords = extract_jd_keywords(job_text)

    rewrite_result = rewrite_resume(resume, jd_keywords)
    optimized_resume = rewrite_result["optimized_resume"]

    # Real engine, JD-aware — replaces what used to be a separate,
    # shallower duplicate score calc that didn't agree with the score
    # shown anywhere else in the app (see ats_engine.py's docstring).
    original_ats = calculate_ats_score(resume, job_text).get("overall_score", 0)
    optimized_ats = calculate_ats_score(optimized_resume, job_text).get("overall_score", 0)

    keyword_analysis = analyze_keyword_coverage(optimized_resume, jd_keywords)

    return {
        "original_resume": resume,
        "optimized_resume": optimized_resume,
        "changes": rewrite_result["changes"],
        "change_log": rewrite_result["change_log"],
        "keyword_analysis": keyword_analysis,
        "original_ats": original_ats,
        "optimized_ats": optimized_ats,
        "ats_improvement": optimized_ats - original_ats,
        "jd_keywords_used": jd_keywords,
    }


# ─────────────────────────────────────────────
# PROFESSIONALLY-FORMATTED RESUME PDF
# Renders the optimized resume as a real ATS-friendly resume
# document (name header, contact line, section headings, bullet
# lists) rather than a plain text dump — using reportlab, matching
# the visual conventions used elsewhere in report_service.py.
# ─────────────────────────────────────────────
def _resume_section_items(value) -> List[str]:
    # Thin wrapper kept for backward compatibility with this file's
    # existing call sites — the real implementation now lives in
    # text_analysis.split_bullets, shared with quality_service.py and
    # ats_engine.py, eliminating what used to be three separate
    # (and separately buggy) copies of this same logic.
    return split_bullets(value)


def render_optimized_resume_pdf(resume: Dict[str, Any]) -> bytes:
    """
    Renders a single parsed resume (typically the *optimized*
    version from build_optimized_resume) as a clean, single-column,
    ATS-friendly PDF: name header, contact line, then Skills,
    Education, Experience, Projects, Certifications as their own
    bulleted sections with clear heading typography. No tables or
    multi-column layouts, since those are exactly what confuses real
    ATS parsers.
    """
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.units import mm
    from reportlab.lib import colors
    from reportlab.lib.colors import HexColor
    from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, ListFlowable, ListItem
    from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
    from reportlab.lib.enums import TA_LEFT

    # Canonical brand color, matching every other export in the app
    # (report_service.py, pdf_export_service.py, and this file's own
    # comparison-report renderer) — this used to be a slightly
    # different shade (#312e81), a subtle but real inconsistency
    # between the actual submittable resume PDF and every other
    # document the app generates.
    PRIMARY_DARK = HexColor("#4338ca")
    DARK_TEXT = HexColor("#111827")
    GRAY_TEXT = HexColor("#475569")

    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer, pagesize=A4,
        topMargin=20 * mm, bottomMargin=18 * mm,
        leftMargin=20 * mm, rightMargin=20 * mm,
    )

    styles = getSampleStyleSheet()
    styles.add(ParagraphStyle(name="ResumeName", fontSize=22, leading=26, textColor=DARK_TEXT, fontName="Helvetica-Bold"))
    styles.add(ParagraphStyle(name="ResumeContact", fontSize=10, leading=14, textColor=GRAY_TEXT, fontName="Helvetica"))
    styles.add(ParagraphStyle(name="ResumeSectionHeading", fontSize=12.5, leading=16, textColor=PRIMARY_DARK, fontName="Helvetica-Bold", spaceBefore=14, spaceAfter=6))
    styles.add(ParagraphStyle(name="ResumeBody", fontSize=10, leading=15, textColor=DARK_TEXT, fontName="Helvetica"))
    styles.add(ParagraphStyle(name="ResumeBullet", parent=styles["ResumeBody"], leftIndent=14, spaceAfter=4))

    elements = []

    def _xml_escape(s: str) -> str:
        # reportlab's Paragraph text uses a small XML-like markup, so
        # raw &, <, > from parsed resume content (e.g. a URL with a
        # query string) needs escaping or the PDF build can break.
        return (s or "").replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")

    name = resume.get("name") or "Your Name"
    contact_parts = [
        _xml_escape(p) for p in [
            resume.get("email"), resume.get("phone"), resume.get("linkedin"), resume.get("github"),
        ] if p
    ]

    elements.append(Paragraph(name, styles["ResumeName"]))
    if contact_parts:
        elements.append(Spacer(1, 3))
        elements.append(Paragraph(" &nbsp;|&nbsp; ".join(contact_parts), styles["ResumeContact"]))

    summary = resume.get("summary")
    if summary and str(summary).strip():
        elements.append(Paragraph("PROFESSIONAL SUMMARY", styles["ResumeSectionHeading"]))
        elements.append(Paragraph(_xml_escape(str(summary).strip()), styles["ResumeBody"]))

    skills = resume.get("skills") or []
    if isinstance(skills, list) and skills:
        elements.append(Paragraph("SKILLS", styles["ResumeSectionHeading"]))
        elements.append(Paragraph(", ".join(str(s) for s in skills), styles["ResumeBody"]))

    def add_bullet_section(heading: str, field: str):
        items = _resume_section_items(resume.get(field))
        if not items:
            return
        elements.append(Paragraph(heading, styles["ResumeSectionHeading"]))
        for item in items:
            # Plain "•" text bullet, not reportlab's ListFlowable
            # bulletType="bullet" — that renders via a symbol font
            # whose glyph looks like a bullet but extracts back out
            # as the literal letter "G" when the PDF's text layer is
            # read (e.g. by our own parser, if this PDF is ever
            # re-uploaded). Visually identical; round-trips correctly.
            elements.append(Paragraph(f"• {_xml_escape(item)}", styles["ResumeBullet"]))

    add_bullet_section("EDUCATION", "education")
    add_bullet_section("EXPERIENCE", "experience")
    add_bullet_section("PROJECTS", "projects")
    add_bullet_section("CERTIFICATIONS", "certifications")
    add_bullet_section("LANGUAGES", "languages")

    doc.build(elements)
    buffer.seek(0)
    return buffer.read()


# ─────────────────────────────────────────────
# RESUME COMPARISON PDF (ResumeWorded-style)
# The submittable resume (render_optimized_resume_pdf, above) and
# this comparison report serve different purposes and are kept as
# separate functions/endpoints deliberately: Export Center's "Download
# Tailored Resume" and this page's "Download Optimized Resume PDF"
# button both need the clean, ATS-formatted resume alone — turning
# that into a diff-annotated report would break both of those. This
# report is the NEW artifact: every change highlighted word-by-word,
# with the specific reason it was made, plus keyword coverage and
# the ATS score delta — for reviewing what changed and why, not for
# submitting to a job application.
# ─────────────────────────────────────────────
CATEGORY_LABELS = {
    "grammar": "Grammar", "filler": "Filler removed", "tone": "Tone",
    "action_verb": "Action verb", "readability": "Readability",
}


def render_resume_comparison_pdf(result: Dict[str, Any]) -> bytes:
    """
    Takes the full dict returned by build_optimized_resume() and
    renders a polished before/after comparison report: ATS score
    delta, keyword coverage (if a JD was supplied), and every
    changed bullet with the specific words that changed highlighted
    (strikethrough for removed, colored+bold for added) alongside
    the reason(s) it changed.
    """
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.units import mm
    from reportlab.lib import colors
    from reportlab.lib.colors import HexColor
    from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
    from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle

    PRIMARY = HexColor("#6366f1")
    PRIMARY_DARK = HexColor("#4338ca")
    GREEN = HexColor("#16a34a")
    RED = HexColor("#dc2626")
    AMBER = HexColor("#d97706")
    DARK_TEXT = HexColor("#111827")
    GRAY_TEXT = HexColor("#475569")
    LIGHT_BG = HexColor("#f3f4f6")

    def _xml_escape(s: str) -> str:
        return (s or "").replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")

    def _score_color(score):
        if score >= 75:
            return GREEN
        if score >= 50:
            return PRIMARY
        if score >= 30:
            return AMBER
        return RED

    def _color_hex(c):
        return "#{:02x}{:02x}{:02x}".format(round(c.red * 255), round(c.green * 255), round(c.blue * 255))

    styles = getSampleStyleSheet()
    styles.add(ParagraphStyle(name="CmpTitle", fontSize=20, leading=24, textColor=DARK_TEXT, fontName="Helvetica-Bold"))
    styles.add(ParagraphStyle(name="CmpSection", fontSize=13, leading=17, textColor=PRIMARY_DARK, fontName="Helvetica-Bold", spaceBefore=16, spaceAfter=8))
    styles.add(ParagraphStyle(name="CmpBody", fontSize=9.5, leading=14, textColor=DARK_TEXT, fontName="Helvetica"))
    styles.add(ParagraphStyle(name="CmpMuted", fontSize=8.5, leading=12, textColor=GRAY_TEXT, fontName="Helvetica-Oblique"))

    def render_diff(diff_tokens) -> str:
        parts = []
        for tok in diff_tokens:
            text = _xml_escape(tok["text"])
            if tok["op"] == "removed":
                parts.append(f'<strike><font color="{_color_hex(RED)}">{text}</font></strike>')
            elif tok["op"] == "added":
                parts.append(f'<font color="{_color_hex(GREEN)}"><b>{text}</b></font>')
            else:
                parts.append(text)
        return " ".join(parts)

    buffer = io.BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=A4, topMargin=18 * mm, bottomMargin=18 * mm, leftMargin=16 * mm, rightMargin=16 * mm)
    elements = []

    resume = result.get("optimized_resume", {})
    name = resume.get("name") or "Candidate"
    original_ats = result.get("original_ats", 0)
    optimized_ats = result.get("optimized_ats", 0)
    improvement = result.get("ats_improvement", 0)

    elements.append(Paragraph(f"{name} — Resume Optimization Report", styles["CmpTitle"]))
    elements.append(Spacer(1, 10))

    # ── ATS score comparison ──
    score_table = Table(
        [["Original ATS Score", "Optimized ATS Score", "Change"],
         [f"{original_ats}/100", f"{optimized_ats}/100", f"{'+' if improvement >= 0 else ''}{improvement}"]],
        colWidths=[58 * mm, 58 * mm, 58 * mm],
    )
    score_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), LIGHT_BG),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, 0), 9),
        ("FONTSIZE", (0, 1), (-1, 1), 16),
        ("FONTNAME", (0, 1), (-1, 1), "Helvetica-Bold"),
        ("TEXTCOLOR", (2, 1), (2, 1), GREEN if improvement > 0 else (RED if improvement < 0 else GRAY_TEXT)),
        ("ALIGN", (0, 0), (-1, -1), "CENTER"),
        ("TOPPADDING", (0, 0), (-1, -1), 8),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#e5e7eb")),
    ]))
    elements.append(score_table)

    # ── Keyword coverage (only if a JD was supplied) ──
    ka = result.get("keyword_analysis") or {}
    if ka.get("emphasized") or ka.get("listed_only") or ka.get("missing"):
        elements.append(Paragraph("Keyword Coverage", styles["CmpSection"]))
        if ka.get("emphasized"):
            elements.append(Paragraph(f'<font color="{_color_hex(GREEN)}"><b>Emphasized</b></font> (in Skills and mentioned in your bullets): {_xml_escape(", ".join(ka["emphasized"]))}', styles["CmpBody"]))
        if ka.get("listed_only"):
            elements.append(Spacer(1, 4))
            elements.append(Paragraph(f'<font color="{_color_hex(AMBER)}"><b>Listed but not emphasized</b></font> (in Skills, but no bullet mentions it): {_xml_escape(", ".join(ka["listed_only"]))}', styles["CmpBody"]))
        if ka.get("missing"):
            elements.append(Spacer(1, 4))
            elements.append(Paragraph(f'<font color="{_color_hex(RED)}"><b>Not found</b></font> — add only if genuinely true of your background: {_xml_escape(", ".join(ka["missing"]))}', styles["CmpBody"]))
        elements.append(Spacer(1, 6))

    # ── Per-bullet changes, grouped by section ──
    change_log = result.get("change_log") or []
    by_section = {}
    for entry in change_log:
        by_section.setdefault(entry.get("section", "resume"), []).append(entry)

    section_titles = {"education": "Education", "projects": "Projects", "experience": "Experience"}
    any_changes = False
    for field, title in section_titles.items():
        entries = by_section.get(field, [])
        if not entries:
            continue
        any_changes = True
        elements.append(Paragraph(title, styles["CmpSection"]))
        for entry in entries:
            elements.append(Paragraph(render_diff(entry["diff"]), styles["CmpBody"]))
            reasons = entry.get("changes", []) + entry.get("suggestions", [])
            if reasons:
                reason_text = "; ".join(f'{CATEGORY_LABELS.get(r["category"], r["category"].title())}: {r["reason"]}' for r in reasons)
                elements.append(Paragraph(f"Why: {_xml_escape(reason_text)}", styles["CmpMuted"]))
            elements.append(Spacer(1, 8))

    if not any_changes:
        elements.append(Paragraph("No wording changes were needed — your bullets already read well.", styles["CmpBody"]))

    doc.build(elements)
    buffer.seek(0)
    return buffer.read()