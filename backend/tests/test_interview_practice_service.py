"""
Tests for services/interview_practice_service.py

This scoring function is explicitly a "coverage check," not a grade
— these tests lock in that it never overstates its own authority
(the coverage_label vocabulary, the disclaimers) as much as they lock
in the scoring math itself.
"""

from services.interview_practice_service import score_answer, _extract_key_concepts


class TestConceptExtraction:
    def test_extracts_meaningful_terms(self):
        concepts = _extract_key_concepts("A closure is a function that retains access to its lexical scope.")
        assert "closure" in [c.lower() for c in concepts]
        assert "function" in [c.lower() for c in concepts]

    def test_filters_generic_connective_words(self):
        concepts = _extract_key_concepts("This is a function that is used with the scope of the outer one.")
        concepts_lower = {c.lower() for c in concepts}
        assert "this" not in concepts_lower
        assert "with" not in concepts_lower

    def test_no_duplicate_concepts(self):
        concepts = _extract_key_concepts("function function function scope scope")
        assert len(concepts) == len(set(c.lower() for c in concepts))


class TestScoreAnswer:
    def test_strong_answer_gets_strong_coverage(self):
        question = {"ideal_answer": "A closure is a function that retains access to its lexical scope variables even after the outer function has returned."}
        answer = "A closure is a function that keeps access to lexical scope variables even after the outer function returns."
        result = score_answer(question, answer)
        assert result["coverage_label"] == "Strong coverage"
        assert result["coverage_ratio"] >= 0.7

    def test_weak_answer_gets_minimal_coverage(self):
        question = {"ideal_answer": "A closure is a function that retains access to its lexical scope variables even after the outer function has returned."}
        result = score_answer(question, "idk")
        assert result["coverage_label"] in ("Minimal coverage", "Light coverage")

    def test_empty_answer_handled_gracefully(self):
        question = {"ideal_answer": "Some reference answer with enough content."}
        result = score_answer(question, "")
        assert result["coverage_label"] == "No answer given"
        assert result["coverage_ratio"] == 0.0

    def test_missing_ideal_answer_does_not_crash(self):
        result = score_answer({"question": "No reference available"}, "Some answer")
        assert result["coverage_ratio"] is None

    def test_brief_answer_is_flagged(self):
        question = {"ideal_answer": "A closure is a function that retains access to its lexical scope variables even after the outer function has returned, useful for data privacy."}
        result = score_answer(question, "A closure keeps scope access.")
        assert result["is_brief"] is True
        assert result["note"]

    def test_never_claims_to_be_a_grade(self):
        # The word "grade" or "score" as a verdict should never appear
        # in the label vocabulary — this function's output must stay
        # framed as coverage, not judgment.
        question = {"ideal_answer": "A closure is a function that retains access to its lexical scope."}
        for answer in ("", "idk", "A closure is a function that retains access to lexical scope."):
            result = score_answer(question, answer)
            assert "grade" not in result["coverage_label"].lower()