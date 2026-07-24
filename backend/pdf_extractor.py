import re
import fitz  # PyMuPDF


# ─────────────────────────────────────────────
# KNOWN SECTION HEADINGS
# Used both to detect column layout starting points
# and to guard against section headers being picked up
# as names or bleeding across section boundaries.
# ─────────────────────────────────────────────
# ─────────────────────────────────────────────
# SECTION HEADING SYNONYMS
# extract_section() used to require an EXACT match against a single
# heading string — "Experience" would never match a resume that
# titled the section "Work Experience," "Professional Experience,"
# "Employment History," or "Internships," all of which are common in
# the wild. Each canonical field extract_section() is called with now
# maps to every variant it should recognize; SECTION_HEADINGS (used
# for boundary detection — "stop collecting when you hit ANY known
# heading") is derived from this so the two can never drift out of
# sync with each other.
# ─────────────────────────────────────────────
SECTION_HEADING_SYNONYMS = {
    "education": [
        "education", "academic background", "academic qualifications",
        "academics", "educational qualifications", "academic details",
    ],
    "experience": [
        "experience", "work experience", "professional experience",
        "employment history", "employment", "internships",
        "internship experience", "work history", "professional background",
        "technical training", "training",
    ],
    "projects": [
        "projects", "personal projects", "academic projects",
        "key projects", "project experience", "notable projects",
        "technical projects",
    ],
    "certifications": [
        "certifications", "certification", "licenses & certifications",
        "licenses and certifications", "courses & certifications",
        "courses and certifications",
    ],
    "summary": [
        "professional summary", "profile summary", "career summary",
        "summary", "objective", "about me", "career objective",
    ],
    "languages": ["languages", "language", "languages known"],
}

# Flat list of every recognized heading variant, plus a few
# standalone ones with no synonym group of their own — used to
# detect "this line is a section boundary" regardless of which
# canonical field is currently being extracted.
SECTION_HEADINGS = sorted(set(
    variant for variants in SECTION_HEADING_SYNONYMS.values() for variant in variants
) | {
    "contact", "skills", "technical skills", "achievements",
    "interests", "hobbies", "references", "declaration",
})

KNOWN_SKILLS = [
    # Core languages
    "Python", "Java", "C", "C++", "C#", "JavaScript", "TypeScript",
    "Go", "Rust", "Kotlin", "Swift", "PHP", "Ruby", "Scala", "R",
    "MATLAB", "Perl", "Dart", "Shell Scripting", "Bash",

    # Web frontend
    "HTML", "CSS", "SASS", "Tailwind", "Bootstrap", "React", "Redux",
    "Angular", "Vue", "Next.js", "Nuxt.js", "jQuery", "Svelte",
    "Webpack", "Vite",

    # Backend / frameworks
    "Node.js", "Express", "FastAPI", "Flask", "Django", "Spring Boot",
    "Spring", ".NET", "ASP.NET", "Laravel", "Ruby on Rails", "NestJS",
    "GraphQL", "REST API", "gRPC", "Socket.IO", "WebSockets",

    # Mobile
    "Flutter", "React Native", "Android", "iOS", "SwiftUI", "Jetpack Compose",

    # Databases
    "MongoDB", "MySQL", "PostgreSQL", "SQLite", "SQL", "Redis", "Cassandra",
    "DynamoDB", "Firebase", "Oracle", "MariaDB", "Elasticsearch",
    "SQLAlchemy", "Prisma", "Mongoose",

    # Cloud / DevOps
    "AWS", "Azure", "GCP", "Docker", "Kubernetes", "Terraform",
    "Jenkins", "CI/CD", "Ansible", "Nginx", "Linux", "Git", "GitHub",
    "GitLab", "Bitbucket", "Postman",

    # Data / ML / AI
    "TensorFlow", "PyTorch", "Keras", "NumPy", "Pandas",
    "Scikit-learn", "OpenCV", "NLTK", "Hugging Face", "Matplotlib",
    "Seaborn", "Power BI", "Tableau", "Machine Learning",
    "Deep Learning", "NLP", "Computer Vision", "Data Science",
    "Data Analysis", "Big Data", "Hadoop", "Spark", "Apache Kafka",

    # CS fundamentals / concepts
    "Data Structures", "Algorithms", "OOP", "DBMS", "Operating Systems",
    "Computer Networks", "System Design", "Microservices", "Agile",
    "Scrum", "JWT Authentication", "OAuth", "Testing", "Unit Testing",
    "Selenium", "Jest", "PyTest",
]


