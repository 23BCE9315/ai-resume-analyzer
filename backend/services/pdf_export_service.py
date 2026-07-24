"""
pdf_export_service.py

The three standalone PDF export generators that ExportCenterPage.jsx
previously listed as "Not built yet": Interview Questions, Learning
Roadmap, and Company Readiness. (The fourth previously-unavailable
export, Cover Letter, didn't need a new generator — it already had
render_cover_letter_pdf in cover_letter_service.py; it just needed a
combined generate+download endpoint, added in main.py.)

Built with reportlab, matching the visual language already
established in report_service.py (same header bar, color palette,
and section styling) so every exported PDF in the app looks like
part of one product.
"""

import io
from typing import Dict, Any, List, Optional

from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib import colors
from reportlab.lib.colors import HexColor
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle,
)
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_LEFT


PRIMARY = HexColor("#6366f1")
PRIMARY_DARK = HexColor("#4338ca")
ACCENT = HexColor("#8b5cf6")
GREEN = HexColor("#16a34a")
RED = HexColor("#dc2626")
AMBER = HexColor("#d97706")
DARK_TEXT = HexColor("#111827")
GRAY_TEXT = HexColor("#475569")
LIGHT_BG = HexColor("#f3f4f6")

CATEGORY_LABELS = {
    "technical": "Technical Questions",
    "project": "Project Questions",
    "behavioral": "Behavioral Questions",
    "hr": "HR Questions",
    "company": "Role/JD-Specific Questions",
    "coding": "Coding Questions",
    "system_design": "System Design Questions",
}

DIFFICULTY_COLORS = {
    "Easy": GREEN,
    "Medium": AMBER,
    "Hard": RED,
}


def _build_styles():
    styles = getSampleStyleSheet()
    styles.add(ParagraphStyle(
        name="ExpTitle", fontSize=24, leading=28, textColor=colors.white,
        fontName="Helvetica-Bold", alignment=TA_LEFT,
    ))
    styles.add(ParagraphStyle(
        name="ExpSubtitle", fontSize=11, leading=15, textColor=colors.white,
        fontName="Helvetica", alignment=TA_LEFT,
    ))
    styles.add(ParagraphStyle(
        name="ExpSection", fontSize=14, leading=18, textColor=PRIMARY_DARK,
        fontName="Helvetica-Bold", spaceBefore=16, spaceAfter=8,
    ))
    styles.add(ParagraphStyle(
        name="ExpBody", fontSize=10, leading=15, textColor=DARK_TEXT,
        fontName="Helvetica",
    ))
    styles.add(ParagraphStyle(
        name="ExpMuted", fontSize=9, leading=13, textColor=GRAY_TEXT,
        fontName="Helvetica",
    ))
    styles.add(ParagraphStyle(
        name="ExpQuestion", fontSize=10.5, leading=15, textColor=DARK_TEXT,
        fontName="Helvetica-Bold", spaceBefore=8,
    ))
    return styles


def _make_header_bar(title: str):
    def _header_bar(canvas, doc):
        canvas.saveState()
        canvas.setFillColor(PRIMARY)
        canvas.rect(0, A4[1] - 18 * mm, A4[0], 18 * mm, fill=1, stroke=0)
        canvas.setFillColor(colors.white)
        canvas.setFont("Helvetica-Bold", 10)
        canvas.drawString(15 * mm, A4[1] - 12 * mm, f"AI Placement Assistant — {title}")
        canvas.setFont("Helvetica", 8)
        canvas.drawRightString(A4[0] - 15 * mm, 10 * mm, f"Page {doc.page}")
        canvas.restoreState()
    return _header_bar


def _new_doc():
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer, pagesize=A4,
        topMargin=24 * mm, bottomMargin=18 * mm,
        leftMargin=15 * mm, rightMargin=15 * mm,
    )
    return buffer, doc


def _color_hex(color) -> str:
    r = round(color.red * 255)
    g = round(color.green * 255)
    b = round(color.blue * 255)
    return "#{:02x}{:02x}{:02x}".format(r, g, b)


