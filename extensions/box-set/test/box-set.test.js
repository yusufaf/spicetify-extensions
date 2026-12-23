const test = require("node:test");
const assert = require("node:assert/strict");
const { BS_EXTENSIONS, bsParseDisabled, bsStatuses, bsBase, bsLoad } = require("../box-set.js");
const manifests = require("../../../manifest.json");

const DEFAULT_BASE = "https://cdn.jsdelivr.net/gh/yusufaf/spicetify-extensions@main/";
const A = { slug: "a", file: "a.js", name: "A" };
const B = { slug: "b", file: "b-file.js", name: "B" };
const statuses = (disabled, installed) => bsStatuses([A, B], disabled, installed).map(({ status }) => status);

test("the list matches manifest.json, without Box Set itself", () => {
  const expected = manifests
    .map(({ main, name }) => ({ slug: main.split("/")[1], file: main.split("/")[2], name }))
    .filter(({ slug }) => slug !== "box-set");
  assert.deepEqual(BS_EXTENSIONS, expected);
});

test("unreadable opt-outs count as none", () => {
  for (const text of [null, "", "{", "null", "{}", '"a"', "3"]) assert.deepEqual(bsParseDisabled(text), [], String(text));
  assert.deepEqual(bsParseDisabled('["a", 1, null, "b"]'), ["a", "b"]);
});

test("extensions load by default and keep their fields and order", () => {
  assert.deepEqual(bsStatuses([A, B], [], []), [{ ...A, status: "load" }, { ...B, status: "load" }]);
});

test("a turned off extension is disabled", () => {
  assert.deepEqual(statuses(["b"], []), ["load", "disabled"]);
});

test("an extension installed on its own is separate, matched by file name", () => {
  assert.deepEqual(statuses([], ["other.js", "b-file.js"]), ["load", "separate"]);
  assert.deepEqual(statuses([], ["b"]), ["load", "load"]);
});

test("separate wins over disabled, because that copy runs anyway", () => {
  assert.deepEqual(statuses(["a"], ["a.js"]), ["separate", "load"]);
});

test("opt-outs for extensions that don't exist are ignored", () => {
  assert.deepEqual(statuses(["gone"], []), ["load", "load"]);
});

test("the base address follows the script's host and ref", () => {
  const path = "extensions/box-set/box-set.js?time=1";
  for (const base of [
    DEFAULT_BASE,
    "https://cdn.jsdelivr.xyz/gh/yusufaf/spicetify-extensions@main/",
    "https://cdn.jsdelivr.net/gh/yusufaf/spicetify-extensions@fix/some-branch/",
  ]) assert.equal(bsBase(base + path), base);
});

test("the base address falls back to the default", () => {
  for (const url of [
    undefined,
    "",
    "https://xpui.app.spotify.com/extensions/box-set.js",
    "https://cdn.jsdelivr.net/gh/someone/spicetify-extensions@main/extensions/box-set/box-set.js",
    "https://example.com/gh/yusufaf/spicetify-extensions@main/extensions/box-set/box-set.js",
  ]) assert.equal(bsBase(url), DEFAULT_BASE, String(url));
});

/** A browser whose requests succeed or fail in the given order. */
function fakeBrowser(results, online = true) {
  const urls = [];
  const browser = {
    urls,
    waits: 0,
    delays: [],
    inject: async (url) => {
      urls.push(url.replace(/\?time=\d+$/, ""));
      return results.shift();
    },
    isOnline: () => online,
    wait: async (ms) => { browser.delays.push(ms); },
    untilOnline: async () => {
      browser.waits++;
      online = true;
    },
  };
  return browser;
}
const NET = `${DEFAULT_BASE}extensions/b/b-file.js`;
const XYZ = NET.replace(".net", ".xyz");

test("loads from the first host when it works", async () => {
  const browser = fakeBrowser([true]);
  assert.equal(await bsLoad(B, DEFAULT_BASE, browser), true);
  assert.deepEqual(browser.urls, [NET]);
});

test("retries both hosts after each pause, then gives up", async () => {
  const browser = fakeBrowser([]);
  assert.equal(await bsLoad(B, DEFAULT_BASE, browser), false);
  assert.deepEqual(browser.urls, [NET, XYZ, NET, XYZ, NET, XYZ]);
  assert.deepEqual(browser.delays, [5000, 30000]);
});

test("loads after a pause when the network was late", async () => {
  const browser = fakeBrowser([false, false, true]);
  assert.equal(await bsLoad(B, DEFAULT_BASE, browser), true);
  assert.deepEqual(browser.delays, [5000]);
});

test("falls back from .xyz to .net", async () => {
  const browser = fakeBrowser([false, true]);
  assert.equal(await bsLoad(B, DEFAULT_BASE.replace(".net", ".xyz"), browser), true);
  assert.deepEqual(browser.urls, [XYZ, NET]);
});

test("waits for a connection and starts over", async () => {
  const browser = fakeBrowser([false, false, true], false);
  assert.equal(await bsLoad(B, DEFAULT_BASE, browser), true);
  assert.equal(browser.waits, 1);
  assert.deepEqual(browser.delays, []);
  assert.deepEqual(browser.urls, [NET, XYZ, NET]);
});
