interface ScrollOwner {
  destroy(): void;
}
interface SharedSectionScrolling {
  version?: number;
  owners: Map<object, MediaQueryList>;
  release(owner: object): void;
}
declare global {
  interface Window {
    __superPinsSlotSizing?: ScrollOwner;
    __zenSectionScrollRepair?: SharedSectionScrolling;
    gZenUIManager?: { _isOwner?(seq?: number): boolean };
    gReduceMotion?: boolean;
  }
}
declare const gBrowser: { selectedTab: Element };
interface TabEventDetail {
  previousTab?: { closing?: boolean };
  onElementPicked?: boolean;
  closeSeq?: number;
}

/* Gecko needs author-origin ::part sizing for the native shadow slot.
 * Section scrolling keeps native input behavior through the shared support below.
 * Zen still owns tab movement and the drop itself.
 */
(() => {
  const key = "__superPinsSlotSizing";
  window[key]?.destroy();
  const query =
    '(-moz-pref("zen.tabs.vertical")) and (-moz-pref("uc.pins.stay-at-top"))';
  const style = document.createElementNS(
    "http://www.w3.org/1999/xhtml",
    "style"
  );
  style.id = "superpins-slot-sizing";
  style.textContent = `@media ${query} {
    #tabbrowser-arrowscrollbox > zen-workspace[active="true"] >
    arrowscrollbox.workspace-arrowscrollbox::part(items-wrapper) { min-height: 0 !important; }
  }
  @media (-moz-pref("zen.tabs.vertical")) and (-moz-pref("uc.remove-sidebar-scrollbar")) {
    #tabbrowser-arrowscrollbox .workspace-arrowscrollbox::part(scrollbox) {
      scrollbar-width: none !important;
    }
  }`;
  document.documentElement.appendChild(style);
  const stopGrid = watchEssentials();
  const stopTargeting = watchDropTarget();
  // Zen searches rows in tab order, with Essentials first. When they are
  // drawn last, use Zen's explicit drop target for the row under the pointer.
  function watchDropTarget() {
    const strip = document.getElementById?.("tabbrowser-tabs");
    if (!strip) return;
    const bottom = window.matchMedia(
      '(-moz-pref("zen.tabs.vertical")) and (-moz-pref("uc.essentials.position", "bottom"))'
    );
    const type = "application/x-moz-tabbrowser-tab";
    const ordinary = "tab.tabbrowser-tab:not([pinned], [zen-empty-tab])";
    let marked: Element | null = null;
    function clear() {
      marked?.classList.remove("zen-drop-target");
      marked = null;
    }
    function aim(event: DragEvent) {
      if (!bottom.matches) return;
      const row = (event.target as Element)?.closest?.(ordinary);
      if (row === marked) return;
      clear();
      if (
        !row ||
        row.closest("[split-view-group], .zen-drop-target") ||
        !event.dataTransfer?.types.includes(type)
      )
        return;
      const transfer = event.dataTransfer as DataTransfer & {
        mozGetDataAt?(type: string, index: number): Element | null;
      };
      let source;
      try {
        source = transfer.mozGetDataAt?.(type, 0);
      } catch {
        return;
      }
      if (
        !source?.matches?.(ordinary) ||
        source.ownerDocument !== row.ownerDocument ||
        source === row ||
        source.closest("[split-view-group]") ||
        (source.hasAttribute("multiselected") &&
          row.hasAttribute("multiselected"))
      )
        return;
      row.classList.add("zen-drop-target");
      marked = row;
    }
    const end = ["drop", "dragend", "dragleave", "blur"];
    strip.addEventListener("dragover", aim, true);
    for (const name of end) window.addEventListener(name, clear, true);
    bottom.addEventListener("change", clear);
    return () => {
      clear();
      strip.removeEventListener("dragover", aim, true);
      for (const name of end) window.removeEventListener(name, clear, true);
      bottom.removeEventListener("change", clear);
    };
  }
  const owner = {
    destroy: () => {
      if (window[key] !== owner) return;
      stopGrid?.();
      stopTargeting?.();
      release();
      style.remove();
      window.removeEventListener("unload", owner.destroy);
      if (window[key] === owner) delete window[key];
    },
  };
  window[key] = owner;
  const release = acquireSectionScrolling(owner, window.matchMedia(query));
  if (typeof window.addUnloadListener === "function")
    window.addUnloadListener(owner.destroy);
  else window.addEventListener("unload", owner.destroy, { once: true });

  // Pinning or moving an already selected tab does not fire TabSelect.
  // Follow the selection when Essentials or the pinned section can scroll.
  function watchEssentials() {
    const tabs = document.getElementById?.("tabbrowser-tabs");
    if (!tabs || typeof ResizeObserver === "undefined") return;
    const vertical = window.matchMedia('(-moz-pref("zen.tabs.vertical"))');
    const events = [
      "TabSelect",
      "TabPinned",
      "TabUnpinned",
      "TabAddedToEssentials",
      "TabRemovedFromEssentials",
    ];
    const size = "--superpins-list-height";
    // When its sticky button is enabled, Even Better New Tab Button
    // already reveals these moves, including moves in the bottom grid.
    const enabled = () =>
      vertical.matches &&
      !tabs.style.getPropertyValue("--btrnewtab-list-height");
    let frame = 0;
    function reveal(event?: Event) {
      const tab = gBrowser.selectedTab as HTMLElement & { closing?: boolean };
      const moved = event && event.type !== "TabSelect";
      if (!enabled() || !tab || tab.hasAttribute("zen-glance-tab")) return;
      if (moved ? event.target !== tab : !tab.hasAttribute("zen-essential"))
        return;
      cancelAnimationFrame(frame);
      let started: number | undefined;
      frame = requestAnimationFrame(function afterMove(now) {
        if (
          !enabled() ||
          tab !== gBrowser.selectedTab ||
          !tab.isConnected ||
          tab.closing
        )
          return;
        // Scrolling to Zen's temporary translateY would reveal the old row.
        if (moved && tab.style.transform.startsWith("translateY(")) {
          started ??= now;
          if (now - started < 300) {
            frame = requestAnimationFrame(afterMove);
            return;
          }
        }
        if (tab.hasAttribute("zen-essential")) {
          const grid = tab.closest(
            '.zen-essentials-container:not([hidden="true"])'
          );
          if (!grid || grid.scrollHeight <= grid.clientHeight) return;
        } else if (!moved || !tab.getBoundingClientRect().height) return;
        tab.scrollIntoView({
          block: "nearest",
          inline: "nearest",
          behavior:
            started !== undefined && !window.gReduceMotion
              ? "smooth"
              : "instant",
        });
      });
    }
    const observer = new ResizeObserver(([entry]) => {
      if (!entry || !vertical.matches) return;
      tabs.style.setProperty(size, entry.contentRect.height + "px");
      reveal();
    });
    observer.observe(tabs);
    for (const type of events) window.addEventListener(type, reveal);
    return () => {
      observer.disconnect();
      tabs.style.removeProperty(size);
      cancelAnimationFrame(frame);
      for (const type of events) window.removeEventListener(type, reveal);
    };
  }

  // Both mods share one set of listeners; unloading either keeps the other alive.
  // The native selection reveal is gated on the outer scroller overflowing, which
  // is false once these mods use section scrollers. No keyboard/drop handlers are
  // replaced, and all actual selection, grouping and dropping remains native.
  // Version 4 waits for a folded selection and animates returns to pins. Each mod ships a
  // copy, so a newer copy takes over an older one whichever mod loads first.
  function acquireSectionScrolling(owner: object, media: MediaQueryList) {
    const key = "__zenSectionScrollRepair",
      version = 4;
    let shared = window[key];
    if (shared && !((shared.version ?? 0) >= version)) {
      const previous = shared,
        moved = [...previous.owners];
      for (const [old] of moved) previous.release(old);
      const next = create();
      for (const [old, query] of moved) next.owners.set(old, query);
      // The older mod still holds the old object; route its unload here.
      previous.release = (old: object) => next.release(old);
      shared = next;
    } else if (!shared) shared = create();
    const current = shared;
    current.owners.set(owner, media);
    return () => current.release(owner);

    function create(): SharedSectionScrolling {
      const PINNED =
        'zen-workspace[active="true"] .zen-workspace-pinned-tabs-section';
      const NORMAL =
        '#tabbrowser-arrowscrollbox > zen-workspace[active="true"] .zen-workspace-normal-tabs-section';
      // Edge strip in px; speed in px per ms, rising with depth into the strip.
      const EDGE = 48,
        SLOW = 0.25,
        FAST = 1.6;
      const rate = (depth: number) =>
        SLOW + (FAST - SLOW) * Math.min(1, depth) ** 2;
      const owners = new Map<object, MediaQueryList>();
      let revealFrame = 0,
        dragFrame = 0,
        dragSpeed = 0,
        lastTime = 0;
      let dragPane: Element | null = null;
      const active = () => [...owners.values()].some((query) => query.matches);
      const reveal = (event: Event) => {
        if (!active()) return;
        // Opening an address can reuse a blank tab without a TabSelect event.
        const confirmed = event.type === "ZenURLBarClosed";
        const detail = (event as CustomEvent<TabEventDetail>).detail;
        if (
          confirmed &&
          (!detail?.onElementPicked ||
            window.gZenUIManager?._isOwner?.(detail.closeSeq) === false)
        )
          return;
        const target =
          event.type === "focusin"
            ? (event.target as Element | null)?.closest?.(
                "tab, .tab-group-label-container"
              )
            : gBrowser.selectedTab;
        if (
          !target?.closest(
            'zen-workspace[active="true"] .zen-workspace-tabs-section'
          )
        )
          return;
        cancelAnimationFrame(revealFrame);
        const frame = requestAnimationFrame(() => {
          // Ctrl+Tab can select a collapsed row while it is still zero pixels tall.
          const selecting = event.type === "TabSelect";
          const tab = target as Element & {
            group?: Element;
            pinned?: boolean;
          };
          const opening =
            (selecting || event.type === "focusin") &&
            tab.group &&
            tab
              .getAnimations?.()
              .find((animation) =>
                (animation.effect as KeyframeEffect | null)
                  ?.getKeyframes?.()
                  .some((key) => key.height !== undefined)
              );
          const show = () => {
            if (revealFrame !== frame) return; // A newer focus or selection took priority.
            revealFrame = 0;
            if ((selecting || confirmed) && target !== gBrowser.selectedTab)
              return;
            if (
              active() &&
              target.isConnected &&
              target.getBoundingClientRect().height
            ) {
              // Zen selects the successor before marking the old tab closing.
              const returning =
                selecting &&
                detail?.previousTab?.closing &&
                (tab.pinned || tab.group?.localName === "zen-folder");
              const animate = (opening || returning) && !window.gReduceMotion;
              target.scrollIntoView({
                block: "nearest",
                inline: "nearest",
                behavior: animate ? "smooth" : "instant",
              });
            }
          };
          if (opening) void opening.finished.then(show, () => {});
          else show();
        });
        revealFrame = frame;
      };
      const stopDrag = () => {
        cancelAnimationFrame(dragFrame);
        dragFrame = 0;
        dragPane = null;
        dragSpeed = 0;
        lastTime = 0;
      };
      const atLimit = (pane: Element, speed: number) =>
        speed < 0
          ? pane.scrollTop <= 0
          : pane.scrollTop + pane.clientHeight >= pane.scrollHeight - 1;
      const tick = (now: number) => {
        dragFrame = 0;
        if (
          !active() ||
          !dragPane?.isConnected ||
          atLimit(dragPane, dragSpeed)
        ) {
          stopDrag();
          return;
        }
        const elapsed = lastTime ? Math.min(now - lastTime, 50) : 16;
        lastTime = now;
        dragPane.scrollTop += dragSpeed * elapsed;
        dragFrame = requestAnimationFrame(tick);
      };
      const overflows = (pane: Element) =>
        pane.scrollHeight > pane.clientHeight;
      // Returns [pane, speed] for a drag at an overflowing section's top or
      // bottom strip, or just above the ordinary list (the New Tab row or the
      // separator, where the pointer lands when moving tabs up), else null.
      const edgeScroll = (event: DragEvent): [Element, number] | null => {
        const x = event.clientX,
          y = event.clientY,
          target = event.target as Element | null;
        const pane = target?.closest?.(PINNED) || target?.closest?.(NORMAL);
        if (pane) {
          if (!overflows(pane)) return null;
          const r = pane.getBoundingClientRect(),
            edge = Math.min(EDGE, r.height / 3);
          if (x < r.left || x > r.right || y < r.top || y > r.bottom)
            return null;
          if (y < r.top + edge) return [pane, -rate((r.top + edge - y) / edge)];
          if (y > r.bottom - edge)
            return [pane, rate((y - r.bottom + edge) / edge)];
          return null;
        }
        const normal = document.querySelector?.(NORMAL);
        if (!normal || !overflows(normal) || normal.scrollTop <= 0) return null;
        const r = normal.getBoundingClientRect();
        return x >= r.left && x <= r.right && y < r.top && y >= r.top - EDGE
          ? [normal, -FAST]
          : null;
      };
      const dragOver = (input: Event) => {
        const event = input as DragEvent;
        const scroll =
          active() && event.dataTransfer?.types.length
            ? edgeScroll(event)
            : null;
        if (!scroll) {
          stopDrag();
          return;
        }
        [dragPane, dragSpeed] = scroll;
        if (!dragFrame) dragFrame = requestAnimationFrame(tick);
      };
      // dragover recomputes the zone; only leaving the window needs a stop here.
      const dragLeave = (input: Event) => {
        if (dragPane && !(input as DragEvent).relatedTarget) stopDrag();
      };
      const events: [string, EventListener][] = [
        ["TabSelect", reveal],
        ["focusin", reveal],
        ["resize", reveal],
        ["ZenURLBarClosed", reveal],
        ["dragover", dragOver],
        ["dragleave", dragLeave],
        ["drop", stopDrag],
        ["dragend", stopDrag],
        ["blur", stopDrag],
      ];
      for (const [name, fn] of events) window.addEventListener(name, fn, true);
      const created: SharedSectionScrolling = {
        version,
        owners,
        release(owner: object) {
          owners.delete(owner);
          if (owners.size) return;
          cancelAnimationFrame(revealFrame);
          stopDrag();
          for (const [name, fn] of events)
            window.removeEventListener(name, fn, true);
          if (window[key] === created) delete window[key];
        },
      };
      window[key] = created;
      return created;
    }
  }
})();