def _candidate_header(elements, styles, resume: Dict[str, Any], subtitle: str):
    name = resume.get("name") or "Candidate"
    elements.append(Paragraph(name, styles["ExpTitle"]))
    elements.append(Spacer(1, 4))
    elements.append(Paragraph(subtitle, styles["ExpSubtitle"]))
    elements.append(Spacer(1, 14))


# ─────────────────────────────────────────────
# Interview Questions PDF
# ─────────────────────────────────────────────
def render_interview_questions_pdf(
    resume: Dict[str, Any],
    questions: Dict[str, List[Dict[str, Any]]],
    job_text: str = "",
) -> bytes:
    buffer, doc = _new_doc()
    styles = _build_styles()
    elements = []

    subtitle = "Personalized Interview Question Set"
    if job_text and job_text.strip():
        subtitle += " (tailored to the supplied job description)"
    _candidate_header(elements, styles, resume, subtitle)

    total = sum(len(v) for v in questions.values())
    elements.append(Paragraph(f"{total} questions across {len(questions)} categories", styles["ExpMuted"]))
    elements.append(Spacer(1, 8))

    for category, items in questions.items():
        if not items:
            continue
        elements.append(Paragraph(CATEGORY_LABELS.get(category, category.title()), styles["ExpSection"]))
        for i, item in enumerate(items, 1):
            difficulty = item.get("difficulty", "Medium")
            diff_color = _color_hex(DIFFICULTY_COLORS.get(difficulty, PRIMARY))
            elements.append(Paragraph(
                f'{i}. {item.get("question", "")} '
                f'<font size="8" color="{diff_color}">[{difficulty}]</font>',
                styles["ExpQuestion"],
            ))
            if item.get("ideal_answer"):
                elements.append(Paragraph(f'<i>Expected answer:</i> {item["ideal_answer"]}', styles["ExpBody"]))
            if item.get("common_mistakes"):
                elements.append(Paragraph(f'<i>Common mistakes:</i> {item["common_mistakes"]}', styles["ExpBody"]))
            if item.get("preparation_tips"):
                elements.append(Paragraph(f'<i>Preparation tip:</i> {item["preparation_tips"]}', styles["ExpBody"]))
            elements.append(Spacer(1, 4))
        elements.append(Spacer(1, 8))

    doc.build(elements, onFirstPage=_make_header_bar("Interview Questions"), onLaterPages=_make_header_bar("Interview Questions"))
    buffer.seek(0)
    return buffer.read()


# ─────────────────────────────────────────────
# Learning Roadmap PDF
# ─────────────────────────────────────────────
def render_roadmap_pdf(resume: Dict[str, Any], roadmap: Dict[str, Any]) -> bytes:
    buffer, doc = _new_doc()
    styles = _build_styles()
    elements = []

    _candidate_header(elements, styles, resume, "Personalized Learning Roadmap")

    if not roadmap.get("weeks"):
        elements.append(Paragraph(
            roadmap.get("message", "No roadmap needed — core skills already covered."),
            styles["ExpBody"],
        ))
        doc.build(elements, onFirstPage=_make_header_bar("Learning Roadmap"), onLaterPages=_make_header_bar("Learning Roadmap"))
        buffer.seek(0)
        return buffer.read()

    elements.append(Paragraph(roadmap.get("message", ""), styles["ExpMuted"]))
    elements.append(Spacer(1, 6))
    elements.append(Paragraph(f'Total duration: {roadmap.get("total_weeks", "?")} weeks', styles["ExpBody"]))
    elements.append(Spacer(1, 12))

    for week in roadmap["weeks"]:
        priority = week.get("priority", "Medium")
        priority_color = {"High": RED, "Medium": AMBER, "Low": GREEN}.get(priority, PRIMARY)
        elements.append(Paragraph(
            f'{week["week_label"]}: <b>{week["skill"]}</b> '
            f'<font size="8" color="{_color_hex(priority_color)}">[{priority} priority]</font>',
            styles["ExpSection"],
        ))
        elements.append(Paragraph(
            f'Difficulty: {week.get("difficulty", "—")} &nbsp;|&nbsp; Estimated time: {week.get("estimated_time", "—")} '
            f'(~{week.get("estimated_hours", "—").replace("~", "")})',
            styles["ExpBody"],
        ))
        if week.get("practice_project"):
            elements.append(Spacer(1, 3))
            elements.append(Paragraph(f'<i>Practice project:</i> {week["practice_project"]}', styles["ExpMuted"]))
        resources = week.get("resources") or []
        if resources:
            elements.append(Spacer(1, 3))
            elements.append(Paragraph("Resources: " + ", ".join(resources), styles["ExpMuted"]))
        elements.append(Spacer(1, 8))

    resume_quality_items = roadmap.get("resume_quality_items") or []
    if resume_quality_items:
        elements.append(Paragraph("Resume Writing Improvements (from your ATS score)", styles["ExpSection"]))
        for item in resume_quality_items:
            elements.append(Paragraph(f'<b>{item["label"]}:</b> {item["suggestion"]}', styles["ExpBody"]))
            elements.append(Spacer(1, 3))

    doc.build(elements, onFirstPage=_make_header_bar("Learning Roadmap"), onLaterPages=_make_header_bar("Learning Roadmap"))
    buffer.seek(0)
    return buffer.read()


