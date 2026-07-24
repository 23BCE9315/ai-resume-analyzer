"""
Tests for job_matcher.py

The keyword extractor's stopword list had a recurring class of bug:
generic JD filler words ("hiring", "bachelor", "need", "skilled")
kept leaking through as if they were real technical skills, showing
up in "Critical Missing Skills" lists nonsensically. Each was found
and patched individually across several review passes — these tests
exist so the next one gets caught by CI instead of a human re-reading
JSON output.
"""

from job_matcher import (
    match_resume_to_job,
    extract_jd_keywords,
    classify_keywords_by_priority,
    CATEGORY_WEIGHTS,
)


class TestKeywordExtractionNoise:
    def test_generic_filler_words_are_not_extracted_as_keywords(self, sample_job_description):
        keywords = extract_jd_keywords(sample_job_description)
        noise_words = {"hiring", "bachelor", "need", "needs", "skilled", "proficient", "field", "degree", "qualifications"}
        matched_noise = {kw.lower() for kw in keywords} & noise_words
        assert not matched_noise, f"Noise words leaked into keywords: {matched_noise}"

    def test_real_technologies_are_extracted(self, sample_job_description):
        keywords = extract_jd_keywords(sample_job_description)
        keywords_lower = {kw.lower() for kw in keywords}
        for expected in ("react", "mongodb", "git", "docker"):
            assert expected in keywords_lower, f"Expected '{expected}' to be extracted from the JD"


class TestPriorityClassification:
    def test_preferred_section_keywords_classified_as_preferred(self, sample_job_description):
        keywords = extract_jd_keywords(sample_job_description)
        critical, preferred = classify_keywords_by_priority(sample_job_description, keywords)
        # The sample JD explicitly lists Docker/AWS under "Preferred Qualifications"
        preferred_lower = {kw.lower() for kw in preferred}
        assert "docker" in preferred_lower or "aws" in preferred_lower

    def test_required_section_keywords_classified_as_critical(self, sample_job_description):
        keywords = extract_jd_keywords(sample_job_description)
        critical, _ = classify_keywords_by_priority(sample_job_description, keywords)
        critical_lower = {kw.lower() for kw in critical}
        assert "react" in critical_lower


class TestMatchResumeToJobStructure:
    def test_weights_sum_to_100(self):
        assert sum(CATEGORY_WEIGHTS.values()) == 100

    def test_returns_legacy_fields_for_backward_compatibility(self, strong_resume, sample_job_description):
        result = match_resume_to_job(strong_resume, sample_job_description)
        for key in ("score", "matched_keywords", "missing_keywords", "total_keywords"):
            assert key in result

    def test_returns_new_fields(self, strong_resume, sample_job_description):
        result = match_resume_to_job(strong_resume, sample_job_description)
        for key in ("categories", "readiness", "critical_skills", "preferred_skills",
                    "strong_matches", "weak_matches", "suggested_improvements"):
            assert key in result

    def test_empty_job_text_does_not_crash(self, strong_resume):
        result = match_resume_to_job(strong_resume, "")
        assert result["score"] == 0
        assert result["total_keywords"] == 0


class TestMatchQuality:
    def test_strong_resume_scores_higher_than_weak_resume(self, strong_resume, weak_resume, sample_job_description):
        strong_score = match_resume_to_job(strong_resume, sample_job_description)["readiness"]["score"]
        weak_score = match_resume_to_job(weak_resume, sample_job_description)["readiness"]["score"]
        assert strong_score > weak_score

    def test_experience_match_degrades_gracefully_with_no_experience(self, weak_resume, sample_job_description):
        # weak_resume has an empty experience field — this should
        # produce a low-but-nonzero score with an honest explanation,
        # not crash or silently score 0/100 with no context.
        result = match_resume_to_job(weak_resume, sample_job_description)
        exp_cat = next(c for c in result["categories"] if c["key"] == "experience_match")
        assert exp_cat["score"] > 0
        assert "experience" in exp_cat["explanation"].lower()