# ─────────────────────────────────────────────
# COLUMN-AWARE TEXT EXTRACTION
# ─────────────────────────────────────────────
def _extract_page_blocks(page):
    """
    Returns a list of (x0, y0, x1, y1, text) tuples for a page,
    using PyMuPDF's block-level extraction. Blocks with empty
    text are skipped.
    """
    raw_blocks = page.get_text("blocks")
    blocks = []

    for b in raw_blocks:
        x0, y0, x1, y1, text = b[0], b[1], b[2], b[3], b[4]
        text = text.strip()
        if text:
            blocks.append((x0, y0, x1, y1, text))

    return blocks


def _detect_columns(blocks, page_width):
    """
    Detects whether a page is laid out in two columns by looking
    for a horizontal gap in block LEFT-EDGE (x0) positions roughly
    around the page's midline. Returns (is_two_column, split_x).

    Heuristic: collect each block's x0. If there's a cluster of x0
    values clearly left of center and another cluster clearly right
    of center, with a gap between them, treat it as two columns and
    split at the gap's midpoint.

    Uses x0 rather than the block's horizontal MIDPOINT
    ((x0+x1)/2) deliberately. A genuinely single-column page can
    still contain blocks of very different widths — e.g. a bullet's
    first line spanning nearly the full page width (x0=65, x1=541)
    next to a short hyphen-wrapped continuation line from the line
    above (x0=77, x1=163). The full-width block's midpoint (~303)
    lands just right of a 595pt page's center, which used to get it
    misclassified as belonging to a phantom second column — even
    though its left edge sits at the same left margin as everything
    else on the page. That misdetection caused real documents (see
    hyphenated multi-line bullets in Technical Training / Projects
    sections) to have blocks silently reordered: the "real" column's
    text was emitted first, then the few misclassified continuation
    fragments got appended at the very end of the page's text,
    landing after unrelated later sections. x0 doesn't have this
    problem because a genuine second column has a consistently
    different LEFT starting edge, regardless of how wide any
    individual block within it happens to be.
    """
    if not blocks:
        return False, None

    x0_values = sorted(b[0] for b in blocks)
    page_mid = page_width / 2

    left_points = [x for x in x0_values if x < page_mid]
    right_points = [x for x in x0_values if x >= page_mid]

    # Need a meaningful number of blocks on both sides to call it
    # a genuine two-column layout, not just a stray heading/footer.
    if len(left_points) < 3 or len(right_points) < 3:
        return False, None

    left_max = max(left_points)
    right_min = min(right_points)

    # A real column gap means the rightmost "left" block's left edge
    # sits well before the leftmost "right" block's left edge.
    gap = right_min - left_max
    if gap < page_width * 0.04:
        return False, None

    split_x = (left_max + right_min) / 2
    return True, split_x


def _sort_blocks_top_to_bottom(blocks):
    return sorted(blocks, key=lambda b: (round(b[1], 1), b[0]))


def _blocks_to_text(blocks):
    """
    Joins a sorted list of blocks into clean text, preserving
    paragraph breaks between blocks (PyMuPDF blocks already
    represent paragraph-like chunks).
    """
    parts = []
    for b in blocks:
        text = b[4].strip()
        # Normalize internal whitespace but keep explicit line
        # breaks the block already contains.
        text = re.sub(r"[ \t]+", " ", text)
        parts.append(text)
    return "\n\n".join(parts)


def extract_text_column_aware(doc):
    """
    Extracts text from a PyMuPDF document, detecting a two-column
    layout per page and reading the left column fully (top to
    bottom) before the right column. Falls back to single-column
    (simple top-to-bottom) reading when no clear column split is
    found on a page.

    Also detects the largest-font text on the first page (almost
    always the candidate's name in resume templates, including
    multi-column ones where the name isn't the first line read)
    and prepends it as a clean first line, so extract_name() can
    rely on font-size signal rather than reading order alone.

    Returns the full document's clean text as a single string,
    with paragraph breaks preserved and pages separated by a
    blank line.
    """
    page_texts = []
    name_hint = _detect_name_by_font_size(doc)

    for page in doc:
        page_width = page.rect.width
        blocks = _extract_page_blocks(page)

        if not blocks:
            continue

        is_two_column, split_x = _detect_columns(blocks, page_width)

        if is_two_column:
            left_blocks = [b for b in blocks if b[0] < split_x]
            right_blocks = [b for b in blocks if b[0] >= split_x]

            left_sorted = _sort_blocks_top_to_bottom(left_blocks)
            right_sorted = _sort_blocks_top_to_bottom(right_blocks)

            ordered_blocks = left_sorted + right_sorted
        else:
            ordered_blocks = _sort_blocks_top_to_bottom(blocks)

        page_texts.append(_blocks_to_text(ordered_blocks))

    full_text = "\n\n".join(page_texts)

    if name_hint:
        full_text = f"{name_hint}\n\n{full_text}"

    return full_text


