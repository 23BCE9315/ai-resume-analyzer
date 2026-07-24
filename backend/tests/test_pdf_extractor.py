"""
Tests for pdf_extractor.py

Covers three real bugs found this project cycle:
1. extract_skills() used substring matching ("r" in text), which
   fabricated a "R" skill on almost any resume (matches inside
   "career", "programming", etc.) — now fixed to word-boundary
   matching.
2. That same fix initially broke "HTML5"/"CSS3" detection, since a
   strict word boundary rejects a trailing digit — fixed with a
   bounded digit allowance.
3. extract_section() only matched an exact heading string ("Experience"
   would never match "Work Experience") — now uses a synonym system.
"""

from pdf_extractor import extract_skills, extract_section, parse_resume


class TestExtractSkills:
    def test_does_not_fabricate_r_from_substring_matches(self):
        # "career", "programming" both contain the letter "r" — none
        # of that should cause "R" to be detected as a skill.
        text = "Passionate about programming and building a career in software. Skilled in Python and Java."
        skills = extract_skills(text)
        assert "R" not in skills
        assert "Python" in skills
        assert "Java" in skills

    def test_detects_actual_r_as_a_standalone_word(self):
        text = "Proficient in R for statistical analysis and data visualization."
        assert "R" in extract_skills(text)

    def test_html5_and_css3_still_match_with_version_suffix(self):
        text = "Frontend: HTML5, CSS3, React.js, Flutter"
        skills = extract_skills(text)
        assert "HTML" in skills
        assert "CSS" in skills

    def test_no_false_positive_on_c_from_substring(self):
        text = "Studied Computer Science and earned a strong CGPA."
        skills = extract_skills(text)
        assert "C" not in skills


class TestExtractSectionSynonyms:
    def test_work_experience_heading_matches_experience_field(self):
        text = "Work Experience\n• Backend Intern at Acme\n– Built internal tools.\n\nEducation\n• State University"
        section = extract_section(text, "experience")
        assert "Backend Intern" in section

    def test_academic_projects_heading_matches_projects_field(self):
        text = "Academic Projects\n• Chat App\n– Built with React.\n\nSkills\nPython, React"
        section = extract_section(text, "projects")
        assert "Chat App" in section

    def test_licenses_and_certifications_heading_matches(self):
        text = "Licenses & Certifications\n• AWS Certified Cloud Practitioner\n\nLanguages\nEnglish"
        section = extract_section(text, "certifications")
        assert "AWS Certified" in section

    def test_missing_section_returns_empty_string_not_garbage(self):
        text = "Skills\nPython, React\n\nEducation\nState University"
        assert extract_section(text, "experience") == ""


class TestParseResumeIntegration:
    def test_returns_all_expected_keys(self):
        resume = parse_resume("Jordan Rivera\njordan@example.com\n\nSkills\nPython, React")
        for key in ("name", "email", "phone", "linkedin", "github", "skills", "summary",
                    "education", "projects", "experience", "certifications", "languages", "raw_text"):
            assert key in resume

    def test_empty_text_does_not_crash(self):
        resume = parse_resume("")
        assert resume["skills"] == []
        assert resume["email"] == ""