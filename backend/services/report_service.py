"""
report_service.py

Generates a professional, multi-page PDF report summarizing the
candidate's resume analysis (ATS score, statistics, skills,
education, experience, projects, certifications, job match,
missing skills, company readiness, and resume quality), using
reportlab. No external API calls, no system dependencies beyond
the reportlab pip package.
"""

import re
import io
from typing import Dict, Any, List, Optional

from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib import colors
from reportlab.lib.colors import HexColor
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak,
)
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_LEFT, TA_CENTER
from reportlab.graphics.shapes import Drawing, Rect, String


PRIMARY = HexColor("#6366f1")
PRIMARY_DARK = HexColor("#4338ca")
ACCENT = HexColor("#8b5cf6")
GREEN = HexColor("#16a34a")
RED = HexColor("#dc2626")
DARK_TEXT = HexColor("#111827")
GRAY_TEXT = HexColor("#475569")
LIGHT_BG = HexColor("#f3f4f6")


from services.text_analysis import split_bullets
from services.ats_engine import calculate_ats_score


def _clean_items(value) -> List[str]:
    # Thin wrapper kept for backward compatibility with this file's
    # existing call sites — see text_analysis.split_bullets for the
    # canonical implementation (this used to be a 4th separate copy
    # of the same logic, missing en-dash bullet markers).
    return split_bullets(value)


def _build_styles():
    styles = getSampleStyleSheet()
    styles.add(ParagraphStyle(
        name="ReportTitle", fontSize=26, leading=30, textColor=colors.white,
        fontName="Helvetica-Bold", alignment=TA_LEFT,
    ))
    styles.add(ParagraphStyle(
        name="ReportSubtitle", fontSize=12, leading=16, textColor=colors.white,
        fontName="Helvetica", alignment=TA_LEFT,
    ))
    styles.add(ParagraphStyle(
        name="SectionHeading", fontSize=15, leading=20, textColor=PRIMARY_DARK,
        fontName="Helvetica-Bold", spaceBefore=18, spaceAfter=8,
    ))
    styles.add(ParagraphStyle(
        name="BodyTextCustom", fontSize=10, leading=15, textColor=DARK_TEXT,
        fontName="Helvetica",
    ))
    styles.add(ParagraphStyle(
        name="MutedText", fontSize=9, leading=13, textColor=GRAY_TEXT,
        fontName="Helvetica",
    ))
    return styles


def _header_bar(canvas, doc):
    canvas.saveState()
    canvas.setFillColor(PRIMARY)
    canvas.rect(0, A4[1] - 18 * mm, A4[0], 18 * mm, fill=1, stroke=0)
    canvas.setFillColor(colors.white)
    canvas.setFont("Helvetica-Bold", 10)
    canvas.drawString(15 * mm, A4[1] - 12 * mm, "AI Placement Assistant — Resume Report")
    canvas.setFont("Helvetica", 8)
    canvas.drawRightString(A4[0] - 15 * mm, 10 * mm, f"Page {doc.page}")
    canvas.restoreState()


def _score_color(score: int):
    if score >= 75:
        return GREEN
    if score >= 50:
        return PRIMARY
    if score >= 30:
        return HexColor("#d97706")
    return RED


def _color_to_hex_str(color) -> str:
    """
    Converts a reportlab Color object to a '#rrggbb' string suitable
    for use in <font color="..."> tags within Paragraph markup.
    """
    r = round(color.red * 255)
    g = round(color.green * 255)
    b = round(color.blue * 255)
    return "#{:02x}{:02x}{:02x}".format(r, g, b)


