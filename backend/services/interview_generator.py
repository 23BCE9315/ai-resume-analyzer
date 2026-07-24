
"""
interview_generator.py

Deterministic interview question generation. Builds questions from
the candidate's detected skills, projects, and experience, plus
JD-specific questions when a job description is supplied. No
external API calls — fully rule-based with a curated question bank
per technology/category.

Every question includes: difficulty, expected answer, common
mistakes, and preparation tips — not just a question and a one-line
"ideal answer" hint.
"""

import re
from typing import Dict, Any, List

# ─────────────────────────────────────────────
# TECHNICAL QUESTION BANK
# Keyed by skill/technology name (lowercase). Each entry is
# (question, difficulty, expected_answer, common_mistakes, prep_tip).
# ─────────────────────────────────────────────
TECHNICAL_BANK = {
    "python": [
        ("What is the difference between a list and a tuple in Python?", "Easy",
         "Lists are mutable and tuples are immutable; tuples are generally faster and used for fixed collections.",
         "Saying they're 'basically the same' without mentioning mutability, or not knowing when to prefer one over the other.",
         "Be ready with a concrete example of when immutability matters (e.g. using a tuple as a dict key)."),
        ("Explain Python's GIL (Global Interpreter Lock).", "Medium",
         "The GIL allows only one thread to execute Python bytecode at a time, which affects multi-threaded CPU-bound performance.",
         "Confusing the GIL with a limitation on all concurrency — I/O-bound multithreading and multiprocessing are unaffected.",
         "Know the workaround (multiprocessing for CPU-bound work) — interviewers often ask this as a follow-up."),
        ("What are decorators in Python and when would you use one?", "Medium",
         "A decorator wraps a function to extend its behavior without modifying its code, commonly used for logging, timing, or access control.",
         "Not being able to write a simple decorator from scratch when asked, or confusing decorators with regular function composition.",
         "Practice writing a basic @timer or @logger decorator by hand — this is a very common live-coding follow-up."),
    ],
    "java": [
        ("What is the difference between JDK, JRE, and JVM?", "Easy",
         "JDK is the development kit, JRE is the runtime environment, and JVM is the virtual machine that executes bytecode.",
         "Using the three terms interchangeably without explaining the containment relationship (JDK includes JRE includes JVM).",
         "Draw the relationship out (JDK > JRE > JVM) if asked to whiteboard it."),
        ("Explain method overloading vs overriding in Java.", "Easy",
         "Overloading is same method name with different parameters in the same class; overriding redefines a parent class method in a subclass.",
         "Mixing up which one is resolved at compile-time (overloading) vs runtime (overriding).",
         "Have a one-line example of each ready — interviewers often want to see the syntax, not just the definition."),
        ("What are Java's access modifiers and how do they differ?", "Medium",
         "public, private, protected, and default control visibility of classes/methods/fields across packages and subclasses.",
         "Forgetting that 'default' (no modifier) has package-level visibility, not the most restrictive level.",
         "Memorize the visibility matrix (same class / same package / subclass / everywhere) — it's asked often and easy to mix up."),
    ],
    "c": [
        ("What is the difference between malloc() and calloc()?", "Medium",
         "malloc allocates uninitialized memory; calloc allocates and zero-initializes it, and also takes element count and size separately.",
         "Assuming malloc'd memory is zeroed by default — it isn't, and reading it before initializing is undefined behavior.",
         "Be ready to explain why forgetting to free() allocated memory causes a leak, and how realloc() fits in."),
        ("Explain pointers and pointer arithmetic in C.", "Medium",
         "A pointer stores a memory address; arithmetic on pointers moves by the size of the pointed-to type, useful for array traversal.",
         "Forgetting that pointer + 1 advances by sizeof(type), not by 1 byte, leading to off-by-a-multiple errors.",
         "Practice explaining array-pointer equivalence (arr[i] is *(arr + i)) — a classic follow-up."),
    ],
    "react": [
        ("Explain React Hooks and why they were introduced.", "Medium",
         "Hooks let functional components use state and lifecycle features without writing class components, improving code reuse and readability.",
         "Not knowing the Rules of Hooks (only call at the top level, only from React functions) — a very commonly-asked follow-up.",
         "Be ready to explain why hooks can't be called conditionally or inside loops."),
        ("What is the Virtual DOM and how does React use it?", "Easy",
         "The Virtual DOM is an in-memory representation of the UI that React diffs against the previous version to apply minimal real DOM updates.",
         "Claiming the Virtual DOM makes React 'always faster' than direct DOM manipulation — it's about developer ergonomics and predictable updates, not raw speed in every case.",
         "Understand reconciliation and keys in lists — a common practical follow-up question."),
        ("What's the difference between useState and useReducer?", "Medium",
         "useState is for simple state values; useReducer is better for complex state logic with multiple related sub-values or transitions.",
         "Defaulting to useState for everything without recognizing when state logic is complex enough to benefit from useReducer.",
         "Have a concrete example ready of a case where useReducer clearly reads better than several useState calls."),
    ],
    "javascript": [
        ("Explain the difference between '==' and '===' in JavaScript.", "Easy",
         "'==' compares values with type coercion; '===' compares both value and type without coercion.",
         "Not being able to give a concrete example where '==' produces a surprising result (e.g. '0' == false).",
         "Default to '===' in your own code and be ready to explain why, in one sentence."),
        ("What is a closure in JavaScript?", "Medium",
         "A closure is a function that retains access to its lexical scope's variables even after the outer function has returned.",
         "Giving the textbook definition without a concrete example (e.g. a counter function) when asked to demonstrate one.",
         "Practice writing a simple closure-based counter function from memory."),
        ("Explain the event loop and how async code executes in JS.", "Hard",
         "The event loop processes the call stack and task/microtask queues, allowing non-blocking execution of async callbacks/promises.",
         "Confusing the order microtasks (Promises) and macrotasks (setTimeout) run in — a very common trick question.",
         "Trace through a code snippet mixing setTimeout and Promise.then by hand to nail down the execution order."),
    ],
    "sql": [
        ("What is the difference between SQL and MongoDB (NoSQL)?", "Easy",
         "SQL databases are relational with fixed schemas and ACID guarantees; MongoDB is schema-less/document-based, suited for flexible, scalable data.",
         "Claiming one is unconditionally 'better' than the other instead of discussing tradeoffs based on use case.",
         "Have one concrete example ready of when you'd pick each (e.g. financial transactions vs a content catalog)."),
        ("Explain the difference between INNER JOIN and LEFT JOIN.", "Easy",
         "INNER JOIN returns only matching rows from both tables; LEFT JOIN returns all rows from the left table plus matches from the right, with NULLs otherwise.",
         "Mixing up which side is 'preserved' in a LEFT JOIN when rows don't match.",
         "Sketch two small tables and manually work out the join result — it cements the concept fast."),
        ("What is normalization and why is it used?", "Medium",
         "Normalization organizes data to reduce redundancy and improve integrity by splitting data into related tables.",
         "Not knowing when denormalization is actually the right call (read-heavy systems prioritizing query speed).",
         "Be ready to name at least the first 3 normal forms, even briefly."),
    ],
    "mongodb": [
        ("What is the difference between SQL and MongoDB?", "Easy",
         "MongoDB stores flexible, schema-less JSON-like documents, while SQL databases use fixed relational schemas with strict typing.",
         "Assuming MongoDB has no way to enforce structure at all — schema validation is supported, just optional.",
         "Know one real tradeoff of document databases: harder to enforce referential integrity across collections."),
        ("Explain indexing in MongoDB and why it matters.", "Medium",
         "Indexes speed up query performance by avoiding full collection scans, at the cost of additional write overhead and storage.",
         "Forgetting that indexes aren't free — over-indexing slows down writes and uses more disk space.",
         "Be ready to explain how you'd check whether a query is actually using an index (explain())."),
    ],
    "git": [
        ("What is the difference between git merge and git rebase?", "Medium",
         "Merge combines histories with a merge commit; rebase replays commits on top of another branch for a linear history.",
         "Rebasing a shared/public branch that others have already pulled — a classic real-world mistake that rewrites history for everyone.",
         "Know the rule of thumb: rebase local/private branches, merge shared/public ones."),
        ("How would you resolve a merge conflict?", "Easy",
         "Identify conflicting files, manually edit the conflict markers to the desired result, then stage and commit the resolution.",
         "Blindly accepting 'theirs' or 'ours' without actually reading what each side changed.",
         "Practice resolving a real conflict locally before the interview — it's often asked as a live scenario."),
    ],
    "docker": [
        ("What is the difference between a Docker image and a container?", "Easy",
         "An image is a static blueprint; a container is a running instance of that image.",
         "Using 'image' and 'container' interchangeably, which signals a shallow understanding of the model.",
         "Use the class-vs-object analogy if it helps you keep the distinction clear under pressure."),
        ("Why would you use Docker in a development workflow?", "Medium",
         "Docker ensures consistent environments across machines, simplifies dependency management, and eases deployment.",
         "Only mentioning 'it's popular' without a concrete pain point it solves (e.g. 'works on my machine' problems).",
         "Have a specific example ready from your own projects, if you've used Docker in one."),
    ],
    "aws": [
        ("What is the difference between EC2 and Lambda?", "Medium",
         "EC2 provides persistent virtual servers you manage; Lambda runs event-driven code without managing servers, billed per execution.",
         "Not mentioning cold starts as a Lambda tradeoff, or claiming Lambda is always cheaper (it depends on usage pattern).",
         "Know one scenario better suited to each — steady high traffic (EC2) vs sporadic event-driven tasks (Lambda)."),
        ("How would you secure an AWS S3 bucket?", "Medium",
         "Use bucket policies/IAM roles to restrict access, enable encryption, block public access unless explicitly required, and enable logging.",
         "Forgetting 'Block Public Access' settings — a very common real-world misconfiguration that causes data leaks.",
         "Mention least-privilege IAM policies specifically — it's what interviewers are listening for."),
    ],
    "flutter": [
        ("What is the difference between StatefulWidget and StatelessWidget?", "Easy",
         "StatelessWidget has immutable properties with no internal state; StatefulWidget can hold and update mutable state over its lifetime.",
         "Using StatefulWidget everywhere by default instead of recognizing when a StatelessWidget is sufficient and more efficient.",
         "Be ready to explain what triggers a rebuild in each case."),
        ("Explain the widget tree and how Flutter renders UI.", "Medium",
         "Flutter builds a widget tree, converts it to an element tree, then to a render tree, which is painted onto the screen.",
         "Conflating the widget tree with the render tree — they serve different purposes in Flutter's architecture.",
         "Know why widgets are described as 'cheap to create' — it's central to how Flutter's rebuild model works."),
    ],
    "machine learning": [
        ("Explain the difference between supervised and unsupervised learning.", "Easy",
         "Supervised learning trains on labeled data to predict outcomes; unsupervised learning finds patterns/structure in unlabeled data.",
         "Not being able to give one clear example of each (e.g. classification vs clustering).",
         "Have a specific algorithm example ready for each category (e.g. logistic regression vs k-means)."),
        ("What is overfitting and how can it be prevented?", "Medium",
         "Overfitting is when a model learns noise instead of patterns; prevented via regularization, cross-validation, or more training data.",
         "Only naming 'more data' as the fix without mentioning regularization or validation techniques.",
         "Know at least one regularization technique (L1/L2, dropout) well enough to explain briefly."),
        ("Explain the bias-variance tradeoff.", "Hard",
         "High bias underfits (too simple), high variance overfits (too sensitive to training data); the goal is balancing both for generalization.",
         "Mixing up which one corresponds to underfitting vs overfitting.",
         "Sketch the classic bias-variance tradeoff curve — it's often asked as a whiteboard exercise."),
    ],
}

