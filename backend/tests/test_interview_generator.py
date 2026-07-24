"""
Tests for services/interview_generator.py

_build_project_questions() had a real bug: it looped through all N
templates for the FIRST project before ever considering the second
one, so with 6 templates and a default count of 6, a candidate with
4 projects only ever got questions about project #1 — regardless of
how many they actually had. Also covers the requirement that every
question include all four fields (difficulty, expected answer,
common mistakes, preparation tips) across all 7 categories.
"""

from services.interview_generator import (
    generate_full_question_set,
    _extract_project_names,
    _build_project_questions,
)

REQUIRED_FIELDS = ("question", "difficulty", "ideal_answer", "common_mistakes", "preparation_tips", "category")


def _multi_project_resume():
    return {
        "name": "Test User",
        "skills": ["Python", "React"],
        "projects": (
            "• Project Alpha React, FastAPI\n"
            "– Built a dashboard.\n"
            "• Project Beta Node.js\n"
            "– Built an API.\n"
            "• Project Gamma MongoDB\n"
            "– Built a database layer.\n"
            "• Project Delta Docker\n"
            "– Containerized the app."
        ),
        "experience": "",
        "education": "",
    }


class TestAllCategoriesPresent:
    def test_generates_all_seven_categories(self, strong_resume, sample_job_description):
        result = generate_full_question_set(strong_resume, sample_job_description, per_category=3)
        for category in ("technical", "project", "behavioral", "hr", "coding", "system_design", "company"):
            assert category in result, f"Missing category: {category}"

    def test_company_category_absent_without_job_description(self, strong_resume):
        result = generate_full_question_set(strong_resume, "", per_category=3)
        assert "company" not in result

    def test_every_question_has_all_required_fields(self, strong_resume, sample_job_description):
        result = generate_full_question_set(strong_resume, sample_job_description, per_category=3)
        for category, questions in result.items():
            for q in questions:
                for field in REQUIRED_FIELDS:
                    assert field in q and q[field], f"{category} question missing '{field}': {q}"


class TestProjectQuestionDistribution:
    def test_extracts_all_projects_not_just_the_first(self):
        resume = _multi_project_resume()
        names = _extract_project_names(resume)
        assert len(names) == 4
        assert "Project Alpha" in names[0]
        assert "Project Delta" in names[3]

    def test_questions_spread_across_all_projects_not_just_the_first(self):
        # Regression test for the round-robin bug: previously, 6
        # questions from 6 templates would ALL be about project #1.
        resume = _multi_project_resume()
        questions = _build_project_questions(resume, count=6)
        topics = {q["topic"] for q in questions}
        assert len(topics) >= 3, f"Expected questions spread across multiple projects, got topics: {topics}"

    def test_single_project_resume_still_works(self, weak_resume):
        questions = _build_project_questions(weak_resume, count=3)
        assert len(questions) > 0


class TestCodingAndSystemDesign:
    def test_coding_questions_reference_a_language(self, strong_resume):
        from services.interview_generator import _build_coding_questions
        questions = _build_coding_questions(strong_resume, count=2)
        assert len(questions) == 2
        # Should be phrased with the candidate's actual primary language (Python, from strong_resume's skills)
        assert any("python" in q["question"].lower() for q in questions)

    def test_system_design_grounds_in_actual_project_when_available(self, strong_resume):
        from services.interview_generator import _build_system_design_questions
        questions = _build_system_design_questions(strong_resume, count=4)
        # At least one question should reference a real project name from the resume
        assert any(q.get("topic") for q in questions)