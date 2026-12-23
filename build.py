"""Assemble the static site in dist/.  Usage: python build.py"""
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DIST = ROOT / "dist"
BROWSER_MODULES = ("__init__.py", "geometry.py", "rules.py", "game.py")


def build():
    shutil.rmtree(DIST, ignore_errors=True)
    shutil.copytree(ROOT / "web", DIST)
    (DIST / "py").mkdir()
    for name in BROWSER_MODULES:
        shutil.copy(ROOT / "smokeline" / name, DIST / "py" / name)


if __name__ == "__main__":
    build()
    print(f"built {DIST}")
