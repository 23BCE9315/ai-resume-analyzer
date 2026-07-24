"""
Tests for services/company_match.py

check_company_readiness() used to score projects/experience with a
crude binary check ("has any content = 100%, else 0%"), which
couldn't tell a resume with one thin bullet apart from one with ten
strong, directly-relevant bullets. It was replaced with the same
granular section-specific scorers job_matcher.py uses. These tests
also lock in the explicitly-required "Startups" company profile.
"""

from services.company_match import check_company_readiness, check_all_companies, get_company_list


class TestCompanyList:
    def test_startups_profile_exists(self):
        assert "Startups" in get_company_list()

    def test_all_explicitly_requested_companies_exist(self):
        companies = get_company_list()
        for expected in ("Google", "Microsoft", "Amazon", "Adobe", "Oracle",
                         "Flipkart", "Infosys", "Accenture", "TCS", "Startups"):
            assert expected in companies, f"Missing required company profile: {expected}"


class TestReadinessStructure:
    def test_returns_all_expected_fields(self, strong_resume):
        result = check_company_readiness(strong_resume, "Google")
        for key in ("match_percentage", "matched_skills", "missing_skills",
                    "readiness_label", "hiring_chances", "strengths", "weaknesses", "top_improvements"):
            assert key in result

    def test_unknown_company_returns_failure_not_a_crash(self, strong_resume):
        result = check_company_readiness(strong_resume, "NotARealCompany")
        assert result["success"] is False


class TestScoringIsGranularNotBinary:
    def test_strong_resume_scores_higher_than_weak_resume_for_same_company(self, strong_resume, weak_resume):
        strong_result = check_company_readiness(strong_resume, "Startups")
        weak_result = check_company_readiness(weak_resume, "Startups")
        assert strong_result["match_percentage"] > weak_result["match_percentage"]

    def test_check_all_companies_returns_sorted_results(self, strong_resume):
        results = check_all_companies(strong_resume)
        scores = [r["match_percentage"] for r in results]
        assert scores == sorted(scores, reverse=True)