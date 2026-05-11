# Skill: verify

Render a generated HTML file in a headless browser, capture a screenshot, and check for issues.

## Triggers

User says any of:
- "verify"
- "check the output"
- "does it look right"
- "open the page"
- Also auto-triggered by the `generate` skill after producing HTML

## Inputs

| Param | Required | Default | Description |
|---|---|---|---|
| file | no | `output/index.html` | HTML file to verify |
| open | no | `false` | Keep browser open for manual inspection |

## Steps

### 1. Run hooks

```bash
if [ -f hooks/pre-verify.sh ]; then bash hooks/pre-verify.sh; fi
```

### 2. Run verification helper

```bash
node helpers/serve-and-screenshot.js <file> [--open] [--port 3333]
```

This:
- Starts a local HTTP server for the HTML file
- Opens it in a headless Chromium browser (or visible if `--open`)
- Captures a full-page screenshot at `output/<name>-verify.png`
- Collects console errors, broken images, asset loading status
- Prints a structured report

### 3. Read the report

Parse the terminal output. Key things to check:
- **Console errors**: any JS errors mean broken component initialization
- **Broken images**: missing or failed image loads
- **Element count**: very low count may indicate CSS/JS failed to load
- **Page dimensions**: unusual dimensions may indicate layout collapse

### 4. Compare with original

If this was triggered by `generate`, compare the verification screenshot (`output/<name>-verify.png`) with the original screenshot the user provided:
- Does the layout structure match?
- Are components rendering correctly?
- Are colors and spacing close?

If there are mismatches, describe what's wrong and fix the HTML.

### 5. Run hooks

```bash
if [ -f hooks/post-verify.sh ]; then bash hooks/post-verify.sh; fi
```

### 6. Report to user

Tell the user:
- Pass/fail status
- Screenshot location
- Any issues found and whether they were auto-fixed
- If `--open` was used, note the browser is open for inspection

## Output

- Verification screenshot at `output/<name>-verify.png`
- Terminal report with element counts, errors, asset status

## Errors

| Error | Action |
|---|---|
| HTML file not found | Ask user which file to verify |
| Port in use | Try next port (3334, 3335, ...) |
| Playwright not installed | Run `npx playwright install chromium` |
