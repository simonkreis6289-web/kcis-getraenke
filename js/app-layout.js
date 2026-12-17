/* Main-app responsive layout only; there is no app-level scaling. */
(() => {
  'use strict';
  const root = document.documentElement;
  if (root.dataset.kcApplication !== 'main') return;
  // Discard the removed app preference; it must never change this layout.
  try { localStorage.removeItem('kcis_main_display_percent_v1'); } catch (_) {}
  root.style.removeProperty('--app-display-scale');
  function layout() {
    const width = window.innerWidth;
    root.dataset.appWidth = width < 600 ? 'phone' : width < 1100 ? 'compact' : 'wide';
    root.dataset.appToolbar = width >= 1500 ? 'single' : 'wrap';
    reflowTables();
  }
  function tables() { return document.querySelectorAll('#app .main-panel table, .modal-overlay table, [role=dialog] table'); }
  function reflowTables() {
    const available = window.innerWidth - 48;
    const rem = Number.parseFloat(window.getComputedStyle?.(root).fontSize) || 20;
    const touch = Number.parseFloat(window.getComputedStyle?.(root)?.getPropertyValue('--app-booking-touch')) || 50;
    for (const table of tables()) {
      const head = table.querySelector('thead tr');
      if (!head || table.querySelector('thead [rowspan], thead [colspan]')) continue;
      const booking = ['drinks-header', 'strafen-header'].includes(head.id);
      // A button's grid track must fit the actual touch target, including the
      // compact penalty columns (one minus button) and manual +/- counters.
      const minimum = booking ? Array.from(head.children, (cell, index) => {
        if (!index) return 160;
        if (cell.classList.contains('quick-penalty-column')) return touch + 32;
        if (cell.classList.contains('manual-penalty-column')) return touch * 2 + 36;
        if (head.id === 'drinks-header' && cell.classList.contains('drink-col')) return touch * 2 + 40;
        return 100;
      }).reduce((sum, width) => sum + width, 0) : table.closest('#lotterie-board') ? 11 * rem + (head.children.length - 1) * 4.4 * rem : head.children.length * 100;
      if (booking) {
        // Booking matrices always keep one table row per person. Narrow devices
        // scroll the original matrix instead of turning cells into cards.
        table.dataset.appReflow = 'false';
        table.style.setProperty('--app-booking-min-width', minimum + 'px');
        continue;
      }
      // Las Vegas keeps one row per team and readable round values; its own
      // scroll wrapper handles a long round catalog without shrinking text.
      // The four arithmetic operators are narrow separators, not full-width
      // data columns. Preserve the equation in one player row; its wrapper
      // handles truly narrow phones, just as the booking matrices do.
      if (table.classList.contains('plusminus-table') && table.closest('#tab-plusminus')) {
        table.dataset.appReflow = 'false';
        continue;
      }
      if (table.classList.contains('vegas-table')) {
        table.dataset.appReflow = 'false';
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
    layout();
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
  layout();
  window.addEventListener('resize', layout);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready, {once:true});
  else ready();
})();
