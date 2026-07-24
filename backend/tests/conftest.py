"""
conftest.py

Shared pytest fixtures for the backend test suite. Fixtures use
resume dicts shaped exactly like what pdf_extractor.parse_resume()
actually returns (same keys, same "•"/"–"-bulleted string format for
projects/experience/education), not simplified stand-ins — several
of the bugs found this project cycle (the en-dash bullet-splitting
bug, the gerund-verb cover letter bug) only reproduce with resume
text shaped the way a real parsed resume looks.
"""

import sys
import os

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import pytest


@pytest.fixture
def strong_resume():
    """
    A resume with genuinely well-written bullets (strong action
    verbs, no filler) — used to confirm the optimizer correctly
    makes NO changes when there's nothing to fix, and that scoring
    reflects a solid resume without inflating or deflating it.
    """
    return {
        "name": "Jordan Rivera",
        "email": "jordan.rivera@example.com",
        "phone": "555-123-4567",
        "linkedin": "https://linkedin.com/in/jordanrivera",
        "github": "https://github.com/jordanrivera",
        "summary": "Computer Science student with a strong interest in backend systems and distributed computing.",
        "skills": ["Python", "React", "FastAPI", "MongoDB", "Docker", "Git", "SQL", "AWS"],
        "education": "• State University, B.Tech Computer Science, 2022-2026, CGPA 8.5",
        "projects": (
            "• Order Tracking System React, FastAPI, MongoDB\n"
            "– Built a real-time order tracking platform serving 500+ concurrent users.\n"
            "– Reduced average API response time by 40% through query optimization and caching.\n"
            "• Live Chat App React, Node.js, Socket.IO\n"
            "– Developing a real-time chat application with message persistence and typing indicators."
        ),
        "experience": "• Backend Intern – Acme Corp\n– Improved deployment pipeline reliability, cutting failed deploys by 60%.",
        "certifications": "• AWS Certified Cloud Practitioner",
        "languages": "• English",
    }


@pytest.fixture
def weak_resume():
    """
    A resume with genuinely weak/filler-heavy bullets and no formal
    experience — used to confirm the optimizer and ATS engine
    correctly flag real problems rather than passing everything.
    """
    return {
        "name": "Sam Lee",
        "email": "sam.lee@example.com",
        "phone": "",
        "linkedin": "",
        "github": "",
        "summary": "",
        "skills": ["Python", "React"],
        "education": "• Community College, Associate Degree",
        "projects": (
            "• Chat App React, Node.js\n"
            "– I was responsible for helping with the backend of the application in order to make it work properly.\n"
            "– Worked on the database design and basically did some testing as well."
        ),
        "experience": "",
        "certifications": "",
        "languages": "",
    }


@pytest.fixture
def minimal_resume():
    """An almost-empty resume — used to confirm every service degrades gracefully instead of crashing."""
    return {
        "name": "Test User",
        "email": "test@example.com",
        "skills": [],
        "education": "",
        "projects": "",
        "experience": "",
        "certifications": "",
        "languages": "",
        "summary": "",
    }


@pytest.fixture
def sample_job_description():
    return (
        "We are hiring a Software Engineer Intern.\n"
        "Requirements:\n"
        "- Bachelor's degree in Computer Science or related field\n"
        "- Strong knowledge of React, Node.js, and MongoDB\n"
        "- Experience with REST APIs and Git\n"
        "- Must have solid Data Structures and Algorithms fundamentals\n"
        "\n"
        "Preferred Qualifications:\n"
        "- Experience with Docker and AWS is a plus\n"
        "- Familiarity with CI/CD pipelines\n"
    )


@pytest.fixture
def api_client():
    """
    A TestClient wired to a throwaway in-memory-ish SQLite file so
    tests never touch the real placement_assistant.db. Each test
    using this fixture gets a fresh, isolated database.
    """
    import database
    from sqlalchemy import create_engine

    test_db_path = "./test_pytest_temp.db"
    if os.path.exists(test_db_path):
        os.remove(test_db_path)

    database.engine.dispose()
    database.engine = create_engine(f"sqlite:///{test_db_path}", connect_args={"check_same_thread": False})
    database.SessionLocal.configure(bind=database.engine)

    import main
    from fastapi.testclient import TestClient

    database.init_db()
    client = TestClient(main.app)

    yield client

    if os.path.exists(test_db_path):
        os.remove(test_db_path)