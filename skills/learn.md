# Skill: learn

Crawl and index a component library into the local knowledge base.

## Triggers

User says any of:
- "learn ..."
- "index ..."
- "crawl this library"
- "learn version X from URL"
- "learn components button, modal"

## Inputs

| Param | Required | Example | Description |
|---|---|---|---|
| version | yes | `5.0`, `latest` | Library version label |
| demo_url | no | `https://demo.example.com` | Demo site with live component examples |
| docs_url | no | `https://docs.example.com` | Documentation site |
| source_path | no | `./vendor/mylib` | Local path to library source files |
| components | no | `button,modal,table` | Specific components to learn (default: all) |

## Steps

### 1. Resolve config

Read `config.json` from project root. If it doesn't exist, create it from the template:

```json
{
  "library": {
    "name": "",
    "version": "",
    "baseUrl": "",
    "cssUrl": "",
    "jsUrl": "",
    "fontsUrl": ""
  },
  "sources": {
    "demoSite": {
      "url": "",
      "componentListPath": "",
      "componentPathPattern": "/components/{name}"
    },
    "docsSite": {
      "url": "",
      "componentPathPattern": "/docs/components/{name}"
    },
    "sourceFiles": {
      "localPath": ""
    }
  },
  "learn": {
    "screenshotComponents": true,
    "selectors": {
      "codeBlock": "pre code, .code-example, .snippet",
      "componentDemo": ".demo, .example, .preview, [class*='demo'], [class*='example']",
      "componentName": "h1, h2, .component-name, .page-title",
      "propsTable": "table, .props-table, .api-table"
    }
  }
}
```

Merge any user-provided params (version, demo_url, docs_url) into the config. Save back to `config.json`.

### 2. Run hooks

```bash
# Check for pre-hook
if [ -f hooks/pre-learn.sh ]; then bash hooks/pre-learn.sh; fi
```

### 3. Crawl with helper

Run the crawler helper script:

```bash
node helpers/crawl.js --version <version> [--demo-url <url>] [--docs-url <url>] [--source-path <path>] [--components <a,b,c>]
```

This populates `knowledge/<version>/` with:
```
knowledge/<version>/
  summary.json              — Component inventory
  README.md                 — Quick reference table
  components/<name>/
    component.md            — Structured usage doc (code examples, CSS classes, API)
    raw.json                — Full extracted data
    screenshot.png          — Visual capture of the component
  docs/
    <page-slug>.md          — Crawled doc pages
  source/
    <mirrored source files> — Copied library source
    _index.json             — File listing
```

### 4. Run hooks

```bash
if [ -f hooks/post-learn.sh ]; then bash hooks/post-learn.sh; fi
```

### 5. Report

Read `knowledge/<version>/summary.json` and tell the user:
- How many components were indexed
- List component names
- Number of code examples found
- Any errors or skipped pages

## Output

Knowledge base populated at `knowledge/<version>/`.

## Errors

| Error | Action |
|---|---|
| No demo_url or docs_url provided | Ask the user for at least one URL |
| Playwright not installed | Run `npx playwright install chromium` |
| Site requires authentication | Ask the user to provide auth cookies or skip |