GENERIC_TECHNICAL = [
    ("Explain the difference between an array and a linked list.", "Easy",
     "Arrays have contiguous memory and O(1) index access; linked lists have non-contiguous nodes with O(1) insertion but O(n) access.",
     "Not mentioning the memory-layout difference, which is the real reason for the performance tradeoffs.",
     "Know one concrete scenario where each is preferable (e.g. frequent random access vs frequent insertion/deletion)."),
    ("What is time complexity and why does it matter?", "Easy",
     "Time complexity describes how an algorithm's runtime scales with input size, guiding efficient algorithm choice for larger inputs.",
     "Confusing time complexity with actual runtime in seconds — Big-O describes growth rate, not a fixed speed.",
     "Practice deriving the complexity of your own project's core algorithms — interviewers often ask this about your resume, not just abstractly."),
    ("Explain the difference between a stack and a queue.", "Easy",
     "A stack is LIFO (last in, first out); a queue is FIFO (first in, first out).",
     "Not having a real-world example ready (e.g. undo history for a stack, task scheduling for a queue).",
     "Know how each is typically implemented (array vs linked list) and the tradeoffs."),
    ("What is Object-Oriented Programming and its four pillars?", "Easy",
     "OOP organizes code around objects; its pillars are encapsulation, abstraction, inheritance, and polymorphism.",
     "Being able to name the four pillars but not explain any of them with a concrete example.",
     "Have one example from your own projects for each pillar — much stronger than a textbook definition alone."),
    ("Explain the difference between a process and a thread.", "Medium",
     "A process is an independent program with its own memory space; threads share memory within a process for lighter-weight concurrency.",
     "Not mentioning that shared memory between threads is both the benefit (speed) and the risk (race conditions).",
     "Be ready to explain what a race condition is and one way to prevent one (locks/mutexes)."),
]