# ─────────────────────────────────────────────
# Company Readiness PDF
# ─────────────────────────────────────────────
def render_company_readiness_pdf(resume: Dict[str, Any], result: Dict[str, Any]) -> bytes:
    buffer, doc = _new_doc()
    styles = _build_styles()
    elements = []

    company = result.get("company", "Company")
    _candidate_header(elements, styles, resume, f"Company Readiness Report — {company}")

    score = result.get("match_percentage", 0)
    score_color = GREEN if score >= 75 else PRIMARY if score >= 50 else AMBER if score >= 30 else RED

    elements.append(Paragraph("Overall Match", styles["ExpSection"]))
    elements.append(Paragraph(
        f'<font size="26" color="{_color_hex(score_color)}"><b>{score}%</b></font> '
        f'— {result.get("readiness_label", "—")}',
        styles["ExpBody"],
    ))
    elements.append(Spacer(1, 10))

    info_table = Table(
        [
            ["Interview Difficulty", "Estimated Prep Time", "Skills Match"],
            [result.get("interview_difficulty", "—"), result.get("preparation_time", "—"), f'{result.get("skills_match_percentage", 0)}%'],
        ],
        colWidths=[55 * mm] * 3,
    )
    info_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), LIGHT_BG),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTNAME", (0, 1), (-1, 1), "Helvetica"),
        ("FONTSIZE", (0, 0), (-1, -1), 9),
        ("ALIGN", (0, 0), (-1, -1), "CENTER"),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
        ("TOPPADDING", (0, 0), (-1, -1), 8),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#e5e7eb")),
    ]))
    elements.append(info_table)
    elements.append(Spacer(1, 14))

    elements.append(Paragraph("Required Skills", styles["ExpSection"]))
    elements.append(Paragraph(", ".join(result.get("required_skills", [])) or "—", styles["ExpBody"]))
    elements.append(Spacer(1, 10))

    elements.append(Paragraph("Matched Skills", styles["ExpSection"]))
    matched = result.get("matched_skills", [])
    elements.append(Paragraph(
        f'<font color="{_color_hex(GREEN)}">{", ".join(matched)}</font>' if matched else "None yet.",
        styles["ExpBody"],
    ))
    elements.append(Spacer(1, 10))

    elements.append(Paragraph("Missing Skills", styles["ExpSection"]))
    missing = result.get("missing_skills", [])
    elements.append(Paragraph(
        f'<font color="{_color_hex(RED)}">{", ".join(missing)}</font>' if missing else "None — full coverage.",
        styles["ExpBody"],
    ))
    elements.append(Spacer(1, 10))

    elements.append(Paragraph("Recommended Next Steps", styles["ExpSection"]))
    for tip in result.get("top_improvements", []):
        elements.append(Paragraph(f"• {tip}", styles["ExpBody"]))
        elements.append(Spacer(1, 3))

    doc.build(elements, onFirstPage=_make_header_bar("Company Readiness"), onLaterPages=_make_header_bar("Company Readiness"))
    buffer.seek(0)
    return buffer.read()