def _build_ats_bar_chart(categories: List[Dict[str, Any]]) -> Drawing:
    """
    A real horizontal bar chart (drawn with reportlab shapes, not a
    text table) for the ATS category breakdown — every bar's width
    is proportional to that category's actual score, colored by
    score band. Replaces what used to be text-only rows with an
    actual visual, matching the "beautiful formatting / charts" bar
    the rest of the export suite is held to.
    """
    row_height = 20
    label_width = 105
    bar_max_width = 260
    chart_width = label_width + bar_max_width + 45
    chart_height = row_height * len(categories) + 10

    drawing = Drawing(chart_width, chart_height)

    for i, cat in enumerate(categories):
        y = chart_height - (i + 1) * row_height + 4
        score = cat["score"]
        bar_color = _score_color(score)

        drawing.add(String(0, y + 4, cat["label"][:20], fontName="Helvetica", fontSize=8, fillColor=DARK_TEXT))
        drawing.add(Rect(label_width, y, bar_max_width, 12, fillColor=HexColor("#f3f4f6"), strokeColor=None))

        filled_width = max(2, bar_max_width * (score / 100))
        drawing.add(Rect(label_width, y, filled_width, 12, fillColor=bar_color, strokeColor=None))

        drawing.add(String(label_width + bar_max_width + 6, y + 3, f"{score}", fontName="Helvetica-Bold", fontSize=8, fillColor=bar_color))

    return drawing


def _score_table(label_score_pairs):
    """
    Builds a simple two-column table with colored score bars
    approximated as colored cells, since reportlab doesn't have
    native progress-bar widgets — this keeps it dependency-light
    while still giving a visual green/yellow/red signal.
    """
    rows = []
    for label, score in label_score_pairs:
        color = _score_color(score)
        rows.append([label, f"{score}", ""])

    table = Table(rows, colWidths=[70 * mm, 20 * mm, 70 * mm])
    style_commands = [
        ("FONTNAME", (0, 0), (-1, -1), "Helvetica"),
        ("FONTSIZE", (0, 0), (-1, -1), 9),
        ("TEXTCOLOR", (0, 0), (0, -1), DARK_TEXT),
        ("ALIGN", (1, 0), (1, -1), "CENTER"),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
    ]
    for i, (_, score) in enumerate(label_score_pairs):
        style_commands.append(("BACKGROUND", (2, i), (2, i), _score_color(score)))
        style_commands.append(("TEXTCOLOR", (1, i), (1, i), _score_color(score)))
        style_commands.append(("FONTNAME", (1, i), (1, i), "Helvetica-Bold"))

    table.setStyle(TableStyle(style_commands))
    return table


