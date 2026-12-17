// Run with playwright-core and a local Chrome/Chromium installation.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const http = require("node:http");
const { execFileSync } = require("node:child_process");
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
    async function deckRows() {
      const [deck] = await Promise.all([page.waitForEvent("download"), page.click("#exportDeckBtn")]);
      assert.equal(deck.suggestedFilename(), "leesniveau_vocab.apkg");
      const rows = JSON.parse(execFileSync(process.env.PYTHON || "python3",
        [path.join(__dirname, "check_deck.py"), await deck.path()], {encoding:"utf8"}));
      assert.equal(Object.keys(rows).length, await page.locator("#vocabList .vocab-item").count());
      return rows;
    }
    assert.ok(await page.isDisabled("#exportDeckBtn"));
    async function checkMeaning(token, index, lemma, definition, tag) {
      await page.getByRole("button", {name:token, exact:true}).nth(index).click();
      await page.waitForSelector("#wordPopup:visible");
      assert.equal(await page.textContent("#popupWord"), lemma);
      assert.match(await page.textContent("#popupDef"), definition);
      if (tag) assert.match(await page.textContent("#popupMeta"), tag);
      await page.keyboard.press("Escape");
    }
    await sample("a2", /^A2$/);
    await sample("b2", /^B[12]$/);
    assert.equal(await page.textContent("#wordCount"), "49");
    await checkMeaning("zorgen", 0, "zich zorgen maken", /^to worry/);
    await checkMeaning("pleiten", 0, "pleiten voor", /^to advocate for/);
    await checkMeaning("huurwoningen", 0, "huurwoning", /^rental property/);
    await checkMeaning("gestegen", 0, "stijgen", /^to rise, to increase/);
    for (const token of ["lopen", "vertraging", "op"]) {
      await checkMeaning(token, 0, "vertraging oplopen", /to experience a delay/);
    }
    await checkMeaning("projecten", 0, "project", /project/);
    // The news preset ends with Den Haag. Either word should open the same city.
    assert.equal(await page.locator('#vocabList').getByText("den", {exact:true}).count(), 0);
    for (const word of ["Den", "Haag"]) {
      await page.getByRole("button", {name:word, exact:true}).click();
      await page.waitForSelector("#wordPopup:visible");
      assert.equal(await page.textContent("#popupWord"), "Den Haag");
      assert.equal(await page.textContent("#popupMeta"), "Place name");
      assert.equal(await page.textContent("#popupDef"), "The Hague");
      if (word === "Den") await page.click("#popupStudyBtn");
      await page.keyboard.press("Escape");
    }
    for (const selector of ["#exportCsvBtn", "#exportAnkiBtn"]) {
      const [download] = await Promise.all([page.waitForEvent("download"),page.click(selector)]);
      const output = await fs.readFile(await download.path(), "utf8");
      assert.match(output, /Den Haag.*The Hague.*vanuit Den Haag\./);
      assert.match(output, /huurwoning.*rental property/);
      assert.match(output, /stijgen.*to rise, to increase/);
      assert.match(output, /vertraging oplopen.*to experience a delay/);
      assert.doesNotMatch(output, /pine tree|tenement|eyelid|to run/);
    }
    async function grade(text) {
      if (text !== undefined) await page.fill("#textInput", text);
      await page.click("#gradeBtn");
      await page.waitForSelector("#resultsSection:visible");
    }
    const removeDutch = page.getByRole("button", {name:"Remove Nederlands", exact:true});
    const removeCity = page.getByRole("button", {name:"Remove Den Haag", exact:true});
    assert.match(await page.textContent("#gradeNotice"), /Short sample/);
    await removeDutch.click();
    await page.click('[data-filter="phrase"]');
    await grade();
    assert.equal(await page.getAttribute('[data-filter="phrase"].filter-btn', "aria-pressed"), "true");
    assert.equal(await removeCity.count(), 1);
    const filtered = Object.values(await deckRows());
    assert.ok(filtered.some(([word, gloss]) => word === "Den Haag" && gloss === "The Hague"));
    assert.ok(filtered.every(([word, , label]) => word === "Den Haag" || label === "Phrase"));
    await page.click('[data-filter="all"].filter-btn');
    assert.equal(await removeDutch.count(), 0);
    assert.ok(!Object.values(await deckRows()).some(([word]) => word === "Nederlands"));
    await sample("c1", /^C1$/);
    assert.equal(await removeCity.count(), 0);
    await sample("b2", /^B[12]$/);
    assert.equal(await removeDutch.count(), 1);
    await removeDutch.click();
    await page.click("#clearBtn");
    await sample("b2", /^B[12]$/);
    assert.equal(await removeDutch.count(), 1);
    for (const width of [320, 375, 390, 768]) {
      await page.setViewportSize({width, height:800});
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "Overflow at " + width);
    }
    await page.setViewportSize({width:1280, height:720});
    await grade("The train arrives on time.");
    assert.match(await page.textContent("#gradeNotice"), /another language/);
    for (const id of ["levelBadge", "cefrScale", "whyPanel", "chunkSummaryBar", "a1a2Pct", "b2PlusPct"]) {
      assert.equal(await page.isVisible("#" + id), false, id);
    }
    await grade("xyzzy abcdefg qwerty");
    assert.match(await page.textContent("#gradeNotice"), /dictionary/);
    assert.equal(await page.textContent("#dictionaryCoverage"), "0% dictionary coverage");
    await grade("Het regent vandaag. Ik hou van jou. Ik heb zin in koffie. Ik heb gelijk. Het project loopt uit.");
    assert.match(await page.textContent("#gradeNotice"), /20 words/);
    assert.match(await page.textContent("#coverageDetail"), /19 of 19/);
    await checkMeaning("regent", 0, "regenen", /to rain/);
    await checkMeaning("hou", 0, "houden van", /to love/);
    await checkMeaning("zin", 0, "zin hebben in", /to feel like/);
    await checkMeaning("gelijk", 0, "gelijk hebben", /to be right/);
    for (const token of ["loopt", "uit"]) await checkMeaning(token, 0, "uitlopen", /to run late/);
    await grade("Een kind kan de was doen. Ik moet de was doen.");
    await checkMeaning("was", 0, "een kind kan de was doen", /anyone can do it/);
    await checkMeaning("was", 1, "de was doen", /laundry/);
    const [download] = await Promise.all([page.waitForEvent("download"), page.click("#exportCsvBtn")]);
    const cards = await fs.readFile(await download.path(), "utf8");
    assert.match(cards, /een kind kan de was doen.*anyone can do it.*Een kind kan de was doen\./);
    assert.match(cards, /de was doen.*laundry.*Ik moet de was doen\./);
    await grade("Ik lees vandaag een boek. ".repeat(10));
    assert.equal(await page.isVisible("#gradeNotice"), false);
    assert.equal(await page.isVisible("#cefrScale"), true);
    await page.fill("#textInput", "Mijn ouders houden van dieren. Ik woon in Dieren. Mevrouw Witte zag witte vogels.");
    await page.click("#gradeBtn");
    await page.waitForSelector("#resultsSection:visible");
    await checkMeaning("ouders", 0, "ouders", /^parents$/, /form of ouder/);
    await checkMeaning("dieren", 0, "dieren", /^animals$/, /form of dier/);
    await checkMeaning("Dieren", 0, "Dieren", /place name/, /Place name/);
    await checkMeaning("Witte", 0, "Witte", /Family name/, /Surname/);
    await checkMeaning("witte", 0, "witte", /^white$/, /form of wit/);
    await checkMeaning("vogels", 0, "vogels", /^birds$/);
    for (const selector of ["#exportCsvBtn", "#exportAnkiBtn"]) {
      const [download] = await Promise.all([page.waitForEvent("download"),page.click(selector)]);
      const output = await fs.readFile(await download.path(), "utf8");
      assert.match(output, /ouders.*parents.*Mijn ouders houden van dieren/);
      assert.match(output, /dieren.*animals.*Mijn ouders houden van dieren/);
      assert.match(output, /vogels.*birds.*Mevrouw Witte zag witte vogels/);
      assert.doesNotMatch(output, /synonym of|hamlet|village|surname|Family name/);
    }
    await page.fill("#textInput", "Ik woon in Leiden. De Tweede Kamer stemt. Ik zit op de bank. De bank geeft rente.");
    await page.click("#gradeBtn");
    await page.waitForSelector("#resultsSection:visible");
    await checkMeaning("woon", 0, "wonen", /^to live/);
    await checkMeaning("Leiden", 0, "Leiden", /place name/);
    await checkMeaning("bank", 0, "bank", /sofa/);
    await checkMeaning("bank", 1, "bank", /financial/);
    for (const word of ["Tweede", "Kamer"]) {
      await checkMeaning(word, 0, "Tweede Kamer", /Dutch parliament/);
    }
    for (const selector of ["#exportCsvBtn", "#exportAnkiBtn"]) {
      const [download] = await Promise.all([page.waitForEvent("download"),page.click(selector)]);
      const output = await fs.readFile(await download.path(), "utf8");
      assert.match(output, /bank.*sofa.*Ik zit op de bank\./);
      assert.match(output, /bank.*financial.*De bank geeft rente\./);
      assert.match(output, /Tweede Kamer.*parliament.*De Tweede Kamer stemt\./);
      assert.doesNotMatch(output, /to lead|domicile|physical chamber/);
      if (selector === "#exportAnkiBtn") {
        assert.match(output, /^bank \(1\)\tbench/m);
        assert.match(output, /^bank \(2\)\tbank \(financial/m);
      }
    }
    const mixedDeck = await deckRows();
    assert.deepEqual(await deckRows(), mixedDeck);
    const senses = Object.values(mixedDeck).filter(([front]) => front.startsWith("bank ("));
    assert.deepEqual(senses.map(row => row[0]), ["bank (1)", "bank (2)"]);
    assert.match(senses[0][1], /sofa/);
    assert.match(senses[1][1], /financial/);
    await page.selectOption("#learnerLevelSelect", "2");
    assert.doesNotMatch(await page.textContent("#vocabList"), /Tweede Kamer/);
    await page.click('[data-filter="phrase"]');
    assert.equal(await page.locator("#vocabList .vocab-item").count(), 1);
    assert.match(await page.textContent("#vocabList"), /Tweede Kamer/);
    const single = await deckRows();
    const [guid] = Object.keys(single);
    assert.deepEqual(single[guid], mixedDeck[guid]);
    await page.getByRole("button", {name:"Remove Tweede Kamer", exact:true}).click();
    assert.ok(await page.isDisabled("#exportDeckBtn"));
    await page.selectOption("#learnerLevelSelect", "0");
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
    await checkMeaning("Kijkers", 0, "kijker", /^viewer/);
    await grade("Ik lees café & thee <b>boek</b> [sound:test.mp3].");
    const markup = Object.values(await deckRows());
    assert.ok(markup.some(row => row[3].includes("café & thee <b>boek</b> [sound:test.mp3]")));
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
    await checkMeaning("uitgegaan", 0, "uitgaan van", /^to assume/);
    await checkMeaning("van", 2, "uitgaan van", /^to assume/);
    await checkMeaning("streng", 0, "streng", /^strict$/);
    await checkMeaning("welvaart", 0, "welvaart", /^prosperity, welfare$/);
    await checkMeaning("overnames", 0, "overname", /^takeover$/);
    const c1Deck = Object.values(await deckRows());
    const glosses = new Map(c1Deck.map(([word, definition]) => [word, definition]));
    assert.match(glosses.get("uitgaan van"), /^to assume/);
    assert.ok(!glosses.has("uitgaan"));
    assert.equal(glosses.get("streng"), "strict");
    assert.equal(glosses.get("welvaart"), "prosperity, welfare");
    assert.equal(glosses.get("overname"), "takeover");
    for (const selector of ["#exportCsvBtn", "#exportAnkiBtn"]) {
      const [file] = await Promise.all([page.waitForEvent("download"), page.click(selector)]);
      const output = await fs.readFile(await file.path(), "utf8");
      assert.match(output, /uitgaan van.*to assume.*uitgegaan van/);
      assert.doesNotMatch(output, /dependent-clause|twined object|to go out/);
    }
    assert.ok(c1Deck.some(row => row[2].startsWith("Rare · ")));
    assert.ok(c1Deck.some(row => row[2] === "Compound"));
    assert.deepEqual(errors, []);
    console.log("Chrome passed online/offline grading, samples, keyboard, contextual lookup, filters, exports, Clear, uploads, sections and offline upgrade.");
  } finally {
    await browser.close();
  }
}

main().catch(e => { console.error(e); process.exitCode = 1; }).finally(() => server.close());
