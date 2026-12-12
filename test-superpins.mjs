// Run after `bun run build`: node --test test-superpins.mjs
// These exercise the shipped module's input/lifecycle behavior. Layout itself
// requires Zen/Gecko; see SuperPins/SCROLLING-VERIFICATION.md.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const modulePath =
  process.env.SUPERPINS_MODULE ??
  new URL("SuperPins/dist/section-scrolling.uc.mjs", import.meta.url);
const source = () => readFileSync(modulePath, "utf8");

function fixture() {
  const events = new Map();
  const frames = new Map();
  const styles = new Set();
  const unloads = [];
  const media = { matches: true };
  let frameId = 0;
  let queried = null;
  const pane = {
    isConnected: true,
    scrollTop: 0,
    scrollHeight: 1000,
    clientHeight: 200,
    getBoundingClientRect: () => ({
      left: 0,
      right: 200,
      top: 0,
      bottom: 200,
      height: 200,
    }),
    contains: (node) => node === pane,
  };
  const tab = {
    isConnected: true,
    revealed: 0,
    closest: () => tab,
    getBoundingClientRect: () => ({ height: 36 }),
    scrollIntoView(options) {
      assert.equal(options.block, "nearest");
      assert.ok(["instant", "smooth"].includes(options.behavior));
      this.behavior = options.behavior;
      this.revealed++;
    },
  };
  const win = {
    addEventListener(name, fn) {
      if (!events.has(name)) events.set(name, new Set());
      events.get(name).add(fn);
    },
    removeEventListener: (name, fn) => events.get(name)?.delete(fn),
    addUnloadListener: (fn) => unloads.push(fn),
    matchMedia(query) {
      assert.match(query, /uc\.pins\.stay-at-top/);
      assert.match(query, /zen\.tabs\.vertical/);
      return media;
    },
  };
  const context = vm.createContext({
    window: win,
    document: {
      createElementNS: () => ({
        remove() {
          styles.delete(this);
        },
      }),
      documentElement: { appendChild: (style) => styles.add(style) },
      querySelector: () => queried,
    },
    gBrowser: { selectedTab: tab },
    requestAnimationFrame: (fn) => {
      frames.set(++frameId, fn);
      return frameId;
    },
    cancelAnimationFrame: (id) => frames.delete(id),
  });
  const load = () => vm.runInContext(source(), context);
  const fire = (name, extra = {}) => {
    for (const fn of events.get(name) ?? []) fn({ type: name, ...extra });
  };
  const frame = (now = 16) => {
    const pending = [...frames.values()];
    frames.clear();
    pending.forEach((fn) => fn(now));
  };
  const drag = (y = 195) =>
    fire("dragover", {
      target: { closest: () => pane },
      dataTransfer: { types: ["application/x-moz-tabbrowser-tab"] },
      clientX: 100,
      clientY: y,
    });
  return {
    win,
    browser: context.gBrowser,
    media,
    pane,
    tab,
    styles,
    events,
    frames,
    unloads,
    load,
    fire,
    frame,
    drag,
    setQuery: (element) => {
      queried = element;
    },
  };
}

test("Sine registers both scripts and preserves the orientation patch", () => {
  const theme = JSON.parse(
    readFileSync(new URL("SuperPins/theme.json", import.meta.url))
  );
  assert.deepEqual(theme.scripts["dist/patches.uc.mjs"].include, [
    "chrome://browser/content/browser.xhtml",
  ]);
  assert.deepEqual(theme.scripts["dist/section-scrolling.uc.mjs"].include, [
    "chrome://browser/content/browser.xhtml",
  ]);
  assert.equal(theme.supportsUnload, true);
});

test("author style shrinks the shadow slot without touching Essentials", () => {
  const f = fixture();
  f.load();
  assert.equal(f.styles.size, 1);
  const css = [...f.styles][0].textContent;
  assert.match(css, /::part\(items-wrapper\)/);
  assert.match(css, /min-height:\s*0\s*!important/);
  assert.doesNotMatch(css, /essentials/i);
});

