// Run with playwright-core and a local Chrome/Chromium installation.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const http = require("node:http");
const fs = require("node:fs/promises");
const path = require("node:path");
const root = path.resolve(__dirname, "../web");
const types = {".html":"text/html", ".js":"text/javascript", ".mjs":"text/javascript",
  ".wasm":"application/wasm", ".css":"text/css", ".json":"application/json"};
const current = require("node:fs").readFileSync(path.join(root, "app.js"), "utf8")
  .match(/APP_VERSION = "([\d.]+)"/)[1];
const next = current.replace(/\d+$/, n => Number(n) + 1);
let upgrade = false;
const server = http.createServer(async (req, res) => {
  const name = new URL(req.url, "http://localhost").pathname;
  const file = path.resolve(root, "." + (name === "/" ? "/index.html" : name));
  try {
    if (!file.startsWith(root + path.sep)) throw new Error("Missing");
    let content = await fs.readFile(file);
    if (upgrade && /\.(?:html|js)$/.test(file)) {
      content = content.toString().replaceAll(current, next);
    }
    res.writeHead(200, {"Content-Type": types[path.extname(file)] || "application/octet-stream"});
    res.end(content);
  } catch {
    res.writeHead(404);
    res.end();
  }
});

async function main() {
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const browser = await chromium.launch({channel: "chrome", headless: true});
  try {
    const context = await browser.newContext();
    let page = await context.newPage();
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    page.on("console", m => { if (m.type() === "error") console.error(m.text()); });
    const devtools = await context.newCDPSession(page);
    await devtools.send("Network.enable");
    await devtools.send("Network.setCacheDisabled", {cacheDisabled:true});
    const url = "http://127.0.0.1:" + server.address().port + "/";
    await page.goto(url);
    async function ready() {
      await page.waitForFunction(() => /Ready|Could not/.test(document.querySelector("#status").textContent));
      assert.match(await page.textContent("#status"), /^Ready/);
    }
    await ready();
    async function sample(key, expected) {
      await page.click('[data-sample="' + key + '"]');
      await page.waitForSelector("#resultsSection:visible");
      assert.match(await page.textContent("#levelBadge"), expected);
    }
    await sample("a2", /^A2$/);
    await sample("b2", /^B[12]$/);
    await sample("c1", /^C1$/);
    await page.fill("#textInput", "Dr. Jansen leest bijv. de krant. Ik las een boek.");
    await page.click("#gradeBtn");
    await page.waitForSelector("#resultsSection:visible");
    await page.locator(".word-token").first().focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Enter");
    await page.waitForSelector("#wordPopup:visible");
    await page.keyboard.press("Escape");
    assert.equal(await page.evaluate(() => document.activeElement.textContent), "Jansen");
    await page.getByRole("button", {name:"las", exact:true}).click();
    await page.waitForSelector("#wordPopup:visible");
    assert.match(await page.textContent("#popupDef"), /lezen/);
    await page.keyboard.press("Escape");
    for (const selector of ["#exportCsvBtn", "#exportAnkiBtn"]) {
      const [download] = await Promise.all([page.waitForEvent("download"),page.click(selector)]);
      const output = await fs.readFile(await download.path(), "utf8");
      assert.ok(output.includes("Dr. Jansen leest bijv. de krant."));
    }
    await page.evaluate(async () => {
      document.querySelector("#gradeBtn").click();
      // Let the grade request reach the worker before clearing.
      await Promise.resolve();
      document.querySelector("#clearBtn").click();
    });
    await page.waitForTimeout(300);
    assert.equal(await page.isVisible("#resultsSection"), false);
    assert.equal(await page.textContent("#annotatedText"), "");
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
    await context.setOffline(true);
    await page.reload();
    await ready();
    await sample("a2", /^A2$/);
    await page.fill("#textInput", "De minister stelde het besluit uit. ".repeat(80));
    await page.click("#gradeBtn");
    await page.waitForSelector("#chunkSummaryBar:visible");
    assert.equal(await page.textContent("#wordCount"), "480");
    assert.equal(await page.locator(".chunk-badge").count(), 3);
    await page.setInputFiles("#fileInput", {
      name: "test.srt", mimeType: "text/plain",
      buffer: Buffer.from("1\n00:00:00,000 --> 00:00:01,000\n<i>Ik ben heel blij.</i>")
    });
    await page.waitForFunction(() => document.getElementById("wordCount").textContent === "4");
    assert.equal(await page.textContent("#annotatedText"), "Ik ben heel blij.");
    await context.setOffline(false);
    const installing = context.waitForEvent("serviceworker");
    upgrade = true;
    await page.evaluate(async () => (await navigator.serviceWorker.ready).update());
    await page.waitForFunction(async () => Boolean((await navigator.serviceWorker.ready).waiting));
    const replacement = await installing;
    await page.close();
    // Closing a tab only starts activation. Wait until the old cache is retired
    // before opening a new tab so it cannot attach to the previous worker.
    await replacement.evaluate(async old => {
      for (let i = 0; i < 200; i++) {
        if (!(await caches.keys()).includes(old)) return;
        await new Promise(resolve => setTimeout(resolve, 50));
      }
      throw new Error("Old cache still active after upgrade");
    }, "leesniveau-v" + current);
    page = await context.newPage();
    page.on("pageerror", e => errors.push(e.message));
    const nextDevtools = await context.newCDPSession(page);
    await nextDevtools.send("Network.enable");
    await nextDevtools.send("Network.setCacheDisabled", {cacheDisabled:true});
    await context.setOffline(true);
    await page.goto(url + "index.html");
    await ready();
    const footer = await page.textContent("#versionFooter");
    assert.ok(footer.includes("App v" + next), footer);
    await sample("c1", /^C1$/);
    assert.deepEqual(errors, []);
    console.log("Chrome passed online/offline grading, samples, keyboard, lookup, exports, Clear, uploads, sections and offline upgrade.");
  } finally {
    await browser.close();
  }
}

main().catch(e => { console.error(e); process.exitCode = 1; }).finally(() => server.close());
