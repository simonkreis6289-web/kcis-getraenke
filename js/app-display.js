/* Main-app presentation only. Never include these preferences in a club snapshot. */
(() => {
  'use strict';
  const root = document.documentElement;
  if (root.dataset.kcApplication !== 'main') return;
  const key = 'kcis_main_display_percent_v1';
  // Preserve the established layout at 100%; the local slider is optional.
  const baseline = 1;
  function normalize(value) {
    if (value === null || value === '' || !Number.isFinite(Number(value))) return 100;
    const number = Number(value);
    return number < 80 || number > 180 ? 100 : Math.round(number / 5) * 5;
  }
  let percent = 100;
  try { percent = normalize(localStorage.getItem(key)); } catch (_) { /* Private/storage-restricted mode. */ }
  function scale() { return percent * baseline / 100; }
  function layout() {
    const factor = scale();
    // CSS zoom performs real layout. Use its available CSS width for breakpoints,
    // including desktop user agents in a tablet's PC mode. No UA/device guessing.
    const width = window.innerWidth / factor;
    root.dataset.appWidth = width < 600 ? 'phone' : width < 1100 ? 'compact' : 'wide';
    root.dataset.appToolbar = width >= 1500 ? 'single' : 'wrap';
    root.style.setProperty('--app-viewport-width', width + 'px');
    root.style.setProperty('--app-viewport-height', window.innerHeight / factor + 'px');
    reflowTables();
  }
  function apply(value, save) {
    percent = normalize(value);
    root.style.setProperty('--app-display-scale', String(scale()));
    layout();
    const slider = document.getElementById('app-display-size');
    const output = document.getElementById('app-display-percent');
    if (slider) slider.value = String(percent);
    if (output) output.value = output.textContent = percent + ' %';
    if (save) {
      let saved = true;
      try { localStorage.setItem(key, String(percent)); } catch (_) { saved = false; }
      const status = document.getElementById('app-display-status');
      if (status) status.textContent = saved ? '' : 'Die Anzeigegröße gilt jetzt. Auf diesem Gerät konnte sie nicht dauerhaft gespeichert werden.';
      // Existing fixed table headers also need their measurements refreshed.
      window.dispatchEvent(new Event('resize'));
    }
  }
  function tables() { return document.querySelectorAll('#app .main-panel table, .modal-overlay table, [role=dialog] table'); }
  function reflowTables() {
    const available = window.innerWidth / scale() - 48;
    const rem = Number.parseFloat(window.getComputedStyle?.(root).fontSize) || 20;
    const touch = Math.max(44, 44 / scale());
    for (const table of tables()) {
      const head = table.querySelector('thead tr');
      if (!head || table.querySelector('thead [rowspan], thead [colspan]')) continue;
      const booking = ['drinks-header', 'strafen-header'].includes(head.id);
      // A button's grid track must fit the actual touch target, including the
      // compact penalty columns (one minus button) and manual +/- counters.
      const minimum = booking ? Array.from(head.children, (cell, index) => {
        if (!index) return 160;
        if (cell.classList.contains('quick-penalty-column')) return touch + 26;
        if (cell.classList.contains('manual-penalty-column') || head.id === 'drinks-header' && cell.classList.contains('drink-col')) return touch * 2 + 28;
        return 100;
      }).reduce((sum, width) => sum + width, 0) : table.closest('#lotterie-board') ? 11 * rem + (head.children.length - 1) * 4.4 * rem : head.children.length * 100;
      if (booking) {
        // Booking matrices always keep one table row per person. Narrow devices
        // scroll the original matrix instead of turning cells into cards.
        table.dataset.appReflow = 'false';
        table.style.setProperty('--app-booking-min-width', minimum + 'px');
        continue;
      }
      const wrap = table.closest('.drinks-table-wrap,.game-table-scroll,.modal');
      const room = wrap?.clientWidth || available;
      const width = Math.min(available, room);
      table.dataset.appReflow = String(width < minimum);

    }
  }
  function labelTables() {
    for (const table of tables()) {
      const head = table.querySelector('thead tr');
      if (!head || table.querySelector('thead [rowspan], thead [colspan]')) continue;
      const labels = Array.from(head.children, cell => cell.textContent.trim().replace(/\s+/g, ' '));
      for (const row of table.querySelectorAll('tbody tr')) {
        Array.from(row.children).forEach((cell, index) => {
          const label = labels[index] || '';
          if (cell.dataset.appColumn !== label) cell.dataset.appColumn = label;
        });
      }
    }
    reflowTables();
  }
  function ready() {
    apply(percent, false);
    document.getElementById('app-display-size')?.addEventListener('input', event => apply(event.target.value, true));
    document.getElementById('app-display-reset')?.addEventListener('click', () => apply(100, true));
    labelTables();
    // View renderers replace table nodes. Ignore animation styles,
    // and only label again when a mutation actually contains table content.
    const app = document.body;
    if (app) new MutationObserver(records => {
      if (records.some(record => record.type === 'attributes'
        ? record.target.matches('.modal-overlay,[role=dialog],.main-panel,.main-panel > [id^=tab-]')
        : record.target.closest?.('table') || Array.from(record.addedNodes).some(node => node.matches?.('table') || node.querySelector?.('table')))) labelTables();
    }).observe(app, {childList:true, subtree:true, attributes:true, attributeFilter:['class','hidden']});
  }
  apply(percent, false);
  window.addEventListener('resize', layout);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready, {once:true});
  else ready();
})();
