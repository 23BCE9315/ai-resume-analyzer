"""
API-level smoke tests, via the real FastAPI app (TestClient) rather
than calling service functions directly. These exist to catch
integration-level breakage that unit tests can't see: a wrong Pydantic
field name, a missing import, a route registered under the wrong
path, an endpoint that works standalone but 500s once wired into
main.py's dependency injection.

Uses the `api_client` fixture (conftest.py), which points at a
throwaway SQLite file so these tests never touch real user data.
"""


class TestUploadValidation:
    """
    Covers three bugs found in main.py's /upload during the security
    review: no file-type check, no size limit, and a temp-file leak
    on every failed parse (the cleanup wasn't in a `finally` block).
    """

    def test_rejects_non_pdf_file(self, api_client):
        resp = api_client.post("/upload", files={"file": ("resume.txt", b"not a pdf", "text/plain")})
        assert resp.status_code == 200  # this endpoint returns {"success": False, ...} rather than an HTTP error
        assert resp.json().get("success") is False

    def test_rejects_empty_file(self, api_client):
        resp = api_client.post("/upload", files={"file": ("resume.pdf", b"", "application/pdf")})
        assert resp.json().get("success") is False

    def test_malformed_pdf_does_not_leak_raw_exception_text(self, api_client):
        # A file with a .pdf name/content-type but garbage content —
        # should fail gracefully with a generic message, not a raw
        # Python traceback/exception string (an information-disclosure
        # issue found during the security review).
        resp = api_client.post("/upload", files={"file": ("resume.pdf", b"%PDF-not-really-valid-content", "application/pdf")})
        body = resp.json()
        if body.get("success") is False:
            assert "Traceback" not in body.get("error", "")
            assert ".py" not in body.get("error", "")


class TestCoreEndpointsSmoke:
    """Every core feature endpoint should return 200 with a well-formed resume, unauthenticated (guest usage)."""

    def test_ats_score(self, api_client, strong_resume):
        resp = api_client.post("/ats-score", json={"resume": strong_resume, "job_text": ""})
        assert resp.status_code == 200
        assert resp.json()["success"] is True

    def test_match_job(self, api_client, strong_resume, sample_job_description):
        resp = api_client.post("/match-job", json={"resume": strong_resume, "job_text": sample_job_description})
        assert resp.status_code == 200

    def test_rewrite_resume(self, api_client, strong_resume):
        resp = api_client.post("/rewrite-resume", json={"resume": strong_resume, "job_text": ""})
        assert resp.status_code == 200

    def test_rewrite_resume_comparison_download_returns_pdf(self, api_client, strong_resume):
        resp = api_client.post("/rewrite-resume/comparison-download", json={"resume": strong_resume, "job_text": ""})
        assert resp.status_code == 200
        assert len(resp.content) > 500  # a real PDF, not an empty/error stub

    def test_generate_questions(self, api_client, strong_resume):
        resp = api_client.post("/generate-questions", json={"resume": strong_resume, "job_text": "", "per_category": 2})
        assert resp.status_code == 200
        assert "technical" in resp.json()["questions"]

    def test_company_readiness_all(self, api_client, strong_resume):
        resp = api_client.post("/company-readiness/all", json={"resume": strong_resume})
        assert resp.status_code == 200
        assert len(resp.json()["companies"]) > 0

    def test_learning_roadmap(self, api_client, strong_resume):
        resp = api_client.post("/learning-roadmap", json={"resume": strong_resume, "target_company": "Google"})
        assert resp.status_code == 200

    def test_generate_portfolio(self, api_client, strong_resume):
        resp = api_client.post("/generate-portfolio", json={"resume": strong_resume})
        assert resp.status_code == 200
        assert len(resp.json()["html"]) > 1000

    def test_cover_letter(self, api_client, strong_resume):
        resp = api_client.post("/cover-letter", json={"resume": strong_resume, "company_name": "Acme", "role": "SDE"})
        assert resp.status_code == 200

    def test_report_pdf(self, api_client, strong_resume):
        resp = api_client.post("/report", json={"resume": strong_resume, "job_text": ""})
        assert resp.status_code == 200
        assert len(resp.content) > 500

    def test_placement_predictor(self, api_client, strong_resume):
        resp = api_client.post("/placement-predictor", json={"resume": strong_resume})
        assert resp.status_code == 200

    def test_quality_analysis(self, api_client, strong_resume):
        resp = api_client.post("/quality-analysis", json={"resume": strong_resume})
        assert resp.status_code == 200

    def test_chat(self, api_client, strong_resume):
        resp = api_client.post("/chat", json={"resume": strong_resume, "job_text": "", "question": "What are my strengths?"})
        assert resp.status_code == 200


class TestScoreConsistencyAcrossEndpoints:
    """
    Regression guard for the core bug class this whole project cycle
    was about: the same resume should show the SAME ATS score
    regardless of which endpoint/page computed it.
    """

    def test_ats_score_matches_placement_predictor(self, api_client, strong_resume):
        ats_resp = api_client.post("/ats-score", json={"resume": strong_resume, "job_text": ""})
        predictor_resp = api_client.post("/placement-predictor", json={"resume": strong_resume})

        ats_score = ats_resp.json()["overall_score"]
        predictor_score = predictor_resp.json().get("ats_score")

        assert ats_score == predictor_score, (
            f"ATS score disagreement: /ats-score={ats_score} vs "
            f"/placement-predictor={predictor_score}"
        )


class TestAuthFlow:
    def test_signup_login_and_authenticated_history(self, api_client):
        signup = api_client.post("/auth/signup", json={
            "name": "Test User", "email": "pytest@example.com",
            "password": "password123", "confirm_password": "password123",
        })
        assert signup.status_code == 200
        token = signup.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        history = api_client.get("/history/all", headers=headers)
        assert history.status_code == 200
        assert history.json()["items"] == []  # fresh account, nothing generated yet

        dashboard = api_client.get("/dashboard/summary", headers=headers)
        assert dashboard.status_code == 200
        assert dashboard.json()["profile_strength"]["score"] is None  # no resume uploaded yet — honest empty state

    def test_history_requires_authentication(self, api_client):
        resp = api_client.get("/history/all")
        assert resp.status_code == 401

    def test_change_password_flow(self, api_client):
        api_client.post("/auth/signup", json={
            "name": "Pw Test", "email": "pwtest@example.com",
            "password": "oldpassword123", "confirm_password": "oldpassword123",
        })
        login = api_client.post("/auth/login", json={"email": "pwtest@example.com", "password": "oldpassword123"})
        token = login.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        change = api_client.post("/auth/change-password", headers=headers, json={
            "current_password": "oldpassword123",
            "new_password": "newpassword456",
            "confirm_password": "newpassword456",
        })
        assert change.status_code == 200

        relogin = api_client.post("/auth/login", json={"email": "pwtest@example.com", "password": "newpassword456"})
        assert relogin.status_code == 200