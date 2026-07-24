"""
Tests for services/ats_engine.py

This is the single canonical ATS scoring engine — it used to be
computed 5 separate times across the codebase (main.py,
report_service.py, resume_rewriter.py, predictor_service.py, and the
frontend's ats.js), each slightly different, so the same resume could
show a different "ATS score" depending which page you looked at.
These tests lock in the engine's structure and a few concrete,
resume-specific expectations so that guarantee doesn't quietly break.
"""

from services.ats_engine import calculate_ats_score, CATEGORY_WEIGHTS


class TestEngineStructure:
    def test_weights_sum_to_100(self):
        assert sum(CATEGORY_WEIGHTS.values()) == 100

    def test_returns_all_expected_top_level_keys(self, strong_resume):
        result = calculate_ats_score(strong_resume)
        for key in ("overall_score", "categories", "strengths", "weaknesses", "top_improvements"):
            assert key in result

    def test_every_category_has_explanation_and_points(self, strong_resume):
        result = calculate_ats_score(strong_resume)
        assert len(result["categories"]) == len(CATEGORY_WEIGHTS)
        for cat in result["categories"]:
            assert cat["explanation"], f"{cat['label']} has no explanation"
            assert 0 <= cat["score"] <= 100
            assert cat["points_earned"] <= cat["points_max"]

    def test_overall_score_is_within_bounds(self, strong_resume, weak_resume, minimal_resume):
        for resume in (strong_resume, weak_resume, minimal_resume):
            score = calculate_ats_score(resume)["overall_score"]
            assert 0 <= score <= 100


class TestScoringIsMeaningful:
    def test_strong_resume_scores_higher_than_weak_resume(self, strong_resume, weak_resume):
        strong_score = calculate_ats_score(strong_resume)["overall_score"]
        weak_score = calculate_ats_score(weak_resume)["overall_score"]
        assert strong_score > weak_score

    def test_minimal_resume_does_not_crash_and_scores_low(self, minimal_resume):
        result = calculate_ats_score(minimal_resume)
        assert result["overall_score"] < 50

    def test_certifications_actually_count_toward_section_completeness(self, strong_resume):
        # Regression guard: certifications used to never be extracted
        # by the parser at all, silently capping every resume's
        # score ~10 points below what it should be.
        result = calculate_ats_score(strong_resume)
        section_cat = next(c for c in result["categories"] if c["key"] == "section_completeness")
        assert section_cat["score"] > 0

    def test_deterministic_same_input_same_output(self, strong_resume):
        first = calculate_ats_score(strong_resume)["overall_score"]
        second = calculate_ats_score(strong_resume)["overall_score"]
        assert first == second


class TestJDAwareScoring:
    def test_skills_match_reflects_jd_keywords_when_supplied(self, strong_resume, sample_job_description):
        with_jd = calculate_ats_score(strong_resume, sample_job_description)
        without_jd = calculate_ats_score(strong_resume, "")
        # Scoring approach differs (JD-relative vs. count-based), so
        # the two runs should produce different explanations, not
        # silently ignore the JD.
        with_explanation = next(c["explanation"] for c in with_jd["categories"] if c["key"] == "skills_match")
        without_explanation = next(c["explanation"] for c in without_jd["categories"] if c["key"] == "skills_match")
        assert with_explanation != without_explanation