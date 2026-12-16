"""Exercise the installed SuperPins package in a disposable Linux Zen.

Set ZENSHOT_TOOLS to the development/tools folder of Zen-Mods.
Use --drag to check tab reordering with two Essentials and three ordinary tabs.
Use --capture to regenerate the README examples from the fictional pages below.
Use --folders to also load Better Zen Folders from that checkout.
"""
import argparse
import os
import sys
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import quote

TOOLS = Path(os.environ["ZENSHOT_TOOLS"]).resolve()
sys.path.insert(0, str(TOOLS))
sys.path.insert(0, str(TOOLS.parent / "better-zen-folders" / "tools"))
from zenshot import Screen
from xdo_helpers import DISPLAY, focus_x_window, xdo

ROOT = Path(__file__).resolve().parent
NAMES = ["Maps", "Inbox", "Calendar", "Weather", "Reading", "Tickets", "Gallery",
         "Notes", "Forum", "Transit", "Gardens", "Lighthouse", "Museum",
         "Summer itinerary", "Train times", "Things to pack"]
COLORS = ["2563c2", "117a62", "9c4580", "a14d20", "654cb2", "15748b", "3564ab"]


class Page(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        n = self.path.strip("/")
        if not n.isdigit() or int(n) >= len(NAMES):
            self.send_error(404)
            return
        name = NAMES[int(n)]
        color = COLORS[int(n) % len(COLORS)]
        icon = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">'
                f'<rect width="24" height="24" rx="6" fill="#{color}"/>'
                f'<text x="12" y="18" fill="white" font-family="sans-serif" '
                f'font-weight="bold" font-size="17" text-anchor="middle">{name[0]}</text></svg>')
        html = (f'<title>{name}</title><link rel="icon" href="data:image/svg+xml,{quote(icon)}">'
                f'<h1>{name}</h1>').encode()
        self.send_response(200)
        self.send_header("Content-Type", "text/html")
        self.send_header("Content-Length", str(len(html)))
        self.end_headers()
        self.wfile.write(html)


PREFS = {
    "zen.developer-mode.show-callout": False,
    "ui.prefersReducedMotion": 0,
    "zen.view.sidebar-expanded": True,
    "zen.workspaces.show-workspace-indicator": True,
    "zen.tabs.show-newtab-vertical": True,
    "zen.tabs.rename-tabs": True,
    "zen.view.show-newtab-button-top": True,
    "ui.systemUsesDarkTheme": 0,
    "uc.pins.stay-at-top": True,
    "uc.pins.legacy-layout": True,
    "uc.pins.full-width-folders": True,
    "uc.pins.grid-count": True,
    "uc.pins.auto-grow": True,
    "uc.pins.bg": True,
    "uc.essentials.grid-count": True,
    "uc.essentials.width": "Thin",
    "uc.essentials.gap": "Normal",
    "mod.superpins.essentials.grid-count": "4",
    "mod.superpins.pins.grid-count": "3",
}


