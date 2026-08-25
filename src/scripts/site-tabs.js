const tabs = document.querySelector(".site-tabs");

if (tabs instanceof HTMLElement) {
  let lastY = Math.max(window.scrollY, 0);
  let hiddenOffset = 0;
  let maxOffset = 1;
  let ticking = false;

  const applyState = () => {
    const progress = Math.min(hiddenOffset / maxOffset, 1);
    tabs.style.setProperty("--site-tabs-offset", `${hiddenOffset}px`);
    tabs.style.setProperty("--site-tabs-progress", progress.toFixed(3));
    tabs.classList.toggle("is-hidden", progress > 0.98);
  };

  const measure = () => {
    const top = Number.parseFloat(getComputedStyle(tabs).top) || 0;
    maxOffset = Math.max(Math.ceil(top + tabs.offsetHeight + 14), 1);
    hiddenOffset = Math.min(hiddenOffset, maxOffset);
    applyState();
  };

  const update = () => {
    ticking = false;
    const currentY = Math.max(window.scrollY, 0);
    const delta = currentY - lastY;
    lastY = currentY;

    if (currentY <= 8) {
      hiddenOffset = 0;
    } else if (Math.abs(delta) > 0.5) {
      const response = delta > 0 ? 0.65 : 0.9;
      hiddenOffset = Math.min(
        Math.max(hiddenOffset + delta * response, 0),
        maxOffset,
      );
    }

    applyState();
  };

  const scheduleUpdate = () => {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(update);
  };

  measure();
  window.addEventListener("scroll", scheduleUpdate, { passive: true });
  window.addEventListener("resize", measure);
  window.visualViewport?.addEventListener("resize", measure);
  tabs.addEventListener("focusin", () => {
    hiddenOffset = 0;
    applyState();
  });
}
