"""The calls the web page makes. Everything crosses the boundary as JSON text."""
import json

from smokeline import rules


def judge(level_json, smokes_json):
    """Run the round: the open angles and the runners left."""
    level = json.loads(level_json)
    smokes = json.loads(smokes_json)
    angles = rules.open_angles(level, smokes)
    return json.dumps({"angles": angles, "survivors": rules.survivors(angles)})


def vision(level_json, smokes_json):
    """One polygon per defender."""
    level = json.loads(level_json)
    smokes = json.loads(smokes_json)
    return json.dumps([rules.vision_polygon(level, i, smokes) for i in range(len(level["defenders"]))])


def path(level_json):
    """The route samples that the angle indexes refer to."""
    level = json.loads(level_json)
    return json.dumps(rules.sample_path(level["route"], rules.STEP))


def place(level_json, x, y):
    """Snap a tap to the placement grid; "null" inside a keep-out ring."""
    sx, sy = rules.snap(x), rules.snap(y)
    return json.dumps([sx, sy] if rules.can_place(json.loads(level_json), sx, sy) else None)


def round_points(runners, seconds_left, last_round):
    """100 per runner kept; 2 per second left once the final round is run."""
    bonus = 2 * int(seconds_left) if last_round and runners else 0
    return 100 * runners + bonus