test("selection, focus and resize reveal native tabs only while enabled", () => {
  const f = fixture();
  f.load();
  f.fire("TabSelect");
  f.frame();
  f.fire("focusin", { target: f.tab });
  f.frame();
  f.fire("resize");
  f.frame();
  assert.equal(f.tab.revealed, 3);
  f.media.matches = false;
  f.fire("TabSelect");
  f.frame();
  assert.equal(f.tab.revealed, 3);
});

test("pending reveal checks current preference and connection state", () => {
  const f = fixture();
  f.load();
  f.fire("TabSelect");
  f.media.matches = false;
  f.frame();
  assert.equal(f.tab.revealed, 0);
  f.media.matches = true;
  f.fire("TabSelect");
  f.tab.isConnected = false;
  f.frame();
  assert.equal(f.tab.revealed, 0);
});

test("pinned drag scroll continues between dragover events and stops centrally", () => {
  const f = fixture();
  f.load();
  f.drag();
  f.frame();
  const initial = f.pane.scrollTop;
  f.frame(32);
  assert.ok(f.pane.scrollTop > initial);
  f.drag(100);
  const stopped = f.pane.scrollTop;
  f.frame(48);
  assert.equal(f.pane.scrollTop, stopped);
  assert.equal(f.frames.size, 0);
});

for (const event of ["drop", "dragend", "blur", "dragleave"]) {
  test(`${event} stops pending drag scroll`, () => {
    const f = fixture();
    f.load();
    f.drag();
    f.fire(event, { relatedTarget: null });
    f.frame();
    assert.equal(f.pane.scrollTop, 0);
    assert.equal(f.frames.size, 0);
  });
}

test("preference changes stop an ongoing drag", () => {
  const f = fixture();
  f.load();
  f.drag();
  f.frame();
  const previous = f.pane.scrollTop;
  f.media.matches = false;
  f.frame(32);
  assert.equal(f.pane.scrollTop, previous);
  assert.equal(f.frames.size, 0);
});

test("reload and Sine unload leave no duplicate handlers, styles or frames", () => {
  const f = fixture();
  f.load();
  f.load();
  assert.equal(f.styles.size, 1);
  for (const listeners of f.events.values()) assert.equal(listeners.size, 1);
  f.drag();
  f.fire("TabSelect");
  f.unloads.at(-1)();
  assert.equal(f.styles.size, 0);
  assert.equal(f.frames.size, 0);
  for (const listeners of f.events.values()) assert.equal(listeners.size, 0);
  assert.equal(f.win.__zenSectionScrollRepair, undefined);
  assert.equal(f.win.__superPinsSlotSizing, undefined);
});

test("another mod owner keeps shared input handlers alive after SuperPins unload", () => {
  const f = fixture();
  f.load();
  const shared = f.win.__zenSectionScrollRepair;
  const other = {};
  shared.owners.set(other, { matches: true });
  f.unloads[0]();
  assert.equal(f.styles.size, 0);
  f.fire("TabSelect");
  f.frame();
  assert.equal(f.tab.revealed, 1);
  shared.release(other);
  assert.equal(f.win.__zenSectionScrollRepair, undefined);
  for (const listeners of f.events.values()) assert.equal(listeners.size, 0);
});

// Version 2: the ordinary list also scrolls while dragging at its edges, and a
// drag just above it (the New Tab row) scrolls it up, so tabs can move upwards.
function normalFixture({ scrollTop = 400 } = {}) {
  const f = fixture();
  const normal = {
    isConnected: true,
    scrollTop,
    scrollHeight: 4000,
    clientHeight: 300,
    getBoundingClientRect: () => ({
      left: 0,
      right: 200,
      top: 258,
      bottom: 558,
      height: 300,
    }),
  };
  f.load();
  // Point the module's document lookups at this list.
  const inside = {
    closest: (selector) =>
      selector.includes("normal-tabs-section") ? normal : null,
  };
  const above = { closest: () => null };
  f.setQuery(normal);
  const at = (y) =>
    f.fire("dragover", {
      target: y < 258 ? above : inside,
      dataTransfer: { types: ["application/x-moz-tabbrowser-tab"] },
      clientX: 100,
      clientY: y,
    });
  return { ...f, normal, at };
}

