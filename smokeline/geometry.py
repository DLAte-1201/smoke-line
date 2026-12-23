"""Plane geometry for sightlines. Pure Python, runs on CPython and MicroPython."""


def segment_hits_circle(ax, ay, bx, by, cx, cy, radius):
    """True when the segment a-b passes within radius of (cx, cy)."""
    dx, dy = bx - ax, by - ay
    length_sq = dx * dx + dy * dy
    t = 0.0
    if length_sq > 0:
        t = max(0.0, min(1.0, ((cx - ax) * dx + (cy - ay) * dy) / length_sq))
    px, py = ax + t * dx - cx, ay + t * dy - cy
    return px * px + py * py <= radius * radius


def segment_rect_entry(ax, ay, bx, by, rect):
    """Fraction of a-b at which it first enters rect (x, y, w, h), or None (Liang-Barsky)."""
    x, y, w, h = rect
    dx, dy = bx - ax, by - ay
    low, high = 0.0, 1.0
    for p, q in ((-dx, ax - x), (dx, x + w - ax), (-dy, ay - y), (dy, y + h - ay)):
        if p == 0:
            if q < 0:
                return None
            continue
        t = q / p
        if p < 0:
            low = max(low, t)
        else:
            high = min(high, t)
        if low > high:
            return None
    return low


def sample_path(points, step):
    """Points every `step` units along a polyline, both ends included."""
    samples = [tuple(points[0])]
    for (ax, ay), (bx, by) in zip(points, points[1:]):
        length = ((bx - ax) ** 2 + (by - ay) ** 2) ** 0.5
        count = max(1, int(length / step + 0.999))
        for i in range(1, count + 1):
            samples.append((ax + (bx - ax) * i / count, ay + (by - ay) * i / count))
    return samples
