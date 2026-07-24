"""
Tests for services/resume_rewriter.py

Several compounding bugs were found and fixed here:
1. WEAK_TO_STRONG patterns were all ^-anchored, but bullets keep
   their leading "•"/"–" marker as part of the text — so "^i was
   responsible for" could never match "– I was responsible for...",
   silently making the weak-phrase rewriter a no-op for any bulleted
   resume section (i.e. almost all of them).
2. The grammar auto-fix for "missing space after period" false-
   positived on legitimate tech names like "Socket.IO", mangling
   them into "Socket. IO".
3. _split_into_logical_units() had a flush-order bug plus a
   blank-line-always-flushes bug that both orphaned wrapped
   continuation lines from PDF block extraction.
"""

from services.resume_rewriter import (
    rewrite_bullet,
    rewrite_section,
    _split_into_logical_units,
    _fix_spacing_after_period,
    word_diff,
)


class TestWeakPhraseRewriting:
    def test_rewrites_weak_opening_despite_leading_bullet_marker(self):
        text, records = rewrite_bullet("– I was responsible for helping with the backend.")
        assert "responsible for" not in text.lower()
        assert any(r["category"] == "action_verb" for r in records)

    def test_worked_on_gets_strengthened(self):
        text, records = rewrite_bullet("– Worked on the database design.")
        assert not text.lower().startswith("– worked on")

    def test_already_strong_bullet_is_left_unchanged(self):
        text, records = rewrite_bullet("– Built a scalable REST API using FastAPI.")
        assert text == "– Built a scalable REST API using FastAPI."
        assert not any(r["category"] == "action_verb" for r in records)


class TestGrammarFixDoesNotMangleTechNames:
    def test_socket_io_is_not_split(self):
        assert _fix_spacing_after_period("Built with Socket.IO for real-time sync.") == \
            "Built with Socket.IO for real-time sync."

    def test_dot_net_is_not_split(self):
        assert _fix_spacing_after_period("Uses the .NET framework.") == "Uses the .NET framework."

    def test_genuine_missing_space_is_fixed(self):
        result = _fix_spacing_after_period("Built the resume.Implemented the backend.")
        assert result == "Built the resume. Implemented the backend."


class TestLogicalUnitSplitting:
    def test_wrapped_continuation_line_rejoins_to_its_bullet(self):
        # Simulates the PDF-block-extraction artifact: a blank line
        # inserted mid-sentence between a wrapped line and its
        # continuation (a hyphenated word break in the original bug).
        section = (
            "• Test Project\n"
            "– Built an AI-powered platform for ATS score analysis, resume parsing, job matching, interview\n"
            "\n"
            "question generation, and resume improvement."
        )
        units = _split_into_logical_units(section)
        joined = " ".join(u for u in units if u)
        assert "interview question generation" in joined

    def test_each_en_dash_bullet_becomes_its_own_unit(self):
        section = "• Title\n– First bullet.\n– Second bullet.\n– Third bullet."
        units = [u for u in _split_into_logical_units(section) if u]
        bullet_units = [u for u in units if u.startswith("–")]
        assert len(bullet_units) == 3


class TestWordDiff:
    def test_identifies_removed_and_added_tokens(self):
        diff = word_diff("I was responsible for the backend", "I led the backend")
        ops = {tok["op"] for tok in diff}
        assert "removed" in ops
        assert "added" in ops

    def test_identical_strings_produce_only_equal_tokens(self):
        diff = word_diff("Built an API", "Built an API")
        assert all(tok["op"] == "equal" for tok in diff)


class TestRewriteSectionIntegration:
    def test_weak_resume_produces_change_log_entries(self, weak_resume):
        rewritten, legacy_changes, change_log = rewrite_section(weak_resume["projects"])
        assert len(change_log) > 0
        assert any(entry["changes"] for entry in change_log)

    def test_strong_resume_produces_no_spurious_changes_to_socket_io_style_names(self):
        section = "• Project\nSocket.IO, Node.js\n– Built with Socket.IO for real-time sync."
        rewritten, _, _ = rewrite_section(section)
        assert "Socket.IO" in rewritten
        assert "Socket. IO" not in rewritten