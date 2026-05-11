#!/usr/bin/env node

import { chromium } from "playwright";
import fs from "fs";
import path from "path";

const CONFIG_PATH = path.resolve("config.json");

function loadConfig() {
  if (!fs.existsSync(CONFIG_PATH)) throw new Error("config.json not found");
  return JSON.parse(fs.readFileSync(CONFIG_PATH, "utf-8"));
}

function parseArgs() {
  const args = process.argv.slice(2);
  const parsed = {};
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--version" && args[i + 1]) parsed.version = args[++i];
    if (args[i] === "--demo-url" && args[i + 1]) parsed.demoUrl = args[++i];
    if (args[i] === "--docs-url" && args[i + 1]) parsed.docsUrl = args[++i];
    if (args[i] === "--source-path" && args[i + 1]) parsed.sourcePath = args[++i];
    if (args[i] === "--components" && args[i + 1]) parsed.components = args[++i].split(",");
    if (args[i] === "--full") parsed.full = true;
  }
  return parsed;
}

function dir(p) { fs.mkdirSync(p, { recursive: true }); return p; }
function slug(s) { return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }

async function discoverComponents(page, demoSite) {
  const listUrl = demoSite.url + (demoSite.componentListPath || "");
  console.log(`Discovering components from: ${listUrl}`);
  await page.goto(listUrl, { waitUntil: "networkidle", timeout: 30000 });

  const links = await page.evaluate(() =>
    [...new Map(
      Array.from(document.querySelectorAll("a[href]"))
        .map(a => ({ text: a.textContent.trim(), href: a.href }))
        .filter(l => l.text && l.text.length < 60 && !l.href.includes("#"))
        .map(l => [l.href, l])
    ).values()]
  );
  console.log(`Found ${links.length} links`);
  return links;
}

async function learnComponent(page, name, url, selectors, componentDir) {
  console.log(`  Learning: ${name}`);
  try { await page.goto(url, { waitUntil: "networkidle", timeout: 30000 }); }
  catch { console.log(`  Warning: Timeout on ${url}`); }

  const data = await page.evaluate((sel) => {
    const q = s => document.querySelector(s)?.textContent?.trim() || "";
    const qa = s => Array.from(document.querySelectorAll(s));

    const title = q(sel.componentName) || document.title.split(/[|\-–]/)[0].trim();
    const codeBlocks = qa(sel.codeBlock).map(el => el.textContent.trim()).slice(0, 20);
    const demos = qa(sel.componentDemo).map(el => ({ html: el.outerHTML.substring(0, 5000) })).slice(0, 10);
    const propsTables = qa(sel.propsTable).map(el => el.textContent.trim()).slice(0, 5);
    const fullText = document.body.innerText.substring(0, 10000);
    const cssClasses = [...new Set([...document.querySelectorAll("[class]")].flatMap(el => [...el.classList]))].sort();

    return { title, codeBlocks, demos, propsTables, fullText, cssClasses, url: location.href };
  }, selectors);

  await page.screenshot({ path: path.join(componentDir, "screenshot.png"), fullPage: true });

  let md = `# ${data.title || name}\n\n**Source:** ${data.url}\n\n`;
  if (data.codeBlocks.length) {
    md += `## Code Examples\n\n`;
    data.codeBlocks.forEach((c, i) => { md += `### Example ${i + 1}\n\`\`\`html\n${c}\n\`\`\`\n\n`; });
  }
  if (data.demos.length) {
    md += `## Demo HTML\n\n`;
    data.demos.forEach((d, i) => { md += `### Demo ${i + 1}\n\`\`\`html\n${d.html}\n\`\`\`\n\n`; });
  }
  if (data.propsTables.length) {
    md += `## API / Props\n\n`;
    data.propsTables.forEach(t => { md += `\`\`\`\n${t}\n\`\`\`\n\n`; });
  }
  if (data.cssClasses.length) {
    md += `## CSS Classes\n\n` + data.cssClasses.map(c => `\`${c}\``).join(", ") + "\n\n";
  }

  fs.writeFileSync(path.join(componentDir, "component.md"), md);
  fs.writeFileSync(path.join(componentDir, "raw.json"), JSON.stringify(data, null, 2));
  console.log(`  Done: ${name} — ${data.codeBlocks.length} examples, ${data.demos.length} demos`);
  return data;
}

