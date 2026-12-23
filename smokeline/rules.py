"""The rules of one round: who can see the route, and what each open angle costs."""
from smokeline.geometry import sample_path, segment_hits_circle, segment_rect_entry

SIZE = 100
SMOKE_RADIUS = 9
KEEP_OUT = 14  # a smoke's center cannot be this close to a watcher
SNAP = 2
SQUAD = 5
STEP = 1.0


def snap(value):
    """Clamp a coordinate to the board and round it to the placement grid."""
    return int(max(0, min(SIZE, value)) / SNAP + 0.5) * SNAP


def can_place(level, x, y):
    """False inside a watcher's keep-out ring: you cannot simply smoke the watcher."""
    return all((x - ex) ** 2 + (y - ey) ** 2 >= KEEP_OUT ** 2 for ex, ey in level["defenders"])


def blocked_by_wall(a, b, walls):
    return any(segment_rect_entry(a[0], a[1], b[0], b[1], wall) is not None for wall in walls)


def blocked_by_smoke(a, b, smokes):
    return any(segment_hits_circle(a[0], a[1], b[0], b[1], sx, sy, SMOKE_RADIUS) for sx, sy in smokes)


def open_angles(level, smokes):
    """Every unbroken stretch of route that one defender can see.

    Returns dicts with the defender index and the first and last route sample.
    """
    samples = sample_path(level["route"], STEP)
    angles = []
    for index, eye in enumerate(level["defenders"]):
        start = None
        for i, point in enumerate(samples):
            seen = not blocked_by_wall(eye, point, level["walls"]) and not blocked_by_smoke(eye, point, smokes)
            if seen and start is None:
                start = i
            if not seen and start is not None:
                angles.append({"defender": index, "from": start, "to": i - 1})
                start = None
        if start is not None:
            angles.append({"defender": index, "from": start, "to": len(samples) - 1})
    angles.sort(key=lambda angle: angle["from"])
    return angles


def survivors(angles):
    """Each open angle takes one runner."""
    return max(0, SQUAD - len(angles))


def vision_polygon(level, index, smokes, rays=240):
    """The area one defender can see, as a polygon, for drawing."""
    ex, ey = level["defenders"][index]
    polygon = []
    for i in range(rays):
        dx, dy = _unit(i, rays)
        reach = _board_reach(ex, ey, dx, dy)
        bx, by = ex + dx * reach, ey + dy * reach
        nearest = 1.0
        for wall in level["walls"]:
            entry = segment_rect_entry(ex, ey, bx, by, wall)
            if entry is not None and entry < nearest:
                nearest = entry
        for sx, sy in smokes:
            entry = _circle_entry(ex, ey, bx - ex, by - ey, sx, sy)
            if entry is not None and entry < nearest:
                nearest = entry
        polygon.append((round(ex + (bx - ex) * nearest, 2), round(ey + (by - ey) * nearest, 2)))
    return polygon


def _unit(i, rays):
    from math import cos, pi, sin
    angle = 2 * pi * i / rays
    return cos(angle), sin(angle)


def _board_reach(x, y, dx, dy):
    reach = 4.0 * SIZE
    if dx:
        reach = min(reach, ((SIZE if dx > 0 else 0) - x) / dx)
    if dy:
        reach = min(reach, ((SIZE if dy > 0 else 0) - y) / dy)
    return reach


def _circle_entry(ax, ay, dx, dy, cx, cy):
    """Fraction of the ray at which it enters a smoke, or None."""
    fx, fy = ax - cx, ay - cy
    a = dx * dx + dy * dy
    c = fx * fx + fy * fy - SMOKE_RADIUS * SMOKE_RADIUS
    if c <= 0:
        return 0.0
    b = 2 * (fx * dx + fy * dy)
    disc = b * b - 4 * a * c
    if a == 0 or disc < 0:
        return None
    t = (-b - disc ** 0.5) / (2 * a)
    return t if 0 <= t <= 1 else None
