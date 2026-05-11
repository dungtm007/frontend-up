# Frontend-Up

AI-powered screenshot-to-code generator using a learned component library.

## For AI Agents

This project uses a skills-based architecture. Each skill is a self-contained markdown spec in `skills/`.

**To execute a skill:** read the corresponding `skills/<name>.md` file and follow its instructions.

**Available skills:**

| Command | Skill File | Description |
|---|---|---|
| `learn` | `skills/learn.md` | Crawl & index a component library into the knowledge base |
| `generate` | `skills/generate.md` | Convert a screenshot into working HTML using learned components |
| `verify` | `skills/verify.md` | Render generated HTML and check for issues |

**Project layout:**

```
skills/          — Skill spec files (the commands)
helpers/         — Utility scripts that skills invoke
hooks/           — Pre/post hooks for skill execution (extensible)
config.json      — Library URLs, version, selectors
knowledge/       — Learned component data (per version)
output/          — Generated HTML files
```

## For Developers

### Setup
```bash
npm install
npx playwright install chromium
```

### Quick start
1. Tell your AI agent: `learn version 5.0 from https://demo.example.com docs https://docs.example.com`
2. Paste a screenshot and say: `generate this`
3. Say: `verify`

### Adding a new skill
Create `skills/<name>.md` following the spec format. The agent will pick it up automatically.

### Hooks
Place scripts in `hooks/` named `pre-<skill>.sh` or `post-<skill>.sh`. Skills check for and run these automatically.