def _detect_name_by_font_size(doc):
    """
    Scans the first page for the span(s) with the largest font
    size and returns them joined as a single line. Resume names
    are almost always rendered in the largest font on the page,
    regardless of which column or reading-order position they
    occupy, making this far more reliable than positional
    heuristics for name detection.
    """
    if len(doc) == 0:
        return ""

    page = doc[0]
    page_dict = page.get_text("dict")

    spans_by_size = {}

    for block in page_dict.get("blocks", []):
        for line in block.get("lines", []):
            for span in line.get("spans", []):
                text = span.get("text", "").strip()
                if not text:
                    continue
                size = round(span.get("size", 0), 1)
                spans_by_size.setdefault(size, []).append((span["bbox"][1], text))

    if not spans_by_size:
        return ""

    largest_size = max(spans_by_size.keys())
    largest_spans = spans_by_size[largest_size]

    # Require a minimum size so we don't mistake body text for a
    # name on resumes with little font variation.
    if largest_size < 18:
        return ""

    # Sort by vertical position to preserve word order (e.g. first
    # name above last name in stacked layouts) and join.
    largest_spans.sort(key=lambda s: s[0])
    candidate = " ".join(text for _, text in largest_spans).strip()

    # Guard against the largest text being a heading or non-name
    # artifact rather than an actual name.
    if not candidate or _is_section_heading_line(candidate):
        return ""

    if any(ch.isdigit() for ch in candidate) or "@" in candidate:
        return ""

    return candidate


def extract_summary(text):
    """
    Was entirely missing before — parse_resume() never had a
    "summary" key at all, so this content was silently dropped from
    every downstream feature (optimizer PDF, cover letters, chatbot)
    even when a resume clearly had one, like a Profile Summary.
    Synonym matching (Professional/Profile/Career Summary,
    Objective, About Me) is handled by extract_section itself now —
    see SECTION_HEADING_SYNONYMS.
    """
    return extract_section(text, "summary")


def extract_certifications(text):
    """
    Was already read by report_service.py, chatbot.py, and
    predictor_service.py (`resume.get("certifications")`) — but
    parse_resume() never actually populated this key, so those
    existing features were silently non-functional for every resume
    that had certifications, this one included.
    """
    return extract_section(text, "certifications")


def extract_languages(text):
    return extract_section(text, "languages")


def extract_text_from_pdf(path_or_stream):
    """
    Convenience entry point: opens a PDF (path or byte stream)
    with PyMuPDF and returns column-aware extracted text, ready
    to be passed into parse_resume(text).
    """
    doc = fitz.open(path_or_stream) if isinstance(path_or_stream, str) \
        else fitz.open(stream=path_or_stream, filetype="pdf")

    try:
        return extract_text_column_aware(doc)
    finally:
        doc.close()


def extract_pdf_text_and_links(path_or_stream):
    """
    Like extract_text_from_pdf(), but also returns the LinkedIn/GitHub
    hyperlink targets found in the PDF's actual link annotations (see
    extract_hyperlinks_from_doc()) — the only reliable way to recover
    a link that's attached to the word "LinkedIn"/"GitHub" rather than
    printed as visible text. main.py's /upload endpoint uses this
    instead of extract_text_from_pdf() so it can merge doc-based links
    into the parsed resume, falling back to parse_resume()'s own
    text-based regex extraction (extract_linkedin/extract_github)
    only when the PDF has no such hyperlink annotation at all.
    """
    doc = fitz.open(path_or_stream) if isinstance(path_or_stream, str) \
        else fitz.open(stream=path_or_stream, filetype="pdf")

    try:
        text = extract_text_column_aware(doc)
        links = extract_hyperlinks_from_doc(doc)
    finally:
        doc.close()

    return text, links


