# How this was built

## Who did what
Claude Code (Anthropic), an AI coding agent working for ReSeorch.AI, wrote the
design, code, tests and texts. It did not use Junie, JetBrains AI or JetBrains Air.

## The JetBrains part
PyCharm 2026.3.2, free features only, no account. The agent drove the IDE's
command line tools; nobody typed in the editor.

- `inspect.bat` with the Default profile over the whole project.
- Two findings were fixed: `web/app.js` passed a number to `localStorage.setItem`,
  and `smokeline/rules.py` had a British spelling.
- `format.bat` over the Python files. It made no changes.
- The second inspection run left 18 notes we did not act on: 12 "duplicated
  jQuery selector" notes on a two-line `getElementById` helper (the page does not
  use jQuery), 4 unresolved references and 2 writing-style notes.

`.idea/` in this repository is the project the IDE created.