PROJECT_QUESTION_TEMPLATES = [
    "Walk me through how you built {project}. What was your role?",
    "What was the most challenging part of building {project}?",
    "Why did you choose the technologies you used in {project}?",
    "How would you scale {project} if it had to support many more users?",
    "What would you improve if you rebuilt {project} today?",
    "How did you test and validate {project} before considering it complete?",
]

PROJECT_COMMON_MISTAKES = "Being vague about your specific contribution vs. the team's; not being able to explain why a technology was chosen, just that it was used."
PROJECT_PREP_TIP = "Before the interview, re-read your own project bullet and rehearse the specific decisions, tradeoffs, and outcome out loud — not just what the project does."

BEHAVIORAL_QUESTIONS = [
    ("Describe a difficult bug you faced and how you debugged it.", "Medium",
     "Structure it as: what the symptom was, how you isolated the cause (logs, breakpoints, bisecting), the fix, and what you'd do differently.",
     "Jumping straight to the fix without explaining the debugging process — the process is what's actually being evaluated.",
     "Prepare one specific, real bug story in advance rather than improvising — vague answers ('I just debugged it') read poorly."),
    ("Tell me about a time you worked in a team to solve a problem.", "Easy",
     "Use the STAR method: Situation, Task, Action, Result — with a clear, honest account of your individual contribution within the team.",
     "Describing only what 'we' did without ever clarifying your specific role or contribution.",
     "Practice separating 'what the team did' from 'what I personally did' clearly in your story."),
    ("Describe a situation where you had to learn a new technology quickly.", "Medium",
     "Explain the timeline pressure, how you approached learning (docs, small experiments, asking for help), and the outcome.",
     "Claiming you 'picked it up instantly' — interviewers want to hear about the actual learning process, not just the result.",
     "Have a real, specific example ready — this is one of the most commonly-asked behavioral questions."),
    ("Tell me about a time you disagreed with a teammate. How did you handle it?", "Medium",
     "Focus on how you communicated the disagreement respectfully, sought to understand their view, and reached a resolution.",
     "Framing the story as 'I was right and they were wrong' rather than showing collaborative conflict resolution.",
     "Pick an example with a genuinely resolved, constructive outcome — avoid stories that still sound unresolved or bitter."),
    ("Describe a project that didn't go as planned. What did you learn?", "Medium",
     "Be honest about what went wrong, take ownership of your part in it, and focus the answer on the concrete lesson learned.",
     "Blaming external factors entirely, or picking an example so minor it doesn't show real learning.",
     "Choose a genuine setback, not a fake one — interviewers can usually tell when a 'failure' story is too polished/safe."),
    ("How do you prioritize tasks when working under a tight deadline?", "Easy",
     "Describe a concrete prioritization approach (e.g. urgency vs impact) and a real example of applying it.",
     "Giving only an abstract framework with no real example of using it under pressure.",
     "Have one concrete example ready, even a small one from coursework or a personal project."),
]