def generate_report_pdf(
    resume: Dict[str, Any],
    job_text: str = "",
    company_name: Optional[str] = None,
) -> bytes:
    """
    Builds the full PDF report and returns it as raw bytes, ready
    to be streamed back as a download from the FastAPI endpoint.
    """
    from services.quality_service import analyze_resume_quality
    from services.company_match import check_company_readiness, check_all_companies

    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer, pagesize=A4,
        topMargin=24 * mm, bottomMargin=18 * mm,
        leftMargin=15 * mm, rightMargin=15 * mm,
    )
    styles = _build_styles()
    elements = []

    name = resume.get("name") or "Candidate"
    email = resume.get("email") or "—"
    phone = resume.get("phone") or "—"

    def _xml_escape(s: str) -> str:
        # reportlab's Paragraph text uses a small XML-like markup, so
        # raw &, <, > from parsed resume content (e.g. a URL query
        # string) needs escaping or the PDF build can break.
        return (s or "").replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")

    contact_parts = [_xml_escape(p) for p in [email, phone, resume.get("linkedin"), resume.get("github")] if p and p != "—"]
    if not contact_parts:
        contact_parts = [email, phone]

    # ── ATS Score (real engine — services/ats_engine.py) ──
    ats_result = calculate_ats_score(resume, job_text)
    ats_score = ats_result["overall_score"]
    skills = resume.get("skills") or []

    def has_content(field):
        v = resume.get(field)
        if isinstance(v, list):
            return len(v) > 0
        if isinstance(v, str):
            return bool(v.strip())
        return False

    # ── Candidate header block ──
    elements.append(Paragraph(name, styles["ReportTitle"]))
    elements.append(Spacer(1, 4))
    elements.append(Paragraph(" &nbsp;|&nbsp; ".join(contact_parts), styles["ReportSubtitle"]))
    elements.append(Spacer(1, 14))

    # ── Professional Summary ──
    # Was previously never shown here — parse_resume() didn't extract
    # it at all, so even a resume with a well-written summary lost it
    # from the very report meant to reflect the resume's content.
    summary = resume.get("summary")
    if summary and str(summary).strip():
        elements.append(Paragraph("Professional Summary", styles["SectionHeading"]))
        elements.append(Paragraph(_xml_escape(str(summary).strip()), styles["BodyTextCustom"]))
        elements.append(Spacer(1, 10))

    # ── ATS Score ──
    elements.append(Paragraph("ATS Compatibility Score", styles["SectionHeading"]))
    elements.append(Paragraph(
        f'<font size="28" color="{_color_to_hex_str(_score_color(ats_score))}"><b>{ats_score}/100</b></font>',
        styles["BodyTextCustom"],
    ))
    elements.append(Spacer(1, 8))

    # 13-category breakdown: a real visual bar chart for an
    # at-a-glance view, followed by the detailed table with the
    # specific evidence behind each score — replaces what used to be
    # text-only rows with no visual at all.
    sorted_categories = sorted(ats_result["categories"], key=lambda c: -c["weight"])

    elements.append(_build_ats_bar_chart(sorted_categories))
    elements.append(Spacer(1, 10))

    breakdown_rows = [["Category", "Score", "Why"]]
    for c in sorted_categories:
        breakdown_rows.append([c["label"], f'{c["points_earned"]}/{c["points_max"]}', _xml_escape(c["explanation"])[:90]])

    breakdown_table = Table(breakdown_rows, colWidths=[95, 45, 300])
    breakdown_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), LIGHT_BG),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 8.5),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#e5e7eb")),
    ]))
    elements.append(breakdown_table)
    elements.append(Spacer(1, 10))

    if ats_result["top_improvements"]:
        elements.append(Paragraph("Top Improvements", styles["SectionHeading"]))
        for tip in ats_result["top_improvements"]:
            elements.append(Paragraph(f"• {_xml_escape(tip)}", styles["BodyTextCustom"]))
        elements.append(Spacer(1, 10))

    # ── Resume Statistics ──
    education_items = _clean_items(resume.get("education"))
    projects_items = _clean_items(resume.get("projects"))
    experience_items = _clean_items(resume.get("experience"))
    certifications_items = _clean_items(resume.get("certifications"))
    skill_count = len(skills) if isinstance(skills, list) else 0

    elements.append(Paragraph("Resume Statistics", styles["SectionHeading"]))
    stats_table = Table(
        [
            ["Skills", "Projects", "Experience", "Education", "Certifications"],
            [str(skill_count), str(len(projects_items)), str(len(experience_items)),
             str(len(education_items)), str(len(certifications_items))],
        ],
        colWidths=[32 * mm] * 5,
    )
    stats_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), LIGHT_BG),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("FONTNAME", (0, 1), (-1, 1), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 9),
        ("TEXTCOLOR", (0, 1), (-1, 1), PRIMARY_DARK),
        ("ALIGN", (0, 0), (-1, -1), "CENTER"),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
        ("TOPPADDING", (0, 0), (-1, -1), 8),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#e5e7eb")),
    ]))
    elements.append(stats_table)
    elements.append(Spacer(1, 12))

    # ── Skills ──
    elements.append(Paragraph("Skills", styles["SectionHeading"]))
    skills_text = ", ".join(str(s) for s in skills) if skills else "No skills detected."
    elements.append(Paragraph(skills_text, styles["BodyTextCustom"]))
    elements.append(Spacer(1, 10))

    # ── Education / Experience / Projects / Certifications ──
    def render_list_section(title, items):
        elements.append(Paragraph(title, styles["SectionHeading"]))
        if not items:
            elements.append(Paragraph(f"No {title.lower()} detected.", styles["MutedText"]))
        else:
            for item in items:
                elements.append(Paragraph(f"• {item}", styles["BodyTextCustom"]))
                elements.append(Spacer(1, 3))
        elements.append(Spacer(1, 10))

    render_list_section("Education", education_items)
    render_list_section("Projects", projects_items)
    render_list_section("Experience", experience_items)
    render_list_section("Certifications", certifications_items)

    # ── Job Match (if JD supplied) ──
    if job_text and job_text.strip():
        from job_matcher import match_resume_to_job
        match = match_resume_to_job(resume, job_text)
        elements.append(Paragraph("Job Match Score", styles["SectionHeading"]))
        elements.append(Paragraph(
            f'<font size="20" color="{_color_to_hex_str(_score_color(match["score"]))}"><b>{match["score"]}%</b></font>',
            styles["BodyTextCustom"],
        ))
        elements.append(Spacer(1, 6))
        if match.get("missing_keywords"):
            elements.append(Paragraph("Missing Skills", styles["SectionHeading"]))
            elements.append(Paragraph(", ".join(match["missing_keywords"]), styles["BodyTextCustom"]))
        elements.append(Spacer(1, 10))

    elements.append(PageBreak())

    # ── Resume Quality Score ──
    quality = analyze_resume_quality(resume)
    elements.append(Paragraph("Resume Quality Score", styles["SectionHeading"]))
    elements.append(Paragraph(
        f'<font size="22" color="{_color_to_hex_str(_score_color(quality["overall_score"]))}"><b>'
        f'{quality["overall_score"]}/100 ({quality["overall_grade"]})</b></font>',
        styles["BodyTextCustom"],
    ))
    elements.append(Spacer(1, 10))
    quality_pairs = [
        (("ATS Friendliness" if cat == "ats_friendliness" else cat.replace("_", " ").title()), data["score"])
        for cat, data in quality["categories"].items()
    ]
    elements.append(_score_table(quality_pairs))
    elements.append(Spacer(1, 14))

    # ── Resume Suggestions ──
    elements.append(Paragraph("Resume Suggestions", styles["SectionHeading"]))
    all_suggestions = []
    for cat, data in quality["categories"].items():
        all_suggestions.extend(data.get("suggestions", []))
    for s in all_suggestions[:8]:
        elements.append(Paragraph(f"• {s}", styles["BodyTextCustom"]))
        elements.append(Spacer(1, 3))
    elements.append(Spacer(1, 10))

    # ── Company Readiness ──
    elements.append(Paragraph("Company Readiness", styles["SectionHeading"]))
    if company_name:
        company_result = check_company_readiness(resume, company_name)
        if company_result.get("success"):
            elements.append(Paragraph(
                f"{company_result['company']}: {company_result['match_percentage']}% — {company_result['readiness_label']}",
                styles["BodyTextCustom"],
            ))
    else:
        top_companies = check_all_companies(resume)[:5]
        for c in top_companies:
            elements.append(Paragraph(
                f"{c['company']}: {c['match_percentage']}% — {c['readiness_label']}",
                styles["BodyTextCustom"],
            ))
            elements.append(Spacer(1, 3))
    elements.append(Spacer(1, 10))

    # ── Learning Roadmap ──
    from services.roadmap_service import build_roadmap
    roadmap = build_roadmap(resume, job_text or "")
    elements.append(Paragraph("Learning Roadmap", styles["SectionHeading"]))
    if not roadmap.get("weeks"):
        elements.append(Paragraph(roadmap.get("message", "No roadmap needed."), styles["MutedText"]))
    else:
        for week in roadmap["weeks"]:
            elements.append(Paragraph(
                f"<b>{week['week_label']}:</b> {week['skill']} "
                f"({week['difficulty']}, {week['estimated_time']}, Priority: {week['priority']})",
                styles["BodyTextCustom"],
            ))
            elements.append(Spacer(1, 3))

    doc.build(elements, onFirstPage=_header_bar, onLaterPages=_header_bar)
    buffer.seek(0)
    return buffer.read()