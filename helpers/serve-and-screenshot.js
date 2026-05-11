#!/usr/bin/env node

import { chromium } from "playwright";
import { createServer } from "http";
import fs from "fs";
import path from "path";

const file = process.argv[2];
if (!file) { console.error("Usage: node serve-and-screenshot.js <html-file> [--open] [--port N]"); process.exit(1); }

const args = process.argv.slice(3);
const open = args.includes("--open");
const port = args.includes("--port") ? args[args.indexOf("--port") + 1] : 3333;

const htmlPath = path.resolve(file);
if (!fs.existsSync(htmlPath)) { console.error(`Not found: ${htmlPath}`); process.exit(1); }

const types = {
  ".html": "text/html", ".css": "text/css", ".js": "application/javascript",
  ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml",
  ".woff2": "font/woff2", ".woff": "font/woff", ".ttf": "font/ttf",
};

const server = createServer((req, res) => {
  const fp = path.join(path.dirname(htmlPath), req.url === "/" ? path.basename(htmlPath) : req.url);
  if (!fs.existsSync(fp)) { res.writeHead(404); res.end("Not found"); return; }
  res.writeHead(200, { "Content-Type": types[path.extname(fp)] || "application/octet-stream" });
  fs.createReadStream(fp).pipe(res);
});

server.listen(port, async () => {
  const browser = await chromium.launch({ headless: !open });
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();

  const errors = [];
  page.on("console", msg => { if (msg.type() === "error") errors.push(msg.text()); });
  page.on("pageerror", err => errors.push(err.message));

  await page.goto(`http://localhost:${port}`, { waitUntil: "networkidle", timeout: 15000 });

  const screenshotPath = htmlPath.replace(/\.html$/, "-verify.png");
  await page.screenshot({ path: screenshotPath, fullPage: true });

  const report = await page.evaluate(() => {
    const all = document.querySelectorAll("*");
    const visible = Array.from(all).filter(el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; });
    const imgs = Array.from(document.querySelectorAll("img"));
    const broken = imgs.filter(i => !i.complete || i.naturalWidth === 0);
    return {
      title: document.title,
      width: document.body.getBoundingClientRect().width,
      height: document.body.getBoundingClientRect().height,
      elements: all.length,
      visible: visible.length,
      images: imgs.length,
      brokenImages: broken.map(i => i.src),
      stylesheets: Array.from(document.querySelectorAll("link[rel='stylesheet']")).map(l => l.href),
      scripts: Array.from(document.querySelectorAll("script[src]")).map(s => s.src),
      hasContent: document.body.innerText.trim().length > 0,
    };
  });

  console.log(JSON.stringify({ ...report, errors, screenshot: screenshotPath }, null, 2));

  if (!open) { await browser.close(); server.close(); }
  else { console.error("\nBrowser open. Ctrl+C to close."); }
});