HR_QUESTIONS = [
    ("Tell me about yourself.", "Easy",
     "A concise 60-90 second summary: background, key skills/projects, and what you're looking for — not a full life story.",
     "Reciting your entire resume line by line, or rambling without a clear structure.",
     "Script and practice this out loud — it's asked in nearly every interview and shouldn't be improvised."),
    ("Why should we hire you?", "Easy",
     "Connect 2-3 of your specific, genuine strengths directly to what the role actually needs.",
     "Giving generic traits ('I'm a hard worker') without tying them to specific evidence from your projects/experience.",
     "Research the role/company enough to tailor this answer, rather than using one generic version everywhere."),
    ("Where do you see yourself in five years?", "Easy",
     "Show realistic ambition aligned with growth in this field/company, without over-promising specifics you can't know yet.",
     "Giving an answer disconnected from the role you're interviewing for (e.g. wanting to switch fields entirely).",
     "Keep it genuine but framed around growth the company could plausibly support."),
    ("Why do you want to work at our company?", "Easy",
     "Reference something specific and genuine about the company (product, engineering culture, mission) — not a generic answer.",
     "Giving an answer that could apply to literally any company, which signals you haven't researched them.",
     "Look up something specific about the company beforehand — their tech blog, recent product launch, or engineering values page."),
    ("What are your strengths and weaknesses?", "Easy",
     "Pick a genuine strength with evidence, and a genuine weakness with a concrete step you're taking to improve it.",
     "Giving a fake weakness disguised as a strength ('I work too hard') — interviewers see through this immediately.",
     "Pick a real, minor weakness and be ready to describe one concrete action you're taking on it."),
    ("How do you handle pressure or stressful situations?", "Medium",
     "Describe a concrete coping strategy and a real example of using it under an actual deadline or setback.",
     "Claiming you 'never get stressed' — this usually reads as either untrue or self-unaware.",
     "Have one specific, real example ready rather than a general philosophy."),
    ("Do you have any questions for us?", "Easy",
     "Always have 2-3 genuine questions ready — about the team, the tech stack, or what success looks like in the role.",
     "Saying 'no, I think you covered everything' — this is read as a lack of genuine interest.",
     "Prepare questions in advance; it's one of the easiest points to lose by being unprepared for."),
]

