// Plays a generated app in headless Edge/Chrome and reports what happened.
// No dependencies: Node 22+ and an installed browser.
//
//   node playtest.mjs <page.html> <steps.json>
//
// steps.json: { "viewport": [390, 844], "touch": true, "lang": "ja", "steps": [ ... ] }
// steps:
//   {"wait": 500}
//   {"click": "#start"}  or  {"click": [120, 300]}
//   {"drag": [[100,300],[250,300]], "ms": 400}
//   {"key": "ArrowRight", "ms": 800}          hold a key for ms
//   {"until": "window.__game.x > 5"}         waits (15s at most) for a moment worth reacting to
//   {"eval": "document.title"}                prints the value
//   {"expect": "window.score > 0"}            fails the run when falsy
//   {"shot": "shots/title.png"}               .png or .jpg, path relative to the current folder
// Exit code 1 on any page error, failed step, or blocked network request.
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve, isAbsolute } from "node:path";
import { pathToFileURL } from "node:url";

const [page, stepsFile] = process.argv.slice(2);
if (!page || !stepsFile) {
  console.error("usage: node playtest.mjs <page.html> <steps.json>");
  process.exit(2);
}
// Chrome first: headless Edge drops canvas pages to ~2 fps after a few seconds.
const browser = [
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
].find(existsSync);
if (!browser) throw new Error("Edge or Chrome not found");

const plan = JSON.parse(readFileSync(stepsFile, "utf8"));
const [width, height] = plan.viewport ?? [1280, 800];
const problems = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const profile = mkdtempSync(join(tmpdir(), "aadd-playtest-"));
const proc = spawn(browser, [
  "--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`,
  "--disable-backgrounding-occluded-windows", "--disable-renderer-backgrounding",
  "--no-first-run", "--no-default-browser-check", "--mute-audio",
  "--autoplay-policy=user-gesture-required", "about:blank",
], { stdio: ["ignore", "ignore", "pipe"] });

const deadline = setTimeout(() => { console.error("FAIL playtest timed out after 360s"); finish(1); }, 360000);

function finish(code) {
  clearTimeout(deadline);
  proc.once("exit", () => {
    try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch {}
    process.exit(code);
  });
  proc.kill();
  setTimeout(() => process.exit(code), 4000);
}

const wsUrl = await new Promise((ok, no) => {
  let buf = "";
  proc.stderr.on("data", (d) => {
    buf += d;
    const m = buf.match(/DevTools listening on (ws:\S+)/);
    if (m) ok(m[1]);
  });
  proc.on("exit", () => no(new Error("browser exited early")));
});
const port = new URL(wsUrl).port;
const targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
const ws = new WebSocket(targets.find((t) => t.type === "page").webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener("open", r));

let nextId = 0;
const waiting = new Map();
let onLoad;
const loaded = new Promise((r) => (onLoad = r));
ws.addEventListener("message", ({ data }) => {
  const m = JSON.parse(data);
  if (m.id) {
    const w = waiting.get(m.id);
    waiting.delete(m.id);
    return m.error ? w.no(new Error(m.error.message)) : w.ok(m.result);
  }
  const p = m.params;
  if (m.method === "Page.loadEventFired") onLoad();
  if (m.method === "Runtime.exceptionThrown")
    problems.push("page error: " + (p.exceptionDetails.exception?.description ?? p.exceptionDetails.text));
  if (m.method === "Runtime.consoleAPICalled" && ["error", "warning"].includes(p.type)) {
    const text = p.args.map((a) => a.value ?? a.description).join(" ");
    if (p.type === "error") problems.push("console.error: " + text);
    else console.log("console.warn:", text);
  }
  if (m.method === "Page.javascriptDialogOpening") send("Page.handleJavaScriptDialog", { accept: true });
  if (m.method === "Fetch.requestPaused") {
    const url = p.request.url;
    if (/^(file|data|blob|about):/.test(url)) send("Fetch.continueRequest", { requestId: p.requestId });
    else {
      problems.push("external request blocked: " + url);
      send("Fetch.failRequest", { requestId: p.requestId, errorReason: "BlockedByClient" });
    }
  }
});
function send(method, params = {}) {
  return new Promise((ok, no) => {
    waiting.set(++nextId, { ok, no });
    ws.send(JSON.stringify({ id: nextId, method, params }));
  });
}
async function evaluate(expression) {
  const r = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true, userGesture: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
  return r.result.value;
}
const mouse = (type, x, y) =>
  send("Input.dispatchMouseEvent", { type, x, y, button: "left", buttons: type === "mouseReleased" ? 0 : 1, clickCount: 1 });
const touch = (type, x, y) =>
  send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
const down = (x, y) => (plan.touch ? touch("touchStart", x, y) : mouse("mousePressed", x, y));
const move = (x, y) => (plan.touch ? touch("touchMove", x, y) : mouse("mouseMoved", x, y));
const up = (x, y) => (plan.touch ? touch("touchEnd", x, y) : mouse("mouseReleased", x, y));