async function crawlDocs(page, docsSite, docsDir) {
  console.log(`\nCrawling docs: ${docsSite.url}`);
  await page.goto(docsSite.url, { waitUntil: "networkidle", timeout: 30000 });

  const links = await page.evaluate(() =>
    [...new Map(
      Array.from(document.querySelectorAll("nav a[href], aside a[href], .sidebar a[href]"))
        .map(a => ({ text: a.textContent.trim(), href: a.href }))
        .filter(l => l.text && l.text.length < 80)
        .map(l => [l.href, l])
    ).values()].slice(0, 50)
  );
  console.log(`Found ${links.length} doc pages`);

  for (const link of links) {
    try {
      await page.goto(link.href, { waitUntil: "networkidle", timeout: 15000 });
      const content = await page.evaluate(() => {
        const main = document.querySelector("main, article, .content, .docs-content") || document.body;
        return { title: document.title, text: main.innerText.substring(0, 8000) };
      });
      fs.writeFileSync(path.join(docsDir, slug(link.text) + ".md"),
        `# ${content.title}\n\n**URL:** ${link.href}\n\n${content.text}`);
    } catch { /* skip */ }
  }
}

function indexSource(sourcePath, srcDir) {
  console.log(`\nIndexing source: ${sourcePath}`);
  const exts = [".html", ".css", ".js", ".ts", ".scss", ".less"];
  const index = [];

  function walk(d) {
    if (!fs.existsSync(d)) return;
    for (const entry of fs.readdirSync(d, { withFileTypes: true })) {
      const full = path.join(d, entry.name);
      if (entry.isDirectory() && !entry.name.startsWith(".") && entry.name !== "node_modules") walk(full);
      else if (entry.isFile() && exts.some(e => entry.name.endsWith(e))) {
        const rel = path.relative(sourcePath, full);
        const dest = path.join(srcDir, rel);
        dir(path.dirname(dest));
        fs.copyFileSync(full, dest);
        index.push({ path: rel, size: fs.statSync(full).size });
      }
    }
  }
  walk(sourcePath);
  fs.writeFileSync(path.join(srcDir, "_index.json"), JSON.stringify(index, null, 2));
  console.log(`Indexed ${index.length} files`);
}

async function main() {
  const config = loadConfig();
  const args = parseArgs();

  const version = args.version || config.library?.version || "default";
  const demoUrl = args.demoUrl || config.sources?.demoSite?.url;
  const docsUrl = args.docsUrl || config.sources?.docsSite?.url;
  const sourcePath = args.sourcePath || config.sources?.sourceFiles?.localPath;
  const selectors = config.learn?.selectors || {};

  const versionDir = dir(path.resolve("knowledge", version));

  console.log(`\n=== Crawling library v${version} ===\n`);

  const browser = await chromium.launch({ headless: true });
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();

  try {
    if (demoUrl) {
      config.sources.demoSite.url = demoUrl;
      let links = await discoverComponents(page, config.sources.demoSite);
      if (args.components) {
        links = links.filter(l => args.components.some(c =>
          l.text.toLowerCase().includes(c.toLowerCase()) || l.href.toLowerCase().includes(c.toLowerCase())
        ));
      }
      for (const link of links) {
        await learnComponent(page, link.text, link.href, selectors, dir(path.join(versionDir, "components", slug(link.text))));
      }
    }

    if (docsUrl && (args.full || !args.components)) {
      await crawlDocs(page, { url: docsUrl }, dir(path.join(versionDir, "docs")));
    }

    if (sourcePath) indexSource(sourcePath, dir(path.join(versionDir, "source")));

    // Build summary
    const componentsDir = path.join(versionDir, "components");
    if (fs.existsSync(componentsDir)) {
      const components = fs.readdirSync(componentsDir, { withFileTypes: true })
        .filter(d => d.isDirectory())
        .map(d => {
          const rawPath = path.join(componentsDir, d.name, "raw.json");
          if (!fs.existsSync(rawPath)) return null;
          const raw = JSON.parse(fs.readFileSync(rawPath, "utf-8"));
          return { name: d.name, title: raw.title, url: raw.url, codeExamples: raw.codeBlocks.length, demos: raw.demos.length };
        }).filter(Boolean);

      fs.writeFileSync(path.join(versionDir, "summary.json"),
        JSON.stringify({ generatedAt: new Date().toISOString(), version, totalComponents: components.length, components }, null, 2));

      let md = `# Library v${version}\n\n**Components:** ${components.length}\n\n| Component | Examples | Demos |\n|---|---|---|\n`;
      components.forEach(c => { md += `| [${c.title}](components/${c.name}/component.md) | ${c.codeExamples} | ${c.demos} |\n`; });
      fs.writeFileSync(path.join(versionDir, "README.md"), md);

      console.log(`\nDone: ${components.length} components indexed`);
    }
  } finally {
    await browser.close();
  }

  console.log(`Knowledge saved to: ${versionDir}\n`);
}

main().catch(err => { console.error(err.message); process.exit(1); });
