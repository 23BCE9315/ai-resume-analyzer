"""
Tests for services/portfolio_service.py

Found during the security review: /generate-portfolio accepts
arbitrary resume JSON (not just PDF-extracted data), so a caller
could set "linkedin": "javascript:alert(document.cookie)" directly
and have it render as a clickable link — HTML-escaping alone stops
attribute breakout but not a dangerous URI *scheme*. Also covers the
"Working Contact Form" / "Working Email Button" requirements, which
were completely absent before (no contact form, no resume download).
"""

from services.portfolio_service import generate_portfolio, _safe_url


class TestSafeUrl:
    def test_javascript_scheme_is_blocked(self):
        assert _safe_url("javascript:alert(document.cookie)") == ""

    def test_data_scheme_is_blocked(self):
        assert _safe_url("data:text/html,<script>alert(1)</script>") == ""

    def test_legitimate_https_url_passes_through(self):
        assert _safe_url("https://github.com/someone") == "https://github.com/someone"

    def test_empty_or_none_returns_empty_string(self):
        assert _safe_url("") == ""
        assert _safe_url(None) == ""


class TestPortfolioSecurityIntegration:
    def test_malicious_github_field_does_not_appear_as_executable_href(self, strong_resume):
        malicious = dict(strong_resume)
        malicious["github"] = "javascript:alert(document.cookie)"
        html = generate_portfolio(malicious)["html"]
        assert "javascript:alert" not in html

    def test_legitimate_links_still_render(self, strong_resume):
        html = generate_portfolio(strong_resume)["html"]
        assert strong_resume["github"] in html
        assert strong_resume["linkedin"] in html


class TestWorkingFeatures:
    def test_resume_download_is_embedded_as_real_pdf(self, strong_resume):
        html = generate_portfolio(strong_resume)["html"]
        assert "data:application/pdf;base64," in html
        assert "Download Resume" in html

    def test_contact_form_present_when_email_exists(self, strong_resume):
        html = generate_portfolio(strong_resume)["html"]
        assert 'id="contact-form"' in html
        assert "handleContactSubmit" in html

    def test_no_broken_form_when_email_is_missing(self, minimal_resume):
        resume_no_email = dict(minimal_resume)
        resume_no_email["email"] = ""
        html = generate_portfolio(resume_no_email)["html"]
        assert "handleContactSubmit" not in html
        assert "Add an email address" in html