test("ordinary list scrolls at its edges, faster nearer the edge", () => {
  const f = normalFixture();
  f.at(300);
  f.frame();
  const slow = 400 - f.normal.scrollTop;
  f.normal.scrollTop = 400;
  f.at(259);
  f.frame(32);
  const fast = 400 - f.normal.scrollTop;
  assert.ok(slow > 0 && fast > slow * 4, `slow ${slow}, fast ${fast}`);
  f.at(400);
  assert.equal(f.frames.size, 0);
  f.normal.scrollTop = 400;
  f.at(556);
  f.frame(48);
  assert.ok(f.normal.scrollTop > 400);
});

test("the row just above the list scrolls it up and stops at the top", () => {
  const f = normalFixture({ scrollTop: 30 });
  f.at(240);
  f.frame();
  assert.ok(f.normal.scrollTop < 30);
  f.normal.scrollTop = 0;
  f.frame(32);
  assert.equal(f.frames.size, 0);
  f.at(240);
  assert.equal(f.frames.size, 0);
  f.normal.scrollTop = 30;
  f.at(150);
  assert.equal(f.frames.size, 0);
});

test("a version 4 copy takes over a version 3 copy and keeps both owners", () => {
  const f = fixture();
  const oldOwners = new Map([[{}, { matches: true }]]);
  let oldListening = true;
  const old = {
    version: 3,
    owners: oldOwners,
    release(owner) {
      oldOwners.delete(owner);
      if (!oldOwners.size) {
        oldListening = false;
        if (f.win.__zenSectionScrollRepair === old)
          delete f.win.__zenSectionScrollRepair;
      }
    },
  };
  const [oldOwner] = oldOwners.keys();
  f.win.__zenSectionScrollRepair = old;
  f.load();
  const shared = f.win.__zenSectionScrollRepair;
  assert.notEqual(shared, old);
  assert.equal(shared.version, 4);
  assert.equal(oldListening, false);
  assert.equal(shared.owners.size, 2);
  old.release(oldOwner);
  assert.equal(shared.owners.size, 1);
  f.unloads.at(-1)();
  for (const listeners of f.events.values()) assert.equal(listeners.size, 0);
  assert.equal(f.win.__zenSectionScrollRepair, undefined);
});

test("a distant return to a folder after closing a tab respects reduced motion", () => {
  const f = fixture();
  f.load();
  f.tab.group = { localName: "zen-folder" };
  const previousTab = {};
  const select = () => f.fire("TabSelect", { detail: { previousTab } });
  select();
  f.frame();
  assert.equal(f.tab.behavior, "instant");
  select();
  previousTab.closing = true;
  f.frame();
  assert.equal(f.tab.behavior, "smooth");
  f.win.gReduceMotion = true;
  select();
  f.frame();
  assert.equal(f.tab.behavior, "instant");
  f.win.gReduceMotion = false;
  f.tab.group = null;
  f.tab.pinned = true;
  select();
  f.frame();
  assert.equal(f.tab.behavior, "smooth");
  f.tab.pinned = false;
  select();
  f.frame();
  assert.equal(f.tab.behavior, "instant");
});

test("a folded selection waits for its height animation and respects cancellation, selection and unload", async () => {
  for (const outcome of ["finish", "cancel", "switch", "unload", "focus"]) {
    const f = fixture();
    f.load();
    // A collapsed outer folder can hide the tab of an open inner folder.
    f.tab.group = { localName: "zen-folder", collapsed: false };
    const motion = Promise.withResolvers();
    f.tab.getAnimations = () => [
      {
        effect: { getKeyframes: () => [{ height: "0px" }] },
        finished: motion.promise,
      },
    ];
    f.fire("TabSelect");
    f.frame();
    assert.equal(f.tab.revealed, 0);
    if (outcome === "focus") {
      const neighbor = { ...f.tab, group: null };
      f.fire("focusin", { target: { closest: () => neighbor } });
      f.frame();
      assert.equal(neighbor.revealed, 1);
    }
    if (outcome === "switch") f.browser.selectedTab = {};
    if (outcome === "unload") f.unloads.at(-1)();
    if (outcome === "cancel") motion.reject(new Error("replaced"));
    else motion.resolve();
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(f.tab.revealed, outcome === "finish" ? 1 : 0);
    if (outcome === "finish") assert.equal(f.tab.behavior, "smooth");
  }
});