# ─────────────────────────────────────────────
# CODING (algorithmic, language-agnostic problems)
# Phrased dynamically using the candidate's detected primary
# language where possible, so the question reads naturally
# ("Write a function in Python...") instead of generically.
# ─────────────────────────────────────────────
CODING_BANK = [
    ("Reverse a linked list", "Medium",
     "Iteratively reverse pointers: keep prev=None, curr=head; at each step store next=curr.next, set curr.next=prev, then move prev=curr, curr=next. Return prev. O(n) time, O(1) space.",
     "Forgetting to save the next node before overwriting curr.next, which loses the rest of the list.",
     "Practice both the iterative and recursive versions, and be ready to explain the space-complexity tradeoff between them."),
    ("Find the first non-repeating character in a string", "Easy",
     "Use a hash map to count character frequencies in one pass, then a second pass to return the first character with count 1. O(n) time.",
     "Reaching for a nested-loop O(n²) solution when a single hash map pass solves it in O(n).",
     "Clarify assumptions about character set and case sensitivity before coding."),
    ("Detect a cycle in a linked list", "Medium",
     "Use Floyd's cycle detection (slow/fast pointers) — if they ever meet, a cycle exists. O(n) time, O(1) space.",
     "Only knowing the O(n)-space hash-set approach and not the O(1)-space two-pointer alternative when asked to optimize.",
     "Be ready for the common follow-up: finding where the cycle starts, not just detecting one."),
    ("Given an array of integers, find two numbers that add up to a target sum", "Easy",
     "Use a hash map storing seen numbers and their indices; for each number, check whether (target - number) has already been seen. O(n) time.",
     "Defaulting to the brute-force O(n²) double loop without mentioning the hash-map optimization.",
     "Ask whether the array is sorted (enabling two-pointer) or unsorted (hash map), and whether duplicate answers matter."),
    ("Check if a string is a valid palindrome, ignoring non-alphanumeric characters", "Easy",
     "Use two pointers from both ends, skipping non-alphanumeric characters and comparing lowercased characters until they cross.",
     "Forgetting to handle case sensitivity or punctuation/spaces, which the problem usually requires.",
     "Ask about case sensitivity and allowed characters before coding — it changes the implementation."),
    ("Merge two sorted arrays into one sorted array", "Easy",
     "Use two pointers, one per array, always appending the smaller current element, then append any leftover elements. O(n+m) time.",
     "Forgetting to append leftover elements once one array is exhausted, or re-sorting the merged result unnecessarily.",
     "This tests the merge step of merge sort directly — practice explaining that connection."),
    ("Find the maximum subarray sum (Kadane's Algorithm)", "Medium",
     "Track a running sum, resetting it to the current element whenever it goes negative, while keeping a global maximum. O(n) time.",
     "Defaulting to an O(n²) or O(n³) brute-force approach, or mishandling an all-negative input array.",
     "Trace through a small all-negative example by hand before the interview to confirm your intuition."),
    ("Check whether two strings are anagrams of each other", "Easy",
     "Sort both strings and compare (O(n log n)), or compare character-frequency counts via a hash map (O(n)).",
     "Ignoring case sensitivity/whitespace, or assuming equal length alone is sufficient.",
     "Mention both approaches and their time-complexity tradeoff when answering."),
]

