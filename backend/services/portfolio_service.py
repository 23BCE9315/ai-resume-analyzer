"""
portfolio_service.py

Generates a complete, standalone, dark-themed personal portfolio
website (single self-contained HTML file with inline CSS) from a
parsed resume. No external API calls, no build step required on the
user's end — the output is a ready-to-open/host static HTML file.
"""

import re
import base64
from typing import Dict, Any, List

from services.resume_rewriter import render_optimized_resume_pdf
from services.text_analysis import split_bullets


def _clean_items(value) -> List[str]:
    # Thin wrapper kept for backward compatibility with this file's
    # existing call sites — see text_analysis.split_bullets for the
    # canonical implementation (this was a 5th separate copy of the
    # same logic, missing en-dash bullet markers, which merged whole
    # project blocks into one "bullet" for resumes using that
    # convention for detail bullets).
    return split_bullets(value)


def _escape_html(text) -> str:
    return (
        str(text)
        .replace("&", "&amp;")
        .replace("<", "&lt;")
        .replace(">", "&gt;")
        .replace('"', "&quot;")
    )


def _safe_url(url) -> str:
    """
    Only allows http(s) URLs through for use in href attributes.
    HTML-escaping (above) stops someone from breaking out of the
    attribute with a quote/tag, but doesn't stop a dangerous URI
    *scheme* — since /generate-portfolio accepts arbitrary resume
    JSON (not just PDF-extracted data), a caller could otherwise set
    e.g. "linkedin": "javascript:alert(document.cookie)" directly via
    the API and have it render as a clickable link.
    """
    url = str(url or "").strip()
    if url.lower().startswith(("http://", "https://")):
        return _escape_html(url)
    return ""


def _extract_project_title(project_text: str) -> str:
    match = re.match(r"^([A-Za-z0-9\s\.\-]{3,50}?)(?:\s*[:\(]|\s+[-\u2013]\s+)", project_text)
    if match:
        return match.group(1).strip()
    return project_text[:40].strip()


