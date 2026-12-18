# AI Resume Analyzer & Placement Assistant
 
A full-stack placement-prep platform for students. Upload your resume once, and the app turns it into structured data that powers an ATS score, job-description matching, company readiness checks, interview preparation, a learning roadmap, and resume, cover letter and portfolio generators.
 
![Python](https://img.shields.io/badge/Python-3.10+-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-backend-009688?logo=fastapi&logoColor=white)
![React](https://img.shields.io/badge/React-frontend-61DAFB?logo=react&logoColor=black)
![SQLite](https://img.shields.io/badge/SQLite-database-003B57?logo=sqlite&logoColor=white)
![Tests](https://img.shields.io/badge/tests-116%20passing-brightgreen)
 
## Table of Contents
 
- [Why this project](#why-this-project)
- [Features](#features)
- [How it works](#how-it-works)
- [Tech stack](#tech-stack)
- [Project structure](#project-structure)
- [Getting started](#getting-started)
- [API overview](#api-overview)
- [Running the tests](#running-the-tests)
- [Design decisions](#design-decisions)
- [Known limitations](#known-limitations)
- [Roadmap](#roadmap)
 
## Why this project
 
Before placements, a student has to answer several questions about one resume: will it pass an automated screening, how well does it match a specific job, how ready am I for a given company, what will I be asked, and what should I learn next. Most tools answer one of these, usually with a number and no explanation.
 
This project answers all of them from a single upload, and every score comes with the reason behind it.
 
## Features
 
| Area | Feature | What it does |
|---|---|---|
| Understand | Resume parsing | Extracts name, contact details, LinkedIn/GitHub links, skills, education, projects, experience, certifications and languages from a PDF. Handles two-column layouts. |
| Understand | ATS score | 13 weighted categories, each with a score, a reason and suggestions. |
| Understand | Resume quality | Writing-quality checks (grammar, professionalism, achievements). |
| Improve | Resume optimizer | Strengthens weak phrasing, removes filler, fixes tone and grammar, and never adds a claim that is not already in the resume. Includes a before/after comparison with every change explained. |
| Improve | Cover letter | Company-specific letters that quote the job description and reference your real projects. Exports to PDF and DOCX. |
| Improve | Portfolio generator | A single downloadable HTML portfolio with a resume download and a contact form. |
| Match | Job match | Six scored categories, required vs preferred skills, strong vs weak matches, and suggested improvements. |
| Match | Company readiness | Readiness for Google, Microsoft, Amazon, Adobe, Oracle, Flipkart, Infosys, Accenture, TCS and Startups, with strengths, weaknesses, missing skills and hiring chances. |
| Prepare | Interview questions | Seven categories (technical, project, behavioral, HR, coding, system design, company-specific). Every question has a difficulty, expected answer, common mistakes and a preparation tip. |
| Prepare | Interview practice chat | Answer one question at a time and get a keyword "coverage check" against a reference answer. It is not a grade. |
| Prepare | Learning roadmap | A week-by-week plan with resources, practice projects and estimated hours. Driven by your resume, ATS result, target company or job description. |
| Prepare | Resume chatbot | Ask plain-English questions about your own resume. It answers from your parsed data. |
| Account | Auth and history | Sign up and log in with JWT. Logged-in users get a history of past uploads, matches and roadmaps, plus a dashboard. |
| Account | Export center | Download the ATS report, optimized resume, comparison report, interview questions, roadmap, company readiness report, cover letter and portfolio. |
 
## How it works
 
## System Architecture

```mermaid
flowchart TD
    A["React Frontend<br/>Resume Upload · Dashboard · Feature Pages"]
    B["FastAPI Backend<br/>Request Validation · API Routing"]
    C["Resume Processing<br/>PDF Extractor · Structured Resume Data"]
    D["Service Layer<br/>ATS · Job Matching · Interview Prep<br/>Company Readiness · Roadmap · Generators"]
    E[("SQLite Database<br/>Users · Analysis History")]

    A -->|"PDF Upload / JSON Requests"| B
    B --> C
    C -->|"Parsed Resume Dictionary"| D
    D -->|"Feature Results"| B
    B -->|"JSON Response"| A
    B <-->|"Authentication & History"| E

    classDef frontend fill:#dbeafe,stroke:#2563eb,color:#1e3a8a
    classDef backend fill:#d1fae5,stroke:#059669,color:#064e3b
    classDef service fill:#fef3c7,stroke:#d97706,color:#78350f
    classDef database fill:#f3e8ff,stroke:#9333ea,color:#581c87

    class A frontend
    class B,C backend
    class D service
    class E database
```

The core idea: **one PDF becomes one structured dictionary, and every feature is a separate function of that dictionary.**

 
The core idea: **one PDF becomes one structured dictionary, and every feature is a separate function of that dictionary.** The features do not depend on each other.
 
**Upload flow**
 
1. The browser sends the PDF to `POST /upload`.
2. The backend checks the file type, rejects files over 10 MB, and rejects empty files.
3. The file is written to a temporary file and read with PyMuPDF (text blocks with positions, plus hidden hyperlink annotations).
4. Extractor functions build the resume dictionary.
5. The temporary file is deleted in a `finally` block, whether or not parsing succeeded.
6. For logged-in users, the result is saved to history.
7. The dictionary is returned and kept in React Context. Each feature page then sends it back to the backend with its own request.
 
The backend does not keep the resume between requests. The browser holds it and sends it each time.
 
## Tech stack
 
**Backend**
 
| Technology | Used for |
|---|---|
| Python | All logic |
| FastAPI and Uvicorn | REST API and server |
| Pydantic | Request validation (`EmailStr` uses `email-validator`) |
| SQLAlchemy and SQLite | Users and history |
| python-jose, passlib and bcrypt | JWT tokens and password hashing |
| PyMuPDF (`fitz`) | Reading resume PDFs |
| ReportLab | Generating PDF reports and exports |
| python-docx | Cover letter `.docx` export |
| pytest and httpx | Testing |
 
**Frontend**
 
| Technology | Used for |
|---|---|
| React (Vite) | UI |
| React Router | Page navigation |
| React Context | Sharing the resume, user and theme across pages |
| Framer Motion | Animations |
| axios | API calls |
 
There is no LLM and no machine learning model anywhere in this project. See [Design decisions](#design-decisions).
 
## Project structure
 
```
backend/
  main.py                       routes, request models, CORS, logging
  pdf_extractor.py              PDF -> structured resume dict
  job_matcher.py                resume vs job description
  auth_routes.py                /auth/* endpoints
  auth_service.py               password hashing and JWT helpers
  database.py                   engine, session, init_db, get_db
  models.py                     User and history tables
  history_routes.py             /history/* endpoints
  history_service.py            save helpers used after each feature
  dashboard_service.py          builds the dashboard summary
  services/
    ats_engine.py               13-category ATS scoring
    text_analysis.py            shared helpers (bullet splitting, action verbs, metrics)
    resume_rewriter.py          optimizer and comparison report
    company_match.py            company profiles and readiness scoring
    interview_generator.py      interview question generation
    interview_practice_service.py   coverage check for practice answers
    chatbot.py                  intent matching over resume data
    roadmap_service.py          learning roadmap
    portfolio_service.py        portfolio HTML generator
    cover_letter_service.py     cover letter, PDF and DOCX
    quality_service.py          writing-quality scoring
    predictor_service.py        placement probability
    report_service.py           ATS report PDF
    pdf_export_service.py       interview, roadmap and company PDFs
  tests/                        pytest suite (conftest.py and test_*.py)
  requirements.txt
  pytest.ini
 
frontend/
  src/
    App.jsx, main.jsx           entry point and routes
    context/                    AuthContext, ThemeContext, ResumeContext
    services/api.js             shared axios instance
    components/                 layout, sidebar, navbar, Card
    pages/                      one file per feature
    styles/theme.css            dark and light theme variables
    utils/ats.js                small client-side helpers
```
 
## Getting started
 
### Prerequisites
 
- Python 3.10 or newer
- Node.js 18 or newer and npm
 
### 1. Backend
 
From the project root (PowerShell on Windows shown; on macOS/Linux use `source venv/bin/activate`):
 
```powershell
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload
```
 
The API runs at `http://127.0.0.1:8000`. Interactive API docs are at `http://127.0.0.1:8000/docs`.
 
The SQLite database file (`placement_assistant.db`) is created automatically on first start.
 
**Environment variable (recommended)**
 
```powershell
$env:JWT_SECRET_KEY="use-a-long-random-string-here"
```
 
If `JWT_SECRET_KEY` is not set, `auth_service.py` falls back to an insecure development secret. Always set your own value before deploying.
 
### 2. Frontend
 
In a second terminal:
 
```powershell
cd frontend
npm install
npm run dev
```
 
The app runs at `http://localhost:5173`. The backend's CORS setting currently allows only this origin.
 
### 3. Use it
 
1. Open `http://localhost:5173`.
2. Upload a PDF resume.
3. Optionally sign up or log in to keep a history.
4. Open any feature from the sidebar.
 
## API overview
 
Interactive documentation for every route is generated by FastAPI at `/docs`. The main endpoints:
 
| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/upload` | Parse a PDF resume (PDF only, max 10 MB) |
| POST | `/ats-score` | ATS score with category breakdown |
| POST | `/match-job` | Resume vs job description |
| POST | `/rewrite-resume` | Optimized resume with a change log |
| POST | `/rewrite-resume/download` | Clean optimized resume PDF |
| POST | `/rewrite-resume/comparison-download` | Before/after comparison PDF |
| POST | `/generate-questions` | Interview questions by category |
| POST | `/interview-practice/next-question` | Next practice question |
| POST | `/interview-practice/score-answer` | Coverage check for an answer |
| POST | `/chat` | Resume chatbot |
| POST | `/company-readiness`, `/company-readiness/all` | Readiness for one or all companies |
| POST | `/learning-roadmap` | Roadmap from resume, company or job description |
| POST | `/quality-analysis` | Writing-quality analysis |
| POST | `/generate-portfolio` | Portfolio HTML |
| POST | `/cover-letter` | Cover letter text |
| POST | `/placement-predictor` | Placement probability |
| POST | `/report` | Full ATS report PDF |
| GET | `/dashboard/summary` | Dashboard data (login required) |
| POST | `/auth/signup`, `/auth/login` | Create an account, log in |
| POST | `/auth/forgot-password`, `/auth/reset-password` | Password reset flow |
| PATCH | `/auth/settings`, `/auth/profile` | Theme, accent colour and profile |
| POST | `/auth/change-password` | Change password (login required) |
| GET | `/history/all` | Combined history (login required) |
| DELETE | `/history/{type}/{id}` | Delete a history item (login required) |
 
Example:
 
```bash
curl -X POST http://127.0.0.1:8000/ats-score \
  -H "Content-Type: application/json" \
  -d '{"resume": {"name": "Jordan", "email": "jordan@example.com", "skills": ["Python", "React"]}, "job_text": ""}'
```
 
Response (shortened):
 
```json
{
  "success": true,
  "overall_score": 41,
  "categories": [
    {
      "key": "skills_match",
      "label": "Skills Match",
      "score": 20,
      "weight": 11,
      "points_earned": 2,
      "points_max": 11,
      "explanation": "2 skill(s) listed (target: 10+ for strong ATS keyword coverage).",
      "suggestions": ["List 8 more relevant technical skills — aim for 10+"]
    }
  ],
  "strengths": [],
  "weaknesses": [],
  "top_improvements": []
}
```
 
## Running the tests
 
```powershell
cd backend
python -m pytest
```
 
The suite has 116 tests:
 
- **Unit tests** call a service function directly with a crafted resume.
- **Integration tests** use FastAPI's `TestClient`, so routing, validation, authentication and the database are exercised together.
 
Integration tests use a throwaway SQLite file, so they never touch your real data. Some tests are regression tests for specific bugs, for example a fabricated "R" skill, bullet markers that were not recognized, and a check that `/ats-score` and `/placement-predictor` return the same score for the same resume.
 
Useful commands:
 
```powershell
python -m pytest --lf                 # re-run only the tests that failed last time
python -m pytest -x                   # stop at the first failure
python -m pytest -k "ats"             # run tests whose name contains "ats"
```
 
## Design decisions
 
**No LLM or ML model.** Every score and every generated sentence comes from rules: regular expressions, keyword matching and weighted formulas. This tool tells people how ready they are for a job, so I did not want any part of it to be able to invent a skill or an achievement. Every number traces back to code that can be read and tested.
 
The cost is that rules only see words and structure. They cannot tell that "built RESTful services" and "API development" mean almost the same thing.
 
**One shared dictionary, many independent features.** Features never call each other. They only read the parsed resume. This keeps each feature easy to test, but it also means a parser bug affects every feature, so shared logic lives in one place (`services/text_analysis.py`).
 
**One ATS engine.** The ATS score used to be calculated in several places that disagreed. It now has a single implementation, and a test checks that endpoints agree.
 
**Explanations are required.** No ATS category may return a bare number. Each one returns the evidence behind it, for example "3 of 8 bullets open with a strong action verb".
 
**The optimizer never fabricates.** It only rephrases, removes filler and reorders what is already there. It does not add metrics, technologies or experience.
 
## Known limitations
 
- SQLite does not handle many simultaneous writers well. PostgreSQL would be needed for real traffic.
- There is no rate limiting, caching or background job queue. PDF parsing and generation run inside the request.
- Forgot-password does not send email, because no email service is configured. The reset link is returned in the API response for development only. Do not deploy it this way.
- CORS allows only `http://localhost:5173`, and the JWT secret has a development fallback. Both need configuration before deployment.
- Most routes return errors as HTTP 200 with `"success": false`, and many still return the raw exception text.
- There is no OCR, so scanned or image-only PDFs extract no text. Parsing is English-only, and column detection handles two columns at most.
- Scoring weights are hand-picked, not fitted to hiring data. The interview practice result is a keyword coverage check, not a quality grade.
- The company profiles and interview question banks are hand-written and finite.
- There are no frontend tests, no Docker setup and no CI pipeline.
 
## Roadmap
 
- [ ] Send password-reset emails and remove the development reset link
- [ ] Require `JWT_SECRET_KEY` and read CORS origins from the environment
- [ ] Return proper HTTP status codes and add a global error handler
- [ ] Add rate limiting
- [ ] Move to PostgreSQL with Alembic migrations
- [ ] Cache ATS scores and move PDF generation to background workers
- [ ] OCR fallback for scanned resumes
- [ ] Frontend tests, Docker setup and CI
 
## Contributing
 
Run the backend tests before opening a pull request, and add a test for any bug you fix.

## Security & Privacy

- Resume files are processed using temporary files during upload.
- Temporary files are deleted after parsing, including when an error occurs.
- The backend does not retain parsed resume data between feature requests. The frontend sends the resume data with each request.
- Logged-in users can save analysis results and feature history.
- Passwords are hashed before storage.
- Authentication is handled using JWT tokens.

This project is intended for educational and portfolio use. Production deployment requires additional security configuration, including a secure JWT secret, restricted CORS origins, rate limiting, and a secure password-reset mechanism.

## License

This project is currently developed for educational and portfolio purposes.

If you intend to permit reuse, modification, or redistribution, add an appropriate open-source license such as MIT and include the corresponding `LICENSE` file in the repository.

## Author

**Purini Durgamma**

- GitHub: [23BCE9315](https://github.com/23BCE9315)
- LinkedIn: [Purini Durgamma](https://linkedin.com/in/purini-durgamma-a70510298)

## Acknowledgements

- FastAPI for the backend framework.
- React and Vite for the frontend development environment.
- PyMuPDF for PDF text extraction.
- SQLAlchemy and SQLite for database management.
- ReportLab and python-docx for document generation.
- pytest and httpx for automated testing.