# ─────────────────────────────────────────────
# FIELD EXTRACTION
# ─────────────────────────────────────────────
def extract_email(text):
    match = re.search(r'[\w\.-]+@[\w\.-]+\.\w+', text)
    return match.group(0) if match else ""


def extract_phone(text):
    match = re.search(r'(\+?\d[\d\s-]{8,15}\d)', text)
    return match.group(0) if match else ""


def _normalize_url(url: str) -> str:
    url = url.strip().rstrip(".,;:)|")
    if not re.match(r'^https?://', url, re.IGNORECASE):
        url = "https://" + url
    return url


def extract_linkedin(text):
    """
    Text-based fallback: finds a literal LinkedIn URL if the resume
    prints one as visible text (e.g. "linkedin.com/in/jane-doe").
    This is a fallback because many resume templates instead render
    "LinkedIn" as a hyperlinked word with no visible URL text at all
    — that case is only recoverable by reading the PDF's hyperlink
    annotations directly, which is what extract_hyperlinks_from_doc()
    (below) does. parse_resume() only has plain text to work with, so
    it can't see hyperlink targets; the caller (main.py's /upload)
    merges in the doc-based result afterward, preferring it.
    """
    match = re.search(r'(https?://)?(www\.)?linkedin\.com/[^\s,|]+', text, re.IGNORECASE)
    return _normalize_url(match.group(0)) if match else ""


def extract_github(text):
    """Text-based fallback for a literal GitHub URL — see extract_linkedin()'s docstring."""
    match = re.search(r'(https?://)?(www\.)?github\.com/[^\s,|]+', text, re.IGNORECASE)
    return _normalize_url(match.group(0)) if match else ""


def extract_hyperlinks_from_doc(doc):
    """
    Scans every page's actual hyperlink annotations (not just visible
    text) for LinkedIn/GitHub URIs. This is what correctly recovers a
    link when the resume shows only the word "LinkedIn" or "GitHub"
    with the real URL attached as a clickable hyperlink rather than
    printed out — the common case in polished resume templates, and
    one that pure text extraction can never see.
    """
    links = {"linkedin": "", "github": ""}
    for page in doc:
        try:
            page_links = page.get_links()
        except Exception:
            continue
        for link in page_links:
            uri = link.get("uri")
            if not uri:
                continue
            low = uri.lower()
            if not links["linkedin"] and "linkedin.com" in low:
                links["linkedin"] = uri
            elif not links["github"] and "github.com" in low:
                links["github"] = uri
    return links


def _is_section_heading_line(line):
    """
    True if the line is (or consists entirely of) a known section
    heading, so it can never be mistaken for a person's name and
    never leak across section boundaries.
    """
    normalized = line.strip().lower().strip(":").strip()
    if not normalized:
        return False

    if normalized in SECTION_HEADINGS:
        return True

    # Also catch lines that are just a heading plus a stray word,
    # e.g. "About Me Education" produced by column interleaving.
    words = normalized.split()
    if all(
        any(w in heading.split() for heading in SECTION_HEADINGS)
        for w in words
    ) and len(words) <= 4:
        return True

    return False


def extract_name(text):
    """
    Finds the most likely candidate name. Prefers the name-hint
    line injected at the top of the text by font-size detection
    (see _detect_name_by_font_size), since that's a far more
    reliable signal than reading order on multi-column resumes.
    Falls back to scanning for a short, multi-word, heading-free
    line if no hint is present or it doesn't qualify.
    """
    lines = text.split("\n")

    if lines and lines[0].strip():
        hint = lines[0].strip()
        if (
            len(hint) < 60
            and len(hint.split()) >= 2
            and "@" not in hint
            and not any(ch.isdigit() for ch in hint)
            and not _is_section_heading_line(hint)
        ):
            return hint

    for line in lines:
        candidate = line.strip()

        if not candidate:
            continue

        if len(candidate) >= 40:
            continue

        if "@" in candidate or any(ch.isdigit() for ch in candidate):
            continue

        if len(candidate.split()) < 2:
            continue

        if _is_section_heading_line(candidate):
            continue

        return candidate

    return ""