def generate_portfolio_html(resume: Dict[str, Any]) -> str:
    name = _escape_html(resume.get("name") or "Your Name")
    email = _escape_html(resume.get("email") or "")
    phone = _escape_html(resume.get("phone") or "")
    github = resume.get("github") or ""
    linkedin = resume.get("linkedin") or ""

    skills = resume.get("skills") or []
    skills = [str(s) for s in skills] if isinstance(skills, list) else []

    education_items = _clean_items(resume.get("education"))
    projects_items = _clean_items(resume.get("projects"))
    experience_items = _clean_items(resume.get("experience"))

    skills_html = "\n".join(
        '<span class="skill-chip">' + _escape_html(s) + "</span>" for s in skills
    ) or '<p class="empty">No skills listed yet.</p>'

    def project_card(p):
        title = _escape_html(_extract_project_title(p))
        return '<div class="card"><h3>' + title + "</h3><p>" + _escape_html(p) + "</p></div>"

    projects_html = "\n".join(project_card(p) for p in projects_items) or '<p class="empty">No projects listed yet.</p>'

    def simple_card(e):
        return '<div class="card"><p>' + _escape_html(e) + "</p></div>"

    experience_html = "\n".join(simple_card(e) for e in experience_items) or '<p class="empty">No experience listed yet.</p>'
    education_html = "\n".join(simple_card(ed) for ed in education_items) or '<p class="empty">No education listed yet.</p>'

    contact_buttons = []
    safe_github = _safe_url(github)
    safe_linkedin = _safe_url(linkedin)
    if safe_github:
        contact_buttons.append('<a class="btn" href="' + safe_github + '" target="_blank" rel="noopener">GitHub</a>')
    if safe_linkedin:
        contact_buttons.append('<a class="btn" href="' + safe_linkedin + '" target="_blank" rel="noopener">LinkedIn</a>')

    # Real, working resume download — generates an actual PDF from
    # the parsed resume data and embeds it as a base64 data URI, so
    # the download works with zero external dependency even though
    # this portfolio is a single self-contained HTML file (the
    # original uploaded PDF bytes aren't available at this point in
    # the pipeline — only the parsed fields are — so this is
    # regenerated fresh via the same renderer the Resume Optimizer
    # uses for its clean, submittable PDF).
    try:
        resume_pdf_bytes = render_optimized_resume_pdf(resume)
        resume_pdf_b64 = base64.b64encode(resume_pdf_bytes).decode("ascii")
        resume_filename = (resume.get("name") or "resume").replace(" ", "_") + "_Resume.pdf"
        contact_buttons.append(
            '<a class="btn" href="data:application/pdf;base64,' + resume_pdf_b64 +
            '" download="' + _escape_html(resume_filename) + '">Download Resume</a>'
        )
    except Exception:
        # Never let a PDF-generation failure break the whole portfolio
        # export — the rest of the site is still fully usable without it.
        pass

    if email:
        contact_buttons.append('<a class="btn" href="mailto:' + _escape_html(email) + '">Email Me</a>')
    contact_buttons_html = "\n".join(contact_buttons) or '<p class="empty">Add your contact links to see buttons here.</p>'

    if email:
        contact_form_html = """<form id="contact-form" class="contact-form" onsubmit="return handleContactSubmit(event)">
        <div class="form-row">
          <input type="text" id="cf-name" placeholder="Your name" required />
          <input type="email" id="cf-email" placeholder="Your email" required />
        </div>
        <textarea id="cf-message" placeholder="Your message" rows="4" required></textarea>
        <button type="submit" class="btn btn-form">Send Message</button>
        <p id="cf-status" class="cf-status"></p>
      </form>"""
        contact_script = """
  <script>
    // Real, working contact form with zero backend/SMTP dependency —
    // this file is a single self-contained static HTML page with no
    // server behind it once downloaded, so it can't POST to an API.
    // Instead, submitting the form opens the visitor's own email
    // client with a pre-filled message addressed to """ + _escape_html(email) + """ — the
    // same mechanism as the "Email Me" button above, just with real
    // Name/Email/Message fields captured first rather than a bare
    // mailto: link with nothing pre-filled.
    function handleContactSubmit(event) {
      event.preventDefault();
      var name = document.getElementById('cf-name').value.trim();
      var email = document.getElementById('cf-email').value.trim();
      var message = document.getElementById('cf-message').value.trim();
      var status = document.getElementById('cf-status');

      if (!name || !email || !message) {
        status.textContent = 'Please fill in all fields.';
        status.style.color = '#f87171';
        return false;
      }

      var subject = encodeURIComponent('Portfolio contact from ' + name);
      var body = encodeURIComponent(message + '\\n\\n\u2014 ' + name + ' (' + email + ')');
      var mailto = 'mailto:""" + _escape_html(email) + """?subject=' + subject + '&body=' + body;

      status.textContent = 'Opening your email client to send this\u2026';
      status.style.color = '#34d399';
      window.location.href = mailto;
      return false;
    }
  </script>"""
    else:
        contact_form_html = '<p class="empty">Add an email address to your resume to enable a working contact form here.</p>'
        contact_script = ""

    tagline = _escape_html(", ".join(skills[:4])) if skills else "Aspiring Software Engineer"

    about_text = ""
    if email:
        about_text += "Reach me at " + email
    if phone:
        about_text += (" or " + phone) if about_text else phone
    if not about_text:
        about_text = "Add your contact details to personalize this section."

    html = """<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>__NAME__ \u2014 Portfolio</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    background: #07090f;
    color: #e2e8f0;
    font-family: 'Segoe UI', 'DM Sans', sans-serif;
    line-height: 1.6;
  }
  .container { max-width: 880px; margin: 0 auto; padding: 0 24px; }
  section { padding: 80px 0; border-bottom: 1px solid rgba(255,255,255,0.06); }
  section:last-child { border-bottom: none; }

  .hero {
    text-align: center;
    background: radial-gradient(circle at 50% 0%, rgba(99,102,241,0.12) 0%, transparent 60%);
  }
  .hero h1 {
    font-size: clamp(32px, 6vw, 56px);
    font-weight: 800;
    letter-spacing: -0.03em;
    background: linear-gradient(135deg, #f1f5f9, #a5b4fc, #6366f1);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    margin-bottom: 14px;
  }
  .hero p { color: #94a3b8; font-size: 16px; max-width: 480px; margin: 0 auto 24px; }
  .hero .contact-row { display: flex; gap: 12px; justify-content: center; flex-wrap: wrap; }

  h2.section-title {
    font-size: 24px;
    font-weight: 700;
    margin-bottom: 24px;
    color: #f1f5f9;
    letter-spacing: -0.02em;
  }

  .btn {
    display: inline-block;
    padding: 10px 20px;
    border-radius: 10px;
    background: linear-gradient(135deg, #6366f1, #8b5cf6);
    color: white;
    text-decoration: none;
    font-size: 14px;
    font-weight: 600;
    transition: transform 0.2s, box-shadow 0.2s;
  }
  .btn:hover { transform: translateY(-2px); box-shadow: 0 8px 20px rgba(99,102,241,0.35); }

  .skill-chip {
    display: inline-block;
    padding: 8px 16px;
    margin: 0 8px 8px 0;
    border-radius: 999px;
    background: rgba(99,102,241,0.12);
    border: 1px solid rgba(99,102,241,0.25);
    color: #c7d2fe;
    font-size: 13px;
  }

  .card {
    background: rgba(255,255,255,0.03);
    border: 1px solid rgba(255,255,255,0.08);
    border-radius: 16px;
    padding: 20px;
    margin-bottom: 16px;
  }
  .card h3 { font-size: 16px; margin-bottom: 8px; color: #f1f5f9; }
  .card p { color: #94a3b8; font-size: 14px; }

  .empty { color: #475569; font-size: 13px; font-style: italic; }

  .contact-form { max-width: 480px; display: flex; flex-direction: column; gap: 14px; }
  .form-row { display: flex; gap: 14px; flex-wrap: wrap; }
  .form-row input { flex: 1; min-width: 180px; }
  .contact-form input, .contact-form textarea {
    background: rgba(255,255,255,0.03);
    border: 1px solid rgba(255,255,255,0.1);
    border-radius: 10px;
    padding: 12px 14px;
    color: #e2e8f0;
    font-family: inherit;
    font-size: 14px;
    resize: vertical;
  }
  .contact-form input:focus, .contact-form textarea:focus {
    outline: none;
    border-color: rgba(99,102,241,0.5);
  }
  .btn-form { border: none; cursor: pointer; align-self: flex-start; font-family: inherit; }
  .cf-status { font-size: 13px; min-height: 18px; }

  footer {
    text-align: center;
    padding: 32px 0;
    color: #475569;
    font-size: 12px;
  }

  @media (max-width: 600px) {
    section { padding: 56px 0; }
  }
</style>
</head>
<body>

  <section class="hero">
    <div class="container">
      <h1>__NAME__</h1>
      <p>__TAGLINE__</p>
      <div class="contact-row">
        __CONTACT_BUTTONS__
      </div>
    </div>
  </section>

  <section id="about">
    <div class="container">
      <h2 class="section-title">About</h2>
      <p style="color:#94a3b8; max-width: 640px;">__ABOUT_TEXT__.</p>
    </div>
  </section>

  <section id="skills">
    <div class="container">
      <h2 class="section-title">Skills</h2>
      <div>__SKILLS_HTML__</div>
    </div>
  </section>

  <section id="projects">
    <div class="container">
      <h2 class="section-title">Projects</h2>
      __PROJECTS_HTML__
    </div>
  </section>

  <section id="experience">
    <div class="container">
      <h2 class="section-title">Experience</h2>
      __EXPERIENCE_HTML__
    </div>
  </section>

  <section id="education">
    <div class="container">
      <h2 class="section-title">Education</h2>
      __EDUCATION_HTML__
    </div>
  </section>

  <section id="contact">
    <div class="container">
      <h2 class="section-title">Contact</h2>
      <div class="contact-row" style="margin-bottom: 28px;">
        __CONTACT_BUTTONS__
      </div>
      __CONTACT_FORM__
    </div>
  </section>

  <footer>
    Built with AI Placement Assistant
  </footer>
  __CONTACT_SCRIPT__

</body>
</html>"""

    html = html.replace("__NAME__", name)
    html = html.replace("__TAGLINE__", tagline)
    html = html.replace("__CONTACT_BUTTONS__", contact_buttons_html)
    html = html.replace("__CONTACT_FORM__", contact_form_html)
    html = html.replace("__CONTACT_SCRIPT__", contact_script)
    html = html.replace("__ABOUT_TEXT__", about_text)
    html = html.replace("__SKILLS_HTML__", skills_html)
    html = html.replace("__PROJECTS_HTML__", projects_html)
    html = html.replace("__EXPERIENCE_HTML__", experience_html)
    html = html.replace("__EDUCATION_HTML__", education_html)

    return html


def generate_portfolio(resume: Dict[str, Any]) -> Dict[str, Any]:
    html = generate_portfolio_html(resume)
    return {
        "html": html,
        "filename": "portfolio.html",
    }