def run(screen, z, base, capture, folders):
    z.ready()
    screen.fit(z)
    focus_x_window(z.m)

    def js(body, *args):
        return z.m.chrome("""
          const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
          const rect = el => el.getBoundingClientRect();
          const hit = el => {
            const r = rect(el);
            return r.width > 0 && r.height > 0 && el.contains(document.elementFromPoint(
              r.x + r.width / 2, r.y + r.height / 2));
          };
          const p = Services.prefs;
          const T = window.superPinsTest ??= {};
          return (async () => {""" + body + "})();", *args)

    js("""
      gNavToolbox.style.width = "252px";
      const first = gBrowser.selectedTab;
      const opts = {inBackground:true, triggeringPrincipal:Services.scriptSecurityManager.getSystemPrincipal()};
      T.tabs = Array.from({length: arguments[1]}, (_, i) => gBrowser.addTab(arguments[0] + i, opts));
      for (let i = 0; i < 100 && T.tabs.some(t => t.hasAttribute("busy") ||
            !t.linkedBrowser.currentURI.spec.startsWith(arguments[0])); i++) await sleep(80);
      if (T.tabs.some(t => !t.linkedBrowser.currentURI.spec.startsWith(arguments[0])))
        throw Error("Example pages failed to load");
      T.ess = T.tabs.slice(0,4);
      T.pins = T.tabs.slice(4,10);
      T.inner = T.tabs.slice(10,13);
      T.ordinary = T.tabs.slice(13);
      gBrowser.selectedTab = T.ordinary[0];
      if (first.isEmpty) gBrowser.removeTab(first);
      for (const t of T.ess) {
        gZenPinnedTabManager.addToEssentials(t);
        await sleep(55);
      }
      for (const t of T.pins) gBrowser.pinTab(t);
      T.folder = gZenFolders.createFolder(T.inner, {label:"Weekend trips",renameFolder:false});
      T.ws = gZenWorkspaces.activeWorkspaceElement;
      T.pane = T.ws.pinnedTabsContainer;
      T.grid = gZenWorkspaces.getCurrentEssentialsContainer();
      T.head = T.folder.querySelector(".tab-group-label-container");
      await sleep(900);
      gBrowser.selectedBrowser.focus();
      T.pane.scrollTop = T.ws.tabsContainer.scrollTop = 0;
      await sleep(350);
      return true;
    """, base, len(NAMES))
    def check(name, expression):
        if not js("return (" + expression + ");"):
            raise AssertionError(name)
        print("PASS", name, flush=True)

    check("loaded once", """document.querySelectorAll('#superpins-slot-sizing').length === 1
      && !!window.__superPinsOrientation && window.__zenSectionScrollRepair?.version >= 4""")
    check("Essential grid", "T.ess.every(t=>hit(t) && rect(t).y === rect(T.ess[0]).y)")
    check("pin grid", "T.pins.every(hit) && rect(T.pins[0]).width > 60 && rect(T.pins[0]).width < 95")
    check("full-width folder", "T.inner.every(t => rect(t.querySelector('.tab-label-container')).width > 90)")
    check("centered icons", """T.pins.every(t => {
      const r = rect(t), i = rect(t.querySelector('.tab-icon-image'));
      return Math.abs(r.x + r.width/2 - i.x - i.width/2) < 1;
    })""")
    if capture:
        box = js("""const r = rect(T.grid), a = rect(gNavToolbox);
          return [a.x,r.y,a.width,Math.max(...T.inner.map(t=>rect(t).bottom))-r.y+10];""")
        screen.grab(ROOT / "SuperPins" / "images" / "grid.png", crop=box)

    # Zen can hide just the button. SuperPins can hide the entire row.
    js("""T.divider = T.pane.querySelector('.pinned-tabs-container-separator');
          T.clear = T.divider.querySelector('toolbarbutton');
          T.dividerPrefs = ['zen.view.show-clear-tabs-button', 'uc.tabs.show-separator',
                            'uc.pins.separator-at-bottom'];
          T.saved = T.dividerPrefs.map(key => !p.prefHasUserValue(key) ? null :
            p.getPrefType(key) === p.PREF_STRING ? p.getStringPref(key) : p.getBoolPref(key));
          p.setBoolPref(T.dividerPrefs[0],true);
          p.setStringPref(T.dividerPrefs[1],'pinned-shown');
          p.setBoolPref(T.dividerPrefs[2],false);
          await sleep(450);""")
    def divider_shot(name):
        if capture:
            box = js("""const a = rect(gNavToolbox), last = rect(T.inner.at(-1));
              return [a.x,last.y-2,a.width,Math.min(...T.ordinary.map(t=>rect(t).y))-last.y+2];""")
            screen.grab(ROOT / "SuperPins" / "images" / name, crop=box)
    x, y = js("""const r = rect(T.clear);
      return [mozInnerScreenX+r.x+r.width/2, mozInnerScreenY+r.y+r.height/2];""")
    xdo("mousemove", str(round(x * screen.scale)), str(round(y * screen.scale)), pause=.8)
    check("Clear on hover", "hit(T.clear) && rect(T.divider).height > 0")
    divider_shot("clear.png")
    js("""p.setBoolPref(T.dividerPrefs[0],false);await sleep(400);""")
    check("Zen hides Clear alone", "!rect(T.clear).width && rect(T.divider).height > 0")
    divider_shot("divider-only.png")
    js("""p.setBoolPref(T.dividerPrefs[0],true);
          p.setStringPref(T.dividerPrefs[1],'never');await sleep(400);""")
    check("Never hides the whole row", "!rect(T.divider).height && !rect(T.clear).width")
    xdo("mousemove", str(700 * screen.scale), str(400 * screen.scale), pause=.45)
    divider_shot("no-divider.png")
    js("""T.dividerPrefs.forEach((key,i)=>{
            const val=T.saved[i];
            if (val===null) p.clearUserPref(key);
            else if(typeof val==='string') p.setStringPref(key,val);
            else p.setBoolPref(key,val);
          });
          await sleep(350);""")

    js("""p.setBoolPref('uc.pins.full-width-folders',false);
          await sleep(500);""")
    if folders:
        js("""await window.__betterZenFoldersFolderPins.policy.pin(T.inner[0]);
              await sleep(450);""")
    for kind in ("inner", "pins"):
        x, y = js("""T.tile = T[arguments[0]][0];
              const r = rect(T.tile);
              return [mozInnerScreenX+r.x+r.width/2, mozInnerScreenY+r.y+r.height/2];""", kind)
        xdo("mousemove", str(round(x * screen.scale)), str(round(y * screen.scale)))
        check(kind + " center is clear", """(() => {
          const r = rect(T.tile), target = document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
          return T.tile.matches(':hover') && T.tile.contains(target) &&
            !target.closest('.tab-close-button,.tab-reset-button,.better-zen-folders-url-pin');
        })()""")
        xdo("click", "1", pause=.6)
        check(kind + " selects the tab", "gBrowser.selectedTab === T.tile && T.tile.pinned")
    if folders:
        check("saved address preserved", "window.__betterZenFoldersFolderPins.store.read(T.inner[0]).explicit")
    js("T.tile.toggleMuteAudio(); await sleep(300);")
    check("mute control leaves the center free", """(() => {
      const tile = rect(T.tile), b = T.tile.querySelector('.tab-audio-button');
      return hit(b) && rect(b).x > tile.x + tile.width/2;
    })()""")
    js("T.tile.toggleMuteAudio(); await sleep(250);")
    xdo("click", "3", pause=.45)
    x, y = js("""const r=rect(document.getElementById('context_zen-edit-tab-title'));
                 return [mozInnerScreenX+r.x+r.width/2, mozInnerScreenY+r.y+r.height/2];""")
    xdo("mousemove", str(round(x * screen.scale)), str(round(y * screen.scale)))
    xdo("click", "1", pause=.45)
    check("rename uses a full row", """document.activeElement.id === 'tab-label-input' &&
          rect(document.activeElement).width > 100""")
    xdo("type", "Journey")
    xdo("key", "Return", pause=.6)
    check("rename returns to grid", "T.tile.label === 'Journey' && rect(T.tile).width < 95")
    js("""p.clearUserPref('uc.pinned.height');
          p.setBoolPref('uc.essentials.same-height',true);
          await sleep(350);""")
    check("default heights match", """T.ess.every(t => rect(t).height === rect(T.tile).height &&
          t.scrollHeight <= t.clientHeight + 1)""")
    js("p.clearUserPref('uc.essentials.same-height'); await sleep(300);")
    xdo("mousemove", str(700 * screen.scale), str(420 * screen.scale))
    js("""gBrowser.selectedTab = T.ordinary[0];
          await sleep(400);
          T.fold = async (group, pane) => {
            const heights = [rect(pane).height];
            group.collapsed = true;
            for (let i = 0; i < 22; i++) {
              await new Promise(requestAnimationFrame);
              heights.push(rect(pane).height);
            }
            return heights;
          };""")
    for target, pane in (("T.folder", "T.folder"), ("T.ws.collapsiblePins", "T.pane")):
        js(f"T.frames = await T.fold({target},{pane});")
        check(target + " folds without a jump", """T.frames.at(-1) < T.frames[0] - 24 &&
          T.frames.some(y=>y < T.frames[0]-2 && y > T.frames.at(-1)+2) &&
          Math.max(...T.frames) <= T.frames[0]+1 && Math.min(...T.frames) >= T.frames.at(-1)-1 &&
          !T.inner.some(hit)""")
        js(f"{target}.collapsed = false; await sleep(550);")
        check(target + " reopens", "T.inner.every(hit) && !document.querySelector('[data-superpins-folding]')")
    js("""gBrowser.selectedTab = T.inner[1]; await sleep(400);
          T.folder.collapsed = true; await sleep(500);""")
    check("selected child survives", """hit(T.inner[1]) && !hit(T.inner[2]) &&
          rect(T.folder.groupContainer).height <= rect(T.inner[1]).height + 1""")
    js("""T.folder.collapsed = false; await sleep(480);
          gBrowser.selectedTab = T.ordinary[0];
          p.setBoolPref('uc.pins.full-width-folders',true); await sleep(550);""")
    for pos in ("top", "bottom"):
        js('p.setStringPref("zen.workspaces.indicator-position", arguments[0]); await sleep(650);', pos)
        check(pos + " indicator", """hit(T.ws.indicator) && hit(T.head) &&
              T.ess.every(hit) && T.pins.every(hit)""")
    js("""p.setStringPref('uc.essentials.position','bottom');
          p.setStringPref('zen.workspaces.indicator-position','top');
          p.setBoolPref('zen.view.sidebar-expanded',false);
          window.resizeTo(1050,505);
          await sleep(1000);""")
    check("compact sidebar", """hit(T.ws.indicator) && rect(T.pane).height >= 39
      && [T.pane,T.grid].every(e=>e.scrollWidth<=e.clientWidth+1)""")
    for role in ("inner", "ordinary", "ess"):
        js("gBrowser.selectedTab=T[arguments[0]].at(-1); await sleep(680);", role)
        check("selected " + role, "hit(gBrowser.selectedTab)")
    js("""p.setBoolPref('zen.view.sidebar-expanded',true);
          p.clearUserPref('uc.essentials.position');
          window.resizeTo(1050,770);
          await sleep(900);
          T.pane.scrollTop=0;
          await sleep(400);""")
    check("auto-grow after reopening", """T.pins.every(hit)
      && rect(T.inner[0].querySelector('.tab-label-container')).width > 90""")
    js("""p.setStringPref('uc.tabs.show-separator','never');
          p.setBoolPref('uc.pins.separator-at-bottom',true);
          await sleep(500);""")
    check("only separator moves", """rect(T.pane).bottom <= rect(T.ws.tabsContainer).top + 1
      && rect(T.pane.querySelector('.pinned-tabs-container-separator')).top >= rect(T.ws.tabsContainer).bottom-1""")
    # Sine imports the two modules asynchronously, even after rebuildMods returns.
    js("""T.orientation = window.__superPinsOrientation;
          T.style = document.getElementById('superpins-slot-sizing');
          await SineAPI.manager.rebuildMods();
          for (let i = 0; i < 100; i++) {
            if (window.__superPinsOrientation && window.__superPinsOrientation !== T.orientation
                && !T.style.isConnected && document.getElementById('superpins-slot-sizing')) break;
            await sleep(50);
          }
          await sleep(350);""")
    check("both scripts reloaded once", """window.__superPinsOrientation
      && window.__superPinsOrientation !== T.orientation && !T.style.isConnected
      && document.querySelectorAll('#superpins-slot-sizing').length === 1
      && window.__zenSectionScrollRepair?.owners.size === 1 && hit(T.head)""")

    # Opening Sine must honour a previously hidden Clear button. Check the
    # controls themselves, including their order, instead of only setting prefs.
    js("""p.setBoolPref('zen.view.show-clear-tabs-button',false);
          p.setBoolPref('uc.pins.separator-at-bottom',false);
          T.settings=gBrowser.addTrustedTab('about:preferences#sineMods');
          gBrowser.selectedTab=T.settings;
          const doc=()=>T.settings.linkedBrowser.contentDocument;
          for (let i=0;i<150 && !doc()?.querySelector('.sineItemConfigureButton');i++) await sleep(100);
          T.doc=doc(); T.doc.defaultView.gotoPref('paneSineMods'); await sleep(700);
          const item=T.doc.querySelector('.sineItem[mod-id="ad97bb70-0066-4e42-9b5f-173a5e42c6fc"]');
          item.querySelector('.sineItemConfigureButton').click(); await sleep(850);
          T.dialog=item.querySelector('dialog[open]');
          T.toggle=T.dialog.querySelector('#zen-view-show-clear-tabs-button checkbox');
          T.doc.activeElement?.blur(); await sleep(300);""")
    check("Clear switch respects an existing off setting", """!T.toggle.checked
      && !p.getBoolPref('zen.view.show-clear-tabs-button')
      && T.dialog.querySelector('#uc-tabs-show-separator menulist').value === 'never'""")
    check("divider controls fit at the top", """rect(T.dialog).width <= 696
      && T.dialog.scrollWidth <= T.dialog.clientWidth+1
      && rect(T.toggle).bottom < rect(T.dialog).bottom
      && T.dialog.querySelector('.separator-label').textContent === 'Divider and Clear'""")
    js("T.toggle.click(); await sleep(800);")
    check("Clear switch updates Zen", "p.getBoolPref('zen.view.show-clear-tabs-button')")
    if capture:
        box = js("""const w=T.doc.defaultView, d=rect(T.dialog);
          const next=rect(T.dialog.querySelectorAll('.separator-label')[1].parentElement);
          return [w.mozInnerScreenX+d.left,w.mozInnerScreenY+d.top,d.width,next.top-d.top+5];""")
        screen.grab(ROOT / "SuperPins" / "images" / "divider-settings.png", crop=box)


