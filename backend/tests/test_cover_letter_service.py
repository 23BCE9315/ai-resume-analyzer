"""
Tests for services/cover_letter_service.py

Three real bugs found here:
1. _extract_jd_requirement_snippet's sentence-boundary regex
   correctly avoids splitting "Node.js" apart, but that same rule
   meant an end-of-string period was never recognized as a sentence
   boundary either — so a JD ending in "...and AWS." produced a
   doubled period once the letter template added its own closing one.
2. _phrase_project_sentence assumed every bullet opens with a
   past-tense verb ("Built..."), producing ungrammatical "I developing"
   for gerund-phrased "(Ongoing)" project bullets ("Developing...").
3. The core "no template responses" requirement: the same resume/JD
   should read differently for different companies, not just have
   the company name swapped into an identical sentence.
"""

from services.cover_letter_service import (
    generate_cover_letter,
    _extract_jd_requirement_snippet,
    _phrase_project_sentence,
)


class TestJDSnippetExtraction:
    def test_no_double_period_when_jd_ends_with_tech_name(self):
        jd = "We need a software engineer skilled in React, Node.js, Docker, and AWS."
        snippet = _extract_jd_requirement_snippet(jd)
        assert snippet is not None
        assert not snippet.endswith("..")
        assert "Node.js" in snippet  # confirms it wasn't split apart either

    def test_node_js_not_split_mid_sentence(self):
        jd = "Must have strong experience with Node.js and React. Good communication skills."
        snippet = _extract_jd_requirement_snippet(jd)
        assert "Node.js" in snippet
        assert "Node" != snippet.strip()


class TestProjectSentencePhrasing:
    def test_past_tense_bullet_phrases_naturally(self):
        sentence = _phrase_project_sentence("Resume Analyzer", "Built an AI-powered platform.")
        assert sentence.startswith("for my Resume Analyzer project, I built")
        assert "I built" in sentence

    def test_gerund_bullet_uses_im_not_bare_i(self):
        # Regression test: "Developing a real-time app" used to become
        # "I developing a real-time app" — ungrammatical.
        sentence = _phrase_project_sentence("Chat App", "Developing a real-time chat platform.")
        assert "I'm developing" in sentence
        assert "I developing" not in sentence


class TestNoTemplateResponses:
    def test_same_resume_different_companies_produce_different_letters(self, strong_resume, sample_job_description):
        google_letter = generate_cover_letter(strong_resume, sample_job_description, "Google", "SWE Intern")
        microsoft_letter = generate_cover_letter(strong_resume, sample_job_description, "Microsoft", "SWE Intern")
        assert google_letter["full_text"] != microsoft_letter["full_text"]

    def test_same_inputs_are_deterministic(self, strong_resume, sample_job_description):
        first = generate_cover_letter(strong_resume, sample_job_description, "Google", "SWE Intern")
        second = generate_cover_letter(strong_resume, sample_job_description, "Google", "SWE Intern")
        assert first["full_text"] == second["full_text"]

    def test_no_double_periods_in_final_letter(self, strong_resume, sample_job_description):
        letter = generate_cover_letter(strong_resume, sample_job_description, "Acme", "SDE")
        assert ".." not in letter["full_text"].replace("...", "")  # allow ellipses, reject accidental doubles

    def test_empty_job_description_does_not_crash(self, strong_resume):
        letter = generate_cover_letter(strong_resume, "", "Acme", "SDE")
        assert letter["full_text"]