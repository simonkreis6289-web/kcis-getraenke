/* Main-app presentation only. Never include these preferences in a club snapshot. */
(() => {
  'use strict';
  const root = document.documentElement;
  if (root.dataset.kcApplication !== 'main') return;
  const key = 'kcis_main_display_percent_v1';
  function normalize(value) {
    if (value === null || value === '' || !Number.isFinite(Number(value))) return 100;
    const number = Number(value);
    return number < 80 || number > 180 ? 100 : Math.round(number / 5) * 5;
  }
  let percent = 100;
  try { percent = normalize(localStorage.getItem(key)); } catch (_) { /* Private/storage-restricted mode. */ }
  function layout() {
    const factor = percent / 100;
    // CSS zoom performs real layout. Use its available CSS width for breakpoints,
    // including desktop user agents in a tablet's PC mode. No UA/device guessing.
    const width = window.innerWidth / factor;
    root.dataset.appWidth = width < 600 ? 'phone' : width < 1100 ? 'compact' : 'wide';
    root.style.setProperty('--app-viewport-width', width + 'px');
    root.style.setProperty('--app-viewport-height', window.innerHeight / factor + 'px');
    reflowTables();
  }
  function apply(value, save) {
    percent = normalize(value);
    root.style.setProperty('--app-display-scale', String(percent / 100));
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
  function tables() { return document.querySelectorAll('#app .main-panel table'); }
  function reflowTables() {
    const available = window.innerWidth / (percent / 100) - 48;
    for (const table of tables()) {
      const head = table.querySelector('thead tr');
      if (!head || table.querySelector('thead [rowspan], thead [colspan]')) continue;
      const booking = ['drinks-header', 'strafen-header'].includes(head.id);
      table.dataset.appReflow = String(available < (booking ? Math.max(1050, 160 + (head.children.length - 1) * 125) : head.children.length * 90));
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
    // View renderers replace table nodes. Ignore attributes/animation styles,
    // and only label again when a mutation actually contains table content.
    const app = document.getElementById('app');
    if (app) new MutationObserver(records => {
      if (records.some(record => record.target.closest?.('table') || Array.from(record.addedNodes).some(node => node.matches?.('table') || node.querySelector?.('table')))) labelTables();
    }).observe(app, {childList:true, subtree:true});
  }
  apply(percent, false);
  window.addEventListener('resize', layout);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready, {once:true});
  else ready();
})();