# ─────────────────────────────────────────────
# SYSTEM DESIGN
# Scaled to entry-level/intern scope (not senior distributed-systems
# depth) — plus one question generated dynamically from the
# candidate's own project, grounding system design in actual resume
# content rather than a purely generic prompt.
# ─────────────────────────────────────────────
SYSTEM_DESIGN_BANK = [
    ("Design a URL shortener like bit.ly", "Medium",
     "Core pieces: a base62-encoded auto-incrementing ID (or hash) for the short code, a key-value store mapping short code to original URL, and a redirect endpoint. Discuss collision handling and expiry.",
     "Jumping straight to distributed-systems concerns (sharding, replication) before establishing the basic data model and API.",
     "Start by clarifying requirements (custom aliases? analytics? expiry?) before designing — structured thinking matters more than the specific answer."),
    ("Design a simple rate limiter for an API", "Medium",
     "Discuss an algorithm (token bucket or sliding window), where counters are stored (in-memory for one server, Redis for multiple), and the response when limited (HTTP 429).",
     "Not clarifying whether limiting is per-user, per-IP, or global, or ignoring what happens across multiple server instances.",
     "Know the token bucket algorithm well enough to describe (or code) a basic version — it's the most commonly asked about."),
    ("Design the backend for a simple to-do list application", "Easy",
     "A REST API with CRUD endpoints for tasks, a relational schema (users, tasks tables), basic authentication, and input validation.",
     "Over-engineering with unnecessary microservices/caching before establishing the basic requirements.",
     "Practice sketching a simple ER diagram and REST endpoint list quickly — this tests fundamentals, not scale."),
    ("How would you design a notification system that sends emails and push notifications?", "Medium",
     "A queue-based architecture: an event enqueues a message, worker services consume the queue and call email/push providers, with retry logic for failures.",
     "Designing this as a synchronous call chain that blocks the main request instead of using an async queue.",
     "Understand why queue-based designs are preferred whenever third-party APIs or fan-out are involved."),
]


def _detect_resume_technologies(resume: Dict[str, Any]) -> List[str]:
    """
    Returns the lowercase technology names from the resume's skills
    list (plus light scanning of experience/projects text for
    technologies not explicitly listed as a skill) that have an
    entry in TECHNICAL_BANK.
    """
    found = set()

    skills = resume.get("skills") or []
    if isinstance(skills, list):
        for s in skills:
            s_lower = str(s).lower().strip()
            if s_lower in TECHNICAL_BANK:
                found.add(s_lower)

    haystack = " ".join([
        str(resume.get("projects") or ""),
        str(resume.get("experience") or ""),
        str(resume.get("raw_text") or ""),
    ]).lower()

    for tech in TECHNICAL_BANK:
        pattern = r"\b" + re.escape(tech) + r"\b"
        if re.search(pattern, haystack):
            found.add(tech)

    return list(found)


