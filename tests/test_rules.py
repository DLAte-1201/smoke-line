import json
import unittest
from pathlib import Path

from smokeline import game, rules
from smokeline.geometry import sample_path, segment_hits_circle, segment_rect_entry
from smokeline.solver import solve

MAPS = json.loads((Path(__file__).resolve().parent.parent / "web" / "maps.json").read_text(encoding="utf-8"))
OPEN_FIELD = {"walls": [], "route": [[0, 80], [100, 80]], "defenders": [[50, 20]]}


class Geometry(unittest.TestCase):
    def test_circle_touching_the_segment_counts(self):
        self.assertTrue(segment_hits_circle(0, 0, 10, 0, 5, 3, 3))
        self.assertFalse(segment_hits_circle(0, 0, 10, 0, 5, 3.1, 3))

    def test_circle_beyond_the_end_does_not_count(self):
        self.assertFalse(segment_hits_circle(0, 0, 10, 0, 20, 0, 5))

    def test_rect_entry(self):
        self.assertAlmostEqual(segment_rect_entry(0, 5, 10, 5, (4, 0, 2, 10)), 0.4)
        self.assertIsNone(segment_rect_entry(0, 20, 10, 20, (4, 0, 2, 10)))

    def test_path_samples_reach_both_ends(self):
        samples = sample_path([[0, 0], [3, 0]], 1.0)
        self.assertEqual(samples, [(0, 0), (1.0, 0.0), (2.0, 0.0), (3.0, 0.0)])


class Rules(unittest.TestCase):
    def test_open_field_is_one_angle_and_costs_one_runner(self):
        angles = rules.open_angles(OPEN_FIELD, [])
        self.assertEqual(len(angles), 1)
        self.assertEqual(rules.survivors(angles), 4)

    def test_smoke_in_the_middle_splits_the_angle_in_two(self):
        self.assertEqual(len(rules.open_angles(OPEN_FIELD, [[50, 50]])), 2)

    def test_smoke_on_the_defender_closes_everything(self):
        self.assertEqual(rules.open_angles(OPEN_FIELD, [[50, 20]]), [])

    def test_wall_blocks_vision_polygon(self):
        level = dict(OPEN_FIELD, walls=[[0, 40, 100, 6]])
        polygon = rules.vision_polygon(level, 0, [])
        self.assertTrue(all(y <= 40.01 for _, y in polygon))

    def test_snap_clamps_to_the_board(self):
        self.assertEqual(json.loads(game.place(json.dumps(OPEN_FIELD), -4, 101.7)), [0, 100])

    def test_a_watcher_cannot_be_smoked_directly(self):
        self.assertEqual(game.place(json.dumps(OPEN_FIELD), 50, 20), "null")
        self.assertFalse(rules.can_place(OPEN_FIELD, 50, 33))
        self.assertTrue(rules.can_place(OPEN_FIELD, 50, 34))

    def test_time_bonus_only_after_the_last_round(self):
        self.assertEqual(game.round_points(5, 10, False), 500)
        self.assertEqual(game.round_points(5, 10, True), 520)
        self.assertEqual(game.round_points(0, 10, True), 0)


class ShippedMaps(unittest.TestCase):
    def test_every_answer_closes_every_angle(self):
        for levels in MAPS.values():
            for level in levels:
                self.assertEqual(len(level["answer"]), level["smokes"])
                self.assertEqual(rules.open_angles(level, level["answer"]), [])
                self.assertTrue(all(rules.can_place(level, x, y) for x, y in level["answer"]))

    def test_no_map_is_solvable_with_one_smoke_fewer(self):
        for levels in MAPS.values():
            for level in levels:
                self.assertIsNone(solve(level, level["smokes"] - 1))


if __name__ == "__main__":
    unittest.main()