test("only a current confirmed address reveals a reused blank tab", () => {
  const f = fixture();
  f.load();
  f.win.gZenUIManager = { _isOwner: (seq) => seq === 45 };
  const close = (closeSeq, onElementPicked = true) =>
    f.fire("ZenURLBarClosed", { detail: { closeSeq, onElementPicked } });
  close(44);
  f.frame();
  close(45, false);
  f.frame();
  assert.equal(f.tab.revealed, 0);
  close(45);
  f.frame();
  assert.equal(f.tab.revealed, 1);
  close(45);
  f.browser.selectedTab = {};
  f.frame();
  assert.equal(f.tab.revealed, 1);
});

test("auto-grow only changes orientation in icon grids and gives it back on unload", () => {
  const source = readFileSync(
    new URL("SuperPins/dist/patches.uc.mjs", import.meta.url),
    "utf8"
  );
  const mode = new EventTarget();
  mode.matches = false;
  const win = new EventTarget();
  const unloads = [];
  win.addUnloadListener = (fn) => unloads.push(fn);
  win.matchMedia = (query) => {
    for (const pref of [
      "zen.tabs.vertical",
      "zen.view.sidebar-expanded",
      "uc.pins.auto-grow",
      "uc.pins.legacy-layout",
    ])
      assert.ok(query.includes(pref));
    return mode;
  };
  const panes = [];
  function pane() {
    const node = {
      attrs: new Map([["orient", "vertical"]]),
      getAttribute(name) {
        return this.attrs.get(name) ?? null;
      },
      setAttribute(name, value) {
        this.attrs.set(name, value);
      },
      hasAttribute(name) {
        return this.attrs.has(name);
      },
      removeAttribute(name) {
        this.attrs.delete(name);
      },
    };
    panes.push(node);
    return node;
  }
  const listening = new Map();
  class Observer {
    constructor(fn) {
      this.fn = fn;
    }
    observe(el, options) {
      assert.equal(options.attributeFilter.join(","), "orient");
      listening.set(el, this.fn);
    }
    disconnect() {
      for (const [el, fn] of listening)
        if (fn === this.fn) listening.delete(el);
    }
  }
  const context = vm.createContext({
    window: win,
    MutationObserver: Observer,
    document: { querySelectorAll: () => panes },
  });
  const first = pane();
  vm.runInContext(source, context);
  assert.equal(first.getAttribute("orient"), "vertical");
  assert.equal(listening.size, 0);
  mode.matches = true;
  mode.dispatchEvent(new Event("change"));
  assert.equal(first.hasAttribute("orient"), false);
  first.setAttribute("orient", "vertical");
  listening.get(first)([{ target: first }]);
  assert.equal(first.hasAttribute("orient"), false);
  const second = pane();
  win.dispatchEvent(new Event("ZenWorkspacesUIUpdate"));
  assert.equal(second.hasAttribute("orient"), false);
  assert.equal(listening.size, 2);
  mode.matches = false;
  mode.dispatchEvent(new Event("change"));
  assert.equal(listening.size, 0);
  assert.equal(first.getAttribute("orient"), "vertical");
  mode.matches = true;
  mode.dispatchEvent(new Event("change"));
  vm.runInContext(source, context);
  unloads[0]();
  assert.equal(listening.size, 2);
  first.setAttribute("orient", "horizontal");
  unloads[1]();
  assert.equal(first.getAttribute("orient"), "horizontal");
  assert.equal(second.getAttribute("orient"), "vertical");
  assert.equal(listening.size, 0);
  mode.dispatchEvent(new Event("change"));
  assert.equal(listening.size, 0);
});