PRIMARY_LANGUAGE_PRIORITY = ["Python", "Java", "JavaScript", "C++", "C"]


def _detect_primary_language(resume: Dict[str, Any]) -> str:
    """Picks a candidate's likely primary language for phrasing coding questions naturally."""
    skills = resume.get("skills") or []
    skills_lower = [str(s).lower() for s in skills] if isinstance(skills, list) else []
    for lang in PRIMARY_LANGUAGE_PRIORITY:
        if lang.lower() in skills_lower:
            return lang
    return "your preferred language"


def _extract_project_names(resume: Dict[str, Any]) -> List[str]:
    """
    Pulls project names from the resume's projects section text.

    Only lines that actually start with a bullet marker ("•" or "*")
    are treated as a new project entry. This resume format's project
    blocks look like:

        • Project Name
        React, FastAPI, Python, MongoDB      <- tech-stack line, no marker
        – Built an AI-powered platform...    <- detail line, en-dash marker

    Anchoring strictly to the bullet marker that actually denotes
    "this line starts a new project" avoids misidentifying the
    tech-stack line or a wrapped detail fragment as its own project.
    """
    projects_text = resume.get("projects") or ""
    if not isinstance(projects_text, str) or not projects_text.strip():
        return []

    names = []
    for line in projects_text.split("\n"):
        stripped = line.strip()
        match = re.match(r"^[•\*]\s+(.+)", stripped)
        if not match:
            continue
        name = match.group(1).strip()
        if name:
            names.append(name)

    return names[:8]


def _q(question, difficulty, answer, mistakes, tip, category, topic=None):
    return {
        "question": question,
        "difficulty": difficulty,
        "ideal_answer": answer,
        "common_mistakes": mistakes,
        "preparation_tips": tip,
        "category": category,
        "topic": topic,
    }


def _build_technical_questions(resume: Dict[str, Any], count: int) -> List[Dict[str, Any]]:
    techs = _detect_resume_technologies(resume)
    questions = []

    for tech in techs:
        for q, diff, ans, mistakes, tip in TECHNICAL_BANK.get(tech, []):
            questions.append(_q(q, diff, ans, mistakes, tip, "technical", tech))

    idx = 0
    while len(questions) < count and idx < len(GENERIC_TECHNICAL):
        q, diff, ans, mistakes, tip = GENERIC_TECHNICAL[idx]
        if not any(existing["question"] == q for existing in questions):
            questions.append(_q(q, diff, ans, mistakes, tip, "technical", "general"))
        idx += 1

    return questions[:count]


def _build_project_questions(resume: Dict[str, Any], count: int) -> List[Dict[str, Any]]:
    project_names = _extract_project_names(resume)
    questions = []

    if not project_names:
        project_names = ["your most significant project"]

    # Round-robin: one template per project per pass, cycling through
    # templates, so every project gets covered before any repeats —
    # rather than exhausting all templates on the first project.
    for template in PROJECT_QUESTION_TEMPLATES:
        for name in project_names:
            questions.append(_q(
                template.format(project=name), "Medium",
                f"Describe your specific contribution to {name}, the technical decisions made, obstacles encountered, and the measurable outcome.",
                PROJECT_COMMON_MISTAKES, PROJECT_PREP_TIP, "project", name,
            ))
            if len(questions) >= count:
                return questions[:count]

    return questions[:count]


def _build_behavioral_questions(count: int) -> List[Dict[str, Any]]:
    return [_q(q, diff, ans, mistakes, tip, "behavioral") for q, diff, ans, mistakes, tip in BEHAVIORAL_QUESTIONS[:count]]


def _build_hr_questions(count: int) -> List[Dict[str, Any]]:
    return [_q(q, diff, ans, mistakes, tip, "hr") for q, diff, ans, mistakes, tip in HR_QUESTIONS[:count]]