def check_drag(screen, z, base):
    """Move the middle tab above the first row, then back below it."""
    z.ready()
    screen.fit(z)
    focus_x_window(z.m)
    js = z.m.chrome
    js("""
      const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
      const T = window.superPinsDrag = {};
      return (async () => {
        const first = gBrowser.selectedTab;
        const opts = {inBackground:true, triggeringPrincipal:Services.scriptSecurityManager.getSystemPrincipal()};
        T.tabs = Array.from({length:5}, (_, i) => gBrowser.addTab(arguments[0] + i, opts));
        gBrowser.selectedTab = T.tabs[2];
        if (first.isEmpty) gBrowser.removeTab(first);
        for (const t of T.tabs.slice(3)) {
          gZenPinnedTabManager.addToEssentials(t);
          await sleep(150);
        }
        T.order = () => Array.from(gBrowser.tabs).filter(t => T.tabs.includes(t) && !t.pinned);
        await sleep(900);
      })();
    """, base)
    for position, down, cancel in [('bottom', False, True), ('bottom', False, False),
                                   ('bottom', True, False), ('top', False, False)]:
        start, end, before = js("""
          const T = window.superPinsDrag;
          Services.prefs.setStringPref("uc.essentials.position", arguments[0]);
          const down = arguments[1];
          return new Promise(resolve => setTimeout(() => {
            const rows = T.order();
            const [a,b] = rows.slice(0,2).map(t => t.getBoundingClientRect());
            const grid = T.tabs[3].getBoundingClientRect();
            if (!grid.height || (grid.top > b.top) !== (arguments[0] === "bottom"))
              throw Error("Unexpected Essentials position");
            const point = (r,y) => [r.x + 60, y];
            resolve([point(down ? a : b, down ? a.y+a.height/2 : b.y+b.height/2),
                     point(down ? b : a, down ? b.bottom-6 : a.top+6),
                     rows.map(t => T.tabs.indexOf(t))]);
          }, 450));
        """, position, down)

        def move(fraction):
            coords = [str(round((a + (b - a) * fraction) * screen.scale)) for a, b in zip(start, end)]
            xdo("mousemove", *coords, pause=.04)

        move(0)
        xdo("mousedown", "1", pause=.15)
        try:
            for i in range(1, 15):
                move(i / 14)
            if cancel:
                assert js("""
                  const T = window.superPinsDrag;
                  return T.order()[0].classList.contains("zen-drop-target") &&
                    T.tabs[3].screenY > T.order()[2].screenY;
                """), "the target must be active and Essentials must stay below the tabs"
                xdo("key", "Escape")
        finally:
            xdo("mouseup", "1", pause=.7)
        after, visible, marked = js("""
          const T = window.superPinsDrag, rows = T.order();
          return [rows.map(t => T.tabs.indexOf(t)),
            rows.slice().sort((a,b) => a.screenY-b.screenY).map(t => T.tabs.indexOf(t)),
            T.tabs.some(t => t.classList.contains("zen-drop-target"))];
        """)
        expected = before if cancel else [before[1], before[0], before[2]]
        assert after == visible == expected and not marked, (position, expected, after, visible, marked)
        print("PASS", position, "cancel" if cancel else "down" if down else "up", flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--capture", action="store_true")
    parser.add_argument("--folders", action="store_true")
    parser.add_argument("--drag", action="store_true")
    args = parser.parse_args()
    with ThreadingHTTPServer(("127.0.0.1", 0), Page) as srv:
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        try:
            mods = [ROOT / "SuperPins"]
            prefs = {"zen.view.sidebar-expanded": True} if args.drag else dict(PREFS)
            if args.folders:
                mods.append(TOOLS.parents[1] / "better-zen-folders")
                prefs["better-zen-folders.show-root-pin-badge"] = True
                prefs["better-zen-folders.folder-url-pins-consent-version"] = 1
            with Screen(size=(1050, 770), display=DISPLAY, scale=2) as screen:
                with screen.zen("superpins", mods=mods, prefs=prefs) as z:
                    base = f"http://127.0.0.1:{srv.server_port}/"
                    if args.drag:
                        check_drag(screen, z, base)
                    else:
                        run(screen, z, base, args.capture, args.folders)
        finally:
            srv.shutdown()


if __name__ == "__main__":
    main()
