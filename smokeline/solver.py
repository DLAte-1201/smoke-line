"""Finds smoke placements that close every angle. Used to build and to verify the maps."""
from smokeline.geometry import sample_path, segment_hits_circle
from smokeline.rules import SIZE, SMOKE_RADIUS, STEP, blocked_by_wall, can_place

CANDIDATE_GRID = 4


def _coverage(level):
    """For each candidate smoke, a bit mask of the open sightlines it cuts."""
    samples = sample_path(level["route"], STEP)
    lines = [(eye, point) for eye in level["defenders"] for point in samples
             if not blocked_by_wall(eye, point, level["walls"])]
    covers = {}
    for x in range(0, SIZE + 1, CANDIDATE_GRID):
        for y in range(0, SIZE + 1, CANDIDATE_GRID):
            if not can_place(level, x, y):
                continue
            mask = 0
            for bit, (eye, point) in enumerate(lines):
                if segment_hits_circle(eye[0], eye[1], point[0], point[1], x, y, SMOKE_RADIUS):
                    mask |= 1 << bit
            if mask:
                covers[(x, y)] = mask
    return (1 << len(lines)) - 1, covers


def solve(level, smokes):
    """A list of at most `smokes` grid positions that leaves no angle open, or None.

    "None" means no solution on the candidate grid, not on the continuous board.
    """
    full, covers = _coverage(level)
    return _search(0, full, covers, smokes)


def _search(done, full, covers, left):
    if done == full:
        return []
    if not left:
        return None
    missing = full & ~done
    first = missing & -missing
    for position, mask in covers.items():
        if mask & first:
            rest = _search(done | mask, full, covers, left - 1)
            if rest is not None:
                return [position] + rest
    return None
