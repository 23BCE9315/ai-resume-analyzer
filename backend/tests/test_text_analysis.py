"""
Tests for services/text_analysis.py

split_bullets() had a real bug this cycle: it recognized "•", "-",
"*" as bullet markers but not "–" (en dash, U+2013) or "—" (em dash),
which meant any resume using "–" for detail bullets (a very common
template convention) had its entire project block merged into one
giant "bullet" instead of split into individual ones. That bug was
independently duplicated in 6 different files before being
consolidated here. These tests exist specifically so it can't
regress silently again.
"""

from services.text_analysis import (
    split_bullets,
    action_verb_stats,
    quantified_impact_stats,
    achievement_language_stats,
)


class TestSplitBullets:
    def test_splits_on_en_dash_markers(self):
        text = "• Project Title\nReact, Node.js\n– Built the backend.\n– Improved test coverage."
        result = split_bullets(text)
        assert len(result) == 3
        assert "Built the backend." in result
        assert "Improved test coverage." in result

    def test_splits_on_bullet_and_asterisk_and_hyphen(self):
        assert len(split_bullets("• One\n* Two\n- Three")) == 3

    def test_handles_list_input_unchanged(self):
        assert split_bullets(["Already", "split"]) == ["Already", "split"]

    def test_empty_input_returns_empty_list(self):
        assert split_bullets("") == []
        assert split_bullets(None) == []
        assert split_bullets([]) == []

    def test_collapses_internal_whitespace(self):
        text = "– Built a   platform   with\nextra   whitespace."
        result = split_bullets(text)
        assert result == ["Built a platform with extra whitespace."]

    def test_no_marker_falls_back_to_whole_string(self):
        # A single unstructured paragraph with no bullet markers at
        # all should come back as one item, not silently disappear.
        assert split_bullets("Just a plain sentence with no bullets.") == ["Just a plain sentence with no bullets."]


class TestActionVerbStats:
    def test_detects_strong_opening_verbs(self):
        bullets = ["Built a REST API.", "Engineered a caching layer.", "Worked on stuff."]
        stats = action_verb_stats(bullets)
        assert stats["strong_count"] == 2
        assert stats["total"] == 3

    def test_empty_bullets_returns_zero_stats(self):
        stats = action_verb_stats([])
        assert stats["total"] == 0
        assert stats["ratio"] == 0.0


class TestQuantifiedImpactStats:
    def test_detects_percentage_and_counts(self):
        bullets = [
            "Reduced load time by 40%.",
            "Served 500+ users.",
            "Worked on the homepage.",
        ]
        stats = quantified_impact_stats(bullets)
        assert stats["quantified_count"] == 2

    def test_does_not_false_positive_on_bare_years(self):
        # A bullet mentioning a year (e.g. "since 2023") shouldn't be
        # miscounted as a quantified achievement metric.
        stats = quantified_impact_stats(["Maintained the project since 2023."])
        assert stats["quantified_count"] == 0


class TestAchievementLanguageStats:
    def test_detects_outcome_oriented_phrasing(self):
        bullets = ["Improved accuracy of the model.", "Just did some work on it."]
        stats = achievement_language_stats(bullets)
        assert stats["achievement_count"] == 1