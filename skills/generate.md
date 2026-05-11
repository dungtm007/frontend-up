# Skill: generate

Convert a UI screenshot into a working HTML page using the learned component library.

## Triggers

User does any of:
- Pastes a screenshot (with or without text)
- "generate this"
- "build this page"
- "implement this screenshot"
- "code this"

## Inputs

| Param | Required | Source | Description |
|---|---|---|---|
| screenshot | yes | user paste/upload | The UI mockup to implement |
| version | no | `config.json` or user | Which library version to use |
| filename | no | default: `index.html` | Output filename |

## Steps

### 1. Check knowledge base

Read `config.json` to get the active library version and asset URLs.

Check if `knowledge/<version>/summary.json` exists.
- If not: tell the user "I need to learn your component library first." and trigger the `learn` skill.
- If yes: continue.

### 2. Load component inventory

Read `knowledge/<version>/summary.json` to get the full list of available components.

### 3. Analyze the screenshot

Study the screenshot and identify every visual element. Produce a mental map:

**Layout:** overall grid/flex structure, number of columns, header/sidebar/content/footer zones.

**Components:** for each UI element, name what it is — button, input, table, card, navbar, modal, tab, dropdown, badge, avatar, breadcrumb, pagination, etc.

**Data patterns:** what type of content is displayed — user list, dashboard metrics, form, settings page, etc. Note specific data types: names, dates, currencies, statuses.

**Visual details:** colors, spacing, border radius, shadows, icon usage, typography hierarchy.

### 4. Map to library components

For each identified element:

1. Find the matching component in `knowledge/<version>/components/`.
2. Read its `component.md` file to get the exact HTML markup and CSS classes.
3. If no exact match: use the closest component, note what custom CSS adjustments are needed.
4. If the component has variants (sizes, colors, states), pick the one matching the screenshot.

**Important:** use the exact class names and HTML structure from the knowledge base. Do not guess or invent class names.

### 5. Run hooks

```bash
if [ -f hooks/pre-generate.sh ]; then bash hooks/pre-generate.sh; fi
```

### 6. Generate HTML

Write `output/<filename>` using this template:

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>{descriptive page title}</title>
  <!-- Library assets from config.json -->
  <link rel="stylesheet" href="{config.library.cssUrl}">
  <style>
    /* Page-specific layout only — use library classes first */
  </style>
</head>
<body>

  <!-- Component markup from knowledge base -->

</body>
<script src="{config.library.jsUrl}"></script>
<script>
  // Component init if needed
</script>
</html>
```

**Rules:**
- Library-first: always use library components before custom HTML/CSS.
- Exact markup: copy HTML patterns from `component.md`, swap in your data.
- Realistic mock data: use contextual names, emails, dates, amounts. Never "lorem ipsum" or "test123".
- Match layout precisely: spacing, alignment, proportions from the screenshot.
- Responsive: if the screenshot suggests responsive design, make it responsive.

### 7. Run hooks

```bash
if [ -f hooks/post-generate.sh ]; then bash hooks/post-generate.sh; fi
```

### 8. Auto-verify

Trigger the `verify` skill on the generated file. Compare the verification screenshot with the original. If there are layout mismatches, broken assets, or console errors — fix and re-verify.

## Output

Working HTML file at `output/<filename>`.

## Errors

| Error | Action |
|---|---|
| Knowledge base empty | Trigger `learn` skill first |
| Screenshot is ambiguous | Ask the user to clarify specific elements |
| Component not in library | Use closest match + custom CSS, note it to user |
| Verification fails | Fix issues, re-verify, report remaining problems |