const KEYS = { ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, Enter: 13, " ": 32, Space: 32, Escape: 27, Tab: 9 };
async function key(name, ms) {
  const k = name === "Space" ? " " : name;
  const code = k === " " ? "Space" : k.length === 1 ? "Key" + k.toUpperCase() : k;
  const base = { key: k, code, windowsVirtualKeyCode: KEYS[k] ?? k.toUpperCase().charCodeAt(0) };
  const text = k === "Enter" ? "\r" : k.length === 1 ? k : undefined;
  await send("Input.dispatchKeyEvent", { type: text ? "keyDown" : "rawKeyDown", text, ...base });
  await sleep(ms);
  await send("Input.dispatchKeyEvent", { type: "keyUp", ...base });
}

// Finds the element's centre and checks nothing covers it, as a real click would need.
const locate = (sel) => evaluate(`(() => {
  const e = document.querySelector(${JSON.stringify(sel)});
  if (!e) return { error: "not found" };
  e.scrollIntoView({ block: "center", behavior: "instant" });
  const r = e.getBoundingClientRect();
  if (!r.width || !r.height) return { error: "has no size (hidden?)" };
  const x = r.x + r.width / 2, y = r.y + r.height / 2, top = document.elementFromPoint(x, y);
  if (!top || !(e === top || e.contains(top) || top.contains(e)))
    return { error: "covered by " + (top ? top.tagName + "#" + top.id + "." + top.className : "nothing (off screen)") };
  return { x, y };
})()`);

async function run(s) {
  if ("wait" in s) return sleep(s.wait);
  if ("click" in s) {
    let [x, y] = Array.isArray(s.click) ? s.click : [];
    if (x === undefined) {
      const at = await locate(s.click);
      if (at.error) throw new Error(`${s.click} ${at.error}`);
      ({ x, y } = at);
    }
    await down(x, y);
    await sleep(60);
    return up(x, y);
  }
  if ("drag" in s) {
    const pts = s.drag, per = Math.ceil((s.ms ?? 400) / 16 / Math.max(1, pts.length - 1));
    await down(...pts[0]);
    for (let i = 1; i < pts.length; i++)
      for (let n = 1; n <= per; n++) {
        const [a, b] = [pts[i - 1], pts[i]];
        await move(a[0] + ((b[0] - a[0]) * n) / per, a[1] + ((b[1] - a[1]) * n) / per);
        await sleep(16);
      }
    return up(...pts.at(-1));
  }
  if ("key" in s) return key(s.key, s.ms ?? 60);
  if ("until" in s) {
    for (const end = Date.now() + 15000; !(await evaluate(s.until)); await sleep(8))
      if (Date.now() > end) throw new Error("did not happen within 15s: " + s.until);
    return;
  }
  if ("eval" in s) return console.log("eval", s.eval.slice(0, 80), "=>", JSON.stringify(await evaluate(s.eval)));
  if ("expect" in s) {
    if (!(await evaluate(s.expect))) throw new Error("expectation is false: " + s.expect);
    return console.log("ok", s.expect.slice(0, 100));
  }
  if ("shot" in s) {
    const out = resolve(s.shot), rel = relative(process.cwd(), out);
    if (rel.startsWith("..") || isAbsolute(rel) || !/\.(png|jpg)$/.test(out))
      throw new Error("shot must be a .png or .jpg inside the current folder");
    const { data } = await send("Page.captureScreenshot", out.endsWith(".jpg") ? { format: "jpeg", quality: 80 } : { format: "png" });
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, Buffer.from(data, "base64"));
    return console.log("saved", s.shot);
  }
  throw new Error("unknown step " + JSON.stringify(s));
}

try {
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Fetch.enable", { patterns: [{ urlPattern: "*" }] });
  await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: !!plan.touch });
  if (plan.touch) await send("Emulation.setTouchEmulationEnabled", { enabled: true });
  if (plan.lang) {
    const { userAgent } = await send("Browser.getVersion");
    await send("Emulation.setUserAgentOverride", { userAgent, acceptLanguage: plan.lang });
  }
  await send("Page.bringToFront");
  await send("Emulation.setFocusEmulationEnabled", { enabled: true });
  await send("Page.navigate", { url: pathToFileURL(resolve(page)).href });
  await loaded;
  await sleep(300);
  for (const [i, s] of plan.steps.entries()) {
    try { await run(s); }
    catch (e) { problems.push(`step ${i} ${JSON.stringify(s).slice(0, 120)}: ${e.message}`); break; }
  }
  const overflow = await evaluate("document.documentElement.scrollWidth - innerWidth");
  if (overflow > 1) problems.push(`page is ${overflow}px wider than the ${width}px screen`);
} catch (e) {
  problems.push("playtest: " + e.message);
}
for (const p of problems) console.log("FAIL", p);
console.log(problems.length ? `${problems.length} problem(s)` : "PASS");
finish(problems.length ? 1 : 0);