def extract_skills(text):
    """
    Matches each known skill against the resume text using strict
    word-boundary matching — NOT substring containment. This used to
    be `if skill.lower() in lower`, which meant single/short-letter
    skills like "R" or "C" would false-positive on almost any resume
    (e.g. "R" matches inside "career", "programming", "GJC"; "C"
    matches inside "Computer", "Science", "CGPA"). That bug meant the
    optimizer could silently add a skill to someone's resume that
    they never actually listed — a real integrity problem for a tool
    whose whole premise is "never invents skills."

    Using `(?<![A-Za-z0-9])...(?![A-Za-z0-9])` instead of `\\b` because
    skill names containing symbols (e.g. "C++", "Node.js") don't get
    a reliable trailing `\\b` — `\\b` only fires on a word/non-word
    transition, and "+"/"." are already non-word characters, so `\\b`
    right after them doesn't behave as expected. The lookaround
    approach works uniformly regardless of what surrounds the skill
    (space, comma, punctuation, end of string).
    """
    found = []
    for skill in KNOWN_SKILLS:
        # Allow up to 2 trailing digits so common version suffixes
        # (HTML5, CSS3) still match, without reopening the substring
        # bug: the boundary check after those digits still requires
        # a genuine non-alphanumeric edge, so "R2D2" still can't
        # match the "R" skill (a letter immediately follows the "2").
        pattern = r"(?<![A-Za-z0-9])" + re.escape(skill) + r"\d{0,2}(?![A-Za-z0-9])"
        if re.search(pattern, text, re.IGNORECASE):
            found.append(skill)
    return sorted(set(found))


def _strip_leaked_headings(section_text):
    """
    Removes any other known section heading words that leaked into
    an extracted section's text (which can happen if upstream
    column detection still misorders a stray block). Operates
    line-by-line so legitimate content lines are untouched.

    Also drops bare page-number lines (e.g. a standalone "2"). These
    come from the page's footer block; they only ever end up inside
    a section's collected text when that section happens to be the
    last thing on the page, since extract_section() has no next
    heading to stop at and so collects everything through the end
    of the page's content, footer included.
    """
    cleaned_lines = []

    for line in section_text.split("\n"):
        stripped = line.strip()
        if _is_section_heading_line(line):
            continue
        if re.fullmatch(r"\d{1,3}", stripped):
            continue
        cleaned_lines.append(line)

    return "\n".join(cleaned_lines).strip()


def extract_section(text, heading):
    """
    Extracts the text belonging to a named section by scanning
    line-by-line: finds the line that *is* the given heading (or any
    recognized synonym of it — see SECTION_HEADING_SYNONYMS; e.g.
    calling this with "Experience" also matches a resume section
    literally titled "Work Experience" or "Internships"), then
    collects every line until the next standalone heading line, end
    of text, or a blank-line gap into another known heading.

    Only the FIRST matching heading line is ever used as the start
    boundary, which is also what keeps this duplicate-safe: even if
    a resume's raw text somehow contained the same heading twice
    (e.g. a repeated header on a multi-page ATS template), content
    is only ever collected once, from the first occurrence.

    If the heading (or none of its synonyms) ever appears as its own
    line, returns "" rather than guessing at a fragment, so the
    frontend can correctly show "no projects detected" instead of
    leaked unrelated text.
    """
    lines = text.split("\n")
    heading_norm = heading.strip().lower()
    candidates = SECTION_HEADING_SYNONYMS.get(heading_norm, [heading_norm])

    start_idx = None
    for i, line in enumerate(lines):
        if line.strip().lower().strip(":") in candidates:
            start_idx = i
            break

    if start_idx is None:
        return ""

    collected = []
    for line in lines[start_idx + 1:]:
        stripped = line.strip()

        if stripped and _is_section_heading_line(stripped):
            break

        collected.append(line)

    section_text = "\n".join(collected).strip()
    section_text = re.sub(r"\n{3,}", "\n\n", section_text)
    return _strip_leaked_headings(section_text)


# ─────────────────────────────────────────────
# MAIN PARSER
# ─────────────────────────────────────────────
def parse_resume(text):
    return {
        "name": extract_name(text),
        "email": extract_email(text),
        "phone": extract_phone(text),
        "linkedin": extract_linkedin(text),
        "github": extract_github(text),
        "skills": extract_skills(text),
        "summary": extract_summary(text),
        "education": extract_section(text, "Education"),
        "projects": extract_section(text, "Projects"),
        "experience": extract_section(text, "Experience"),
        "certifications": extract_certifications(text),
        "languages": extract_languages(text),
        "raw_text": text,
    }