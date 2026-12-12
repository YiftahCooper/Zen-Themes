/* Zen reapplies orient="vertical" when the sidebar changes. In XUL this
 * wins over flex-direction, turning an auto-growing grid into columns. */
declare global {
  interface Window {
    __superPinsOrientation?: { destroy(): void };
  }
}

(() => {
  window.__superPinsOrientation?.destroy();
  const mode = window.matchMedia(
    '(-moz-pref("zen.tabs.vertical")) and (-moz-pref("zen.view.sidebar-expanded")) and (-moz-pref("uc.pins.legacy-layout")) and (-moz-pref("uc.pins.auto-grow"))'
  );
  const selector = ".zen-workspace-pinned-tabs-section";
  const saved = new WeakMap<Element, string>();
  function fix(pane: Element) {
    const orient = pane.getAttribute("orient");
    if (orient === null) return;
    saved.set(pane, orient);
    pane.removeAttribute("orient");
  }
  const observer = new MutationObserver((records) => {
    if (!mode.matches) return;
    for (const { target } of records) fix(target as Element);
  });
  function update() {
    observer.disconnect();
    for (const pane of document.querySelectorAll(selector)) {
      if (mode.matches) {
        fix(pane);
        observer.observe(pane, { attributeFilter: ["orient"] });
      } else restore(pane);
    }
  }
  function restore(pane: Element) {
    const orient = saved.get(pane);
    if (orient !== undefined && !pane.hasAttribute("orient"))
      pane.setAttribute("orient", orient);
    saved.delete(pane);
  }
  // Keep Zen's timing and leave its active-tab and Sticky animations alone.
  // Only substitute a height animation for an actual negative margin shift.
  const folding = new Map<Element, Animation>();
  function finish(pane: Element, animation: Animation) {
    if (folding.get(pane) !== animation) return;
    folding.delete(pane);
    pane.removeAttribute("data-superpins-folding");
    animation.cancel();
  }
  function fold(event: Event) {
    const group = event.target as Element & {
      groupStartElement?: Element;
      groupContainer?: Element;
    };
    if (!group?.matches("zen-folder, zen-workspace-collapsible-pins")) return;
    const pane = group.groupContainer;
    const marker = group.groupStartElement;
    if (!pane || !marker) return;
    const old = folding.get(pane);
    const current = old && pane.getBoundingClientRect().height;
    if (old) finish(pane, old);
    if (
      window.gReduceMotion ||
      !getComputedStyle(marker).getPropertyValue("--superpins-fold")
    )
      return;
    const native = marker.getAnimations().find((a) => {
      const effect = a.effect as KeyframeEffect;
      return effect
        ?.getKeyframes?.()
        .some((f) => parseFloat(String(f.marginTop)) < 0);
    });
    if (!native?.effect) return;
    pane.setAttribute("data-superpins-folding", "");
    const full = pane.getBoundingClientRect().height;
    const separator = pane.querySelector(
      ":scope > .pinned-tabs-container-separator"
    );
    const short =
      separator && getComputedStyle(separator).position !== "absolute"
        ? separator.getBoundingClientRect().height
        : 0;
    const closing = event.type === "TabGroupCollapse";
    const from = current ?? (closing ? full : short);
    const to = closing ? short : full;
    const { duration, easing } = native.effect.getTiming();
    const animation = pane.animate(
      { height: [from + "px", to + "px"] },
      { duration, easing }
    );
    folding.set(pane, animation);
    const done = () => finish(pane, animation);
    animation.finished.then(done, done);
  }
  const owner = {
    destroy: () => {
      if (window.__superPinsOrientation !== owner) return;
      delete window.__superPinsOrientation;
      observer.disconnect();
      mode.removeEventListener("change", update);
      window.removeEventListener("ZenWorkspacesUIUpdate", update);
      window.removeEventListener("AfterWorkspacesSessionRestore", update);
      window.removeEventListener("TabGroupCollapse", fold);
      window.removeEventListener("TabGroupExpand", fold);
      for (const [pane, animation] of folding) finish(pane, animation);
      window.removeEventListener("unload", owner.destroy);
      for (const pane of document.querySelectorAll(selector)) restore(pane);
    },
  };
  window.__superPinsOrientation = owner;
  mode.addEventListener("change", update);
  window.addEventListener("ZenWorkspacesUIUpdate", update);
  window.addEventListener("AfterWorkspacesSessionRestore", update);
  window.addEventListener("TabGroupCollapse", fold);
  window.addEventListener("TabGroupExpand", fold);
  window.addEventListener("unload", owner.destroy, { once: true });
  window.addUnloadListener?.(owner.destroy);
  update();
})();
