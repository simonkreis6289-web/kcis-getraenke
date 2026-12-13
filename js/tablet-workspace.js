/* Presentation only: keep the original controls, handlers and data intact. */
(() => {
  if (document.documentElement.dataset.kcApplication !== 'main') return;
  let pending = false;
  const originalLabels = new WeakMap();
  function decorate() {
    pending = false;
    if (!window.matchMedia('(min-width:1000px)').matches) {
      for (const button of document.querySelectorAll('#main-verwaltung > .kc-admin-tabs > .tablet-tab')) { button.textContent = originalLabels.get(button) || button.textContent.trim(); button.classList.remove('tablet-tab'); }
      for (const button of document.querySelectorAll('.tablet-game-action')) button.classList.remove('tablet-game-action');
      return;
    }
    for (const button of document.querySelectorAll('#main-verwaltung > .kc-admin-tabs > button:not(.tablet-tab)')) {
      const text = button.textContent.trim(), split = text.indexOf(' ');
      originalLabels.set(button,text);
      button.classList.add('tablet-tab');
      if (split < 0 || button.children.length) continue;
      const icon = document.createElement('span'), label = document.createElement('span');
      icon.className = 'tablet-tab-icon'; icon.setAttribute('aria-hidden', 'true'); icon.textContent = text.slice(0, split);
      label.className = 'tablet-tab-label';
      const title = text.slice(split + 1), parts = {'Spiele & Rundengründe':['Spiele & Runden','gründe'],'Getränkepreise':['Getränke','preise'],'Vereinsdokumente':['Vereins','dokumente'],'Getränkestation':['Getränke','station'],'Wurfstation':['Wurf','station'],'Termingründe':['Termin','gründe']}[title] || [title];
      parts.forEach((part,index) => { if(index)label.append(document.createElement('wbr'));label.append(document.createTextNode(part)); });
      button.replaceChildren(icon, document.createTextNode(' '), label);
    }
    for (const button of document.querySelectorAll('#main-spiele :is([data-game-undo],[data-game-pause],[data-game-next],[data-game-dashboard])')) {
      button.classList.add('tablet-game-action');
    }
  }
  function schedule() { if (!pending) { pending = true; requestAnimationFrame(decorate); } }
  function ready() {
    decorate();
    window.addEventListener('resize',schedule);
    new MutationObserver(records => {
      if (records.some(record => record.addedNodes.length && (record.target.closest?.('#main-spiele,#main-verwaltung') || [...record.addedNodes].some(node => node.matches?.('#main-spiele,#main-verwaltung'))))) schedule();
    }).observe(document.body, {subtree:true, childList:true});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready, {once:true}); else ready();
})();