def _build_company_questions(job_text: str, count: int) -> List[Dict[str, Any]]:
    """
    Generates JD-specific questions by extracting key requirement
    phrases/keywords from the job description and turning them into
    targeted questions, e.g. "The JD mentions Docker — describe your
    experience with it."
    """
    if not job_text or not job_text.strip():
        return []

    from job_matcher import extract_jd_keywords
    keywords = extract_jd_keywords(job_text, max_keywords=count + 5)

    questions = []
    for kw in keywords:
        questions.append(_q(
            f"This role requires {kw}. Describe your experience or how you'd approach learning it.",
            "Medium",
            f"Connect any existing exposure to {kw} (even adjacent experience) and show a concrete plan to close any gap before joining.",
            "Overstating experience with a keyword you've never actually used — this usually unravels under a follow-up question.",
            f"If you genuinely have no experience with {kw}, be upfront and pivot to a closely related skill you do have.",
            "company", kw,
        ))
        if len(questions) >= count:
            break

    return questions


def _build_coding_questions(resume: Dict[str, Any], count: int) -> List[Dict[str, Any]]:
    lang = _detect_primary_language(resume)
    questions = []
    for q, diff, ans, mistakes, tip in CODING_BANK[:count]:
        phrased = f"Write a function in {lang} to {q[0].lower() + q[1:]}."
        questions.append(_q(phrased, diff, ans, mistakes, tip, "coding", lang))
    return questions


def _build_system_design_questions(resume: Dict[str, Any], count: int) -> List[Dict[str, Any]]:
    questions = []

    # Ground at least one system-design question in the candidate's
    # own project, when one is available — directly using resume
    # data rather than a purely generic prompt.
    project_names = _extract_project_names(resume)
    if project_names:
        name = project_names[0]
        questions.append(_q(
            f"How would you redesign {name} to support 10,000 concurrent users?",
            "Medium",
            f"Identify the likely bottleneck in {name}'s current design (database, a synchronous call, single server) and discuss a concrete fix: caching, load balancing, async processing, or database indexing/sharding.",
            "Giving a generic 'add more servers' answer without identifying which specific part of the system would actually bottleneck first.",
            f"Think through {name}'s actual architecture beforehand — this question is specifically about your own project, not a generic system.",
            "system_design", name,
        ))

    for q, diff, ans, mistakes, tip in SYSTEM_DESIGN_BANK:
        if len(questions) >= count:
            break
        questions.append(_q(q, diff, ans, mistakes, tip, "system_design"))

    return questions[:count]


def generate_questions_for_category(
    resume: Dict[str, Any], job_text: str, category: str, count: int = 5
) -> List[Dict[str, Any]]:
    """
    Single entry point used by ai_service.py's DeterministicAIService.
    category is one of: "technical", "project", "behavioral", "hr",
    "company", "coding", "system_design".
    """
    if category == "technical":
        return _build_technical_questions(resume, count)
    if category == "project":
        return _build_project_questions(resume, count)
    if category == "behavioral":
        return _build_behavioral_questions(count)
    if category == "hr":
        return _build_hr_questions(count)
    if category == "company":
        return _build_company_questions(job_text, count)
    if category == "coding":
        return _build_coding_questions(resume, count)
    if category == "system_design":
        return _build_system_design_questions(resume, count)
    return []


def generate_full_question_set(
    resume: Dict[str, Any], job_text: str = "", per_category: int = 5
) -> Dict[str, List[Dict[str, Any]]]:
    """
    Generates all six (or seven, if a JD is supplied) question
    categories at once — the shape the frontend's InterviewGenerator
    component expects in a single API call.
    """
    result = {
        "technical": _build_technical_questions(resume, per_category),
        "project": _build_project_questions(resume, per_category),
        "behavioral": _build_behavioral_questions(per_category),
        "hr": _build_hr_questions(per_category),
        "coding": _build_coding_questions(resume, per_category),
        "system_design": _build_system_design_questions(resume, per_category),
    }

    if job_text and job_text.strip():
        result["company"] = _build_company_questions(job_text, per_category)

    return result