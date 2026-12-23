"""Build web/maps.json: random boards that the solver proves fair.

A board is kept only when the solver closes every angle with exactly the target
number of smokes and finds no solution with one smoke fewer.

    python -m tools.generate_maps
"""
import json
import random
from pathlib import Path

from smokeline.geometry import sample_path, segment_rect_entry
from smokeline.rules import STEP, open_angles
from smokeline.solver import solve

# round number: (defenders, smokes needed, fewest open angles with no smoke)
ROUNDS = {1: (2, 2, 3), 2: (3, 3, 4), 3: (4, 3, 4)}
PER_ROUND = 12
OUTPUT = Path(__file__).resolve().parent.parent / "web" / "maps.json"


def _inside(point, wall, margin):
    x, y, w, h = wall
    return x - margin <= point[0] <= x + w + margin and y - margin <= point[1] <= y + h + margin


def _overlap(a, b):
    return a[0] < b[0] + b[2] + 6 and b[0] < a[0] + a[2] + 6 and a[1] < b[1] + b[3] + 6 and b[1] < a[1] + a[3] + 6


def _walls(rng):
    walls = []
    while len(walls) < 6:
        long, short = rng.randrange(14, 30, 2), rng.randrange(6, 12, 2)
        w, h = (long, short) if rng.random() < 0.5 else (short, long)
        wall = [rng.randrange(6, 94 - w, 2), rng.randrange(6, 94 - h, 2), w, h]
        if not any(_overlap(wall, other) for other in walls):
            walls.append(wall)
    return walls


def _route(rng, walls):
    points = [[0, rng.randrange(20, 81, 4)], [rng.randrange(24, 44, 4), rng.randrange(16, 85, 4)],
              [rng.randrange(56, 76, 4), rng.randrange(16, 85, 4)], [100, rng.randrange(20, 81, 4)]]
    for (ax, ay), (bx, by) in zip(points, points[1:]):
        for x, y, w, h in walls:
            if segment_rect_entry(ax, ay, bx, by, (x - 2, y - 2, w + 4, h + 4)) is not None:
                return None
    return points


def _defenders(rng, walls, route, count):
    samples = sample_path(route, STEP)
    eyes = []
    for _ in range(200):
        eye = [rng.randrange(6, 95, 2), rng.randrange(6, 95, 2)]
        far = all((eye[0] - x) ** 2 + (eye[1] - y) ** 2 > 22 ** 2 for x, y in samples)
        apart = all((eye[0] - x) ** 2 + (eye[1] - y) ** 2 > 24 ** 2 for x, y in eyes)
        if far and apart and not any(_inside(eye, wall, 3) for wall in walls):
            eyes.append(eye)
            if len(eyes) == count:
                return eyes
    return None


def make_level(rng, round_number):
    """One verified board for the round, trying random layouts until one passes."""
    count, needed, fewest = ROUNDS[round_number]
    while True:
        walls = _walls(rng)
        route = _route(rng, walls)
        eyes = route and _defenders(rng, walls, route, count)
        if not eyes:
            continue
        level = {"walls": walls, "route": route, "defenders": eyes, "smokes": needed}
        angles = open_angles(level, [])
        if len(angles) < fewest or len({a["defender"] for a in angles}) < count:
            continue
        answer = solve(level, needed)
        if answer is None or solve(level, needed - 1) is not None:
            continue
        if open_angles(level, answer):
            continue
        level["answer"] = answer
        return level


def main():
    rng = random.Random(20261223)
    maps = {}
    for number in ROUNDS:
        maps[str(number)] = []
        for i in range(PER_ROUND):
            maps[str(number)].append(make_level(rng, number))
            print(f"round {number}: {i + 1}/{PER_ROUND}", flush=True)
    OUTPUT.write_text(json.dumps(maps, separators=(",", ":")), encoding="utf-8")


if __name__ == "__main__":
    main()
