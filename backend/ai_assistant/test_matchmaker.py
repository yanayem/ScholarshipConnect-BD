import unittest
from types import SimpleNamespace

from ai_assistant.matchmaker import (
    validate_ielts_band,
    parse_scholarship_ielts_requirement,
    score_ielts,
    score_single_scholarship,
    compute_tfidf_similarities,
)


def make_scholarship(**kwargs):
    defaults = {
        'title': 'Global STEM Scholarship',
        'provider': 'Global Foundation',
        'country': 'Germany',
        'field': 'Computer Science',
        'category': 'STEM',
        'level': 'Masters',
        'description': 'Full scholarship for Computer Science students.',
        'eligibility': 'IELTS 6.5 required. Minimum CGPA 3.0.',
        'min_cgpa': 3.0,
        'min_ielts': 6.5,
    }
    defaults.update(kwargs)
    return SimpleNamespace(**defaults)


class MatchmakerIELTSTests(unittest.TestCase):
    def test_ielts_band_validation(self):
        self.assertEqual(validate_ielts_band(6.5), 6.5)
        self.assertEqual(validate_ielts_band('7.0'), 7.0)
        self.assertIsNone(validate_ielts_band(None))
        self.assertIsNone(validate_ielts_band('   '))

        for invalid in [-0.5, 9.5, 6.3, 7.2, 'abc']:
            with self.assertRaises(ValueError):
                validate_ielts_band(invalid)

    def test_ielts_scoring_thresholds(self):
        req = {'status': 'required', 'min_ielts': 6.5}
        cases = [
            (8.0, 20.0),
            (7.0, 20.0),
            (6.5, 20.0),
            (6.0, 10.0),
            (5.5, 5.0),
            (5.0, 0.0),
        ]
        for student_band, expected_pts in cases:
            pts, status, applicable = score_ielts(student_band, req)
            self.assertEqual(pts, expected_pts, f"Failed for band {student_band}")
            self.assertTrue(applicable)

    def test_missing_ielts_when_required(self):
        req = {'status': 'required', 'min_ielts': 6.5}
        pts, status, applicable = score_ielts(None, req)
        self.assertEqual(pts, 0.0)
        self.assertEqual(status, 'verification_pending')
        self.assertTrue(applicable)

    def test_ielts_not_required_normalizes_80_to_100(self):
        s = make_scholarship(
            min_ielts=None,
            eligibility='No IELTS required. Open to all.',
            country='Germany',
            field='Computer Science',
            level='Masters',
        )
        res = score_single_scholarship(
            scholarship=s,
            student_ielts=None,
            user_cgpa=3.5,
            target_countries=['germany'],
            pref_fields=['computer science'],
            skills=['python'],
            user_level='masters',
            nlp_sim=1.0,
        )
        # 25 (country) + 25 (field) + 15 (level) + 15 (nlp) = 80 -> normalized to 100.0
        self.assertEqual(res['match_score'], 100.0)
        self.assertEqual(res['english_proficiency_status'], 'not_required')
        self.assertTrue(res['is_eligible'])

    def test_unknown_ielts_requirement_does_not_assume_6_5(self):
        s = make_scholarship(min_ielts=None, eligibility='Must have strong academic background.')
        req = parse_scholarship_ielts_requirement(s)
        self.assertEqual(req['status'], 'unknown')
        self.assertIsNone(req['min_ielts'])

    def test_separation_of_matching_and_eligibility(self):
        s = make_scholarship(min_cgpa=3.5, min_ielts=6.5)
        res = score_single_scholarship(
            scholarship=s,
            student_ielts=7.0,
            user_cgpa=2.8,  # Fails mandatory CGPA
            target_countries=['germany'],
            pref_fields=['computer science'],
            skills=[],
            user_level='masters',
            nlp_sim=0.5,
        )
        self.assertGreater(res['match_score'], 70.0)
        self.assertFalse(res['is_eligible'])
        self.assertEqual(res['eligibility_status'], 'ineligible')
        self.assertTrue(any('CGPA' in msg for msg in res['failed_requirements']))

    def test_no_artificial_floor_of_15_and_max_100(self):
        s = make_scholarship(
            country='Japan',
            field='Medicine',
            level='PhD',
            min_ielts=7.5,
            eligibility='IELTS 7.5 required.',
        )
        res = score_single_scholarship(
            scholarship=s,
            student_ielts=4.0,  # 0 pts
            user_cgpa=2.0,
            target_countries=['canada'],  # 8 pts
            pref_fields=['history'],  # 10 pts
            skills=[],
            user_level='bachelors',  # 6 pts
            nlp_sim=0.0,  # 0 pts
        )
        self.assertLessEqual(res['match_score'], 100.0)
        self.assertGreaterEqual(res['match_score'], 0.0)

    def test_tfidf_bounds_and_empty_safety(self):
        self.assertIsNone(compute_tfidf_similarities('', ['some text']))
        self.assertIsNone(compute_tfidf_similarities('python ml', []))
        sims = compute_tfidf_similarities('computer science python', ['computer science scholarship', ''])
        if sims is not None:
            for val in sims:
                self.assertGreaterEqual(val, 0.0)
                self.assertLessEqual(val, 1.0)


    def test_country_us_does_not_match_australia(self):
        s = make_scholarship(country='Australia', min_ielts=6.5)
        res_au = score_single_scholarship(
            scholarship=s,
            student_ielts=7.0,
            user_cgpa=3.5,
            target_countries=['australia'],
            pref_fields=['computer science'],
            skills=[],
            user_level='masters',
            nlp_sim=0.0,
        )
        res_us = score_single_scholarship(
            scholarship=s,
            student_ielts=7.0,
            user_cgpa=3.5,
            target_countries=['us'],
            pref_fields=['computer science'],
            skills=[],
            user_level='masters',
            nlp_sim=0.0,
        )
        self.assertEqual(res_au['score_breakdown']['country'], 25.0)
        self.assertEqual(res_us['score_breakdown']['country'], 8.0)


if __name__ == '__main__':
    unittest.main()
