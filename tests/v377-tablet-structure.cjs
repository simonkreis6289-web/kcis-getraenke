const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const executable=process.env.CHROMIUM_PATH;

test('tablet at 100% keeps one status row, one menu-band row, large complete menus and one penalty row per person',{
  skip:!executable&&'Working Chromium required',timeout:120000
},async()=>{
  const {isolated}=require('./helpers/app-display-fixture.cjs');
  const html=isolated(await require('./helpers/tablet-display-fixture.cjs').populated(16));
  const browser=await require('playwright').chromium.launch({executablePath:executable,args:['--no-sandbox','--disable-dev-shm-usage']});
  try{
    const page=await browser.newPage({viewport:{width:1722,height:950},deviceScaleFactor:1200/1033,isMobile:true,hasTouch:true});
    await page.route('**/*',route=>route.abort());
    await page.setContent(html,{waitUntil:'domcontentloaded'});
    await page.evaluate(()=>{
      const slider=document.getElementById('app-display-size');slider.value='100';slider.dispatchEvent(new Event('input'));
      document.getElementById('stat-bahnzeit').textContent='24:55:44';
      document.getElementById('stat-bahnpreis').textContent='175,00 €';
      document.getElementById('stat-strafen').textContent='200,70 €';
      document.getElementById('stat-gosseking').textContent='Marcel';
      document.querySelectorAll('.kc-counter-app .kc-counter strong').forEach((el,index)=>{el.textContent=['6','9','3','202','1.255'][index];});
      displaySample('settings');
    });
    const status=await page.locator('.status-bar').evaluate(bar=>{
      const boxes=[...bar.children].map(el=>el.getBoundingClientRect());
      return {centers:boxes.map(r=>r.top+r.height/2),overflow:bar.scrollWidth-bar.clientWidth,height:bar.getBoundingClientRect().height};
    });
    assert(Math.max(...status.centers)-Math.min(...status.centers)<2,JSON.stringify(status));
    assert(status.overflow<=1,'status bar must fit without horizontal scrolling: '+JSON.stringify(status));
    assert(status.height>=73.5,'status bar gains a little height while retaining one row');
    assert(await page.locator('#stat-strafen').evaluate(el=>parseFloat(getComputedStyle(el).fontSize)>=23),'status values use the larger type');
    const labelsFit=await page.locator('.kc-counter-app .kc-counter :is(span,strong)').evaluateAll(nodes=>nodes.every(el=>el.scrollWidth<=el.clientWidth+1));
    assert(labelsFit,'evening-counter labels and the actual sample counts must fit their cells');
    const tabs=await page.locator('#main-verwaltung > .kc-admin-tabs').evaluate(nav=>({tops:[...nav.children].map(el=>el.getBoundingClientRect().top),overflow:nav.scrollWidth-nav.clientWidth}));
    assert(Math.max(...tabs.tops)-Math.min(...tabs.tops)<2,JSON.stringify(tabs));
    assert(tabs.overflow<=1,'menu band must fit without horizontal scrolling: '+JSON.stringify(tabs));
    for(const expanded of [null,'organisation','getraenke','spiele','strafen','auswertung']){
      await page.evaluate(expanded=>{
        const nav=document.querySelector('.side-nav');nav.classList.add('menu-open');
        for(const item of nav.querySelectorAll('.side-menu-item')){
          item.classList.remove('expanded');item.querySelector('.side-submenu')?.classList.add('hidden');
        }
        if(expanded){const item=nav.querySelector('[data-main="'+expanded+'"]');item.classList.add('expanded');item.querySelector('.side-submenu').classList.remove('hidden');}
      },expanded);
      const menu=await page.locator('.side-nav').evaluate(nav=>{
        const r=nav.getBoundingClientRect();return {top:r.top,bottom:r.bottom,viewport:innerHeight,overflowY:nav.scrollHeight-nav.clientHeight,overflowX:nav.scrollWidth-nav.clientWidth,
          buttons:[...nav.querySelectorAll('.side-menu-head')].map(button=>{const b=button.getBoundingClientRect();return {width:b.width,height:b.height};})};
      });
      assert(menu.top>=0&&menu.bottom<=menu.viewport+1,JSON.stringify(menu));
      const toggleBottom=await page.locator('.header-menu-button').evaluate(el=>el.getBoundingClientRect().bottom);
      assert(toggleBottom<=menu.top,'the main menu toggle remains reachable while the menu is open');
      assert(menu.overflowX<=1&&menu.overflowY<=1,'menu must not have its own scrollbars: '+JSON.stringify(menu));
      assert(menu.buttons.every(b=>b.height>=89.5&&b.width>=235),'main menu buttons keep their larger size: '+JSON.stringify(menu));
      if(expanded){
        const submenu=await page.locator('.side-menu-item.expanded .side-submenu button').evaluateAll(nodes=>nodes.map(el=>({height:el.getBoundingClientRect().height,font:parseFloat(getComputedStyle(el).fontSize)})));
        assert(submenu.every(b=>b.height>=51.5&&b.font>=22),'submenu buttons are larger as well: '+JSON.stringify(submenu));
      }
    }
    await page.evaluate(()=>{document.querySelector('.side-nav').classList.remove('menu-open');displaySample('penalties');});
    const matrix=await page.locator('#strafen-header').evaluate(head=>{
      const table=head.closest('table'),wrap=table.closest('.drinks-table-wrap');
      return {display:getComputedStyle(table).display,headDisplay:getComputedStyle(table.tHead).display,reflow:table.dataset.appReflow,overflow:wrap.scrollWidth-wrap.clientWidth,
        rows:[...table.tBodies[0].rows].map(row=>{const r=row.getBoundingClientRect();return {display:getComputedStyle(row).display,cellTops:[...row.cells].map(cell=>cell.getBoundingClientRect().top-r.top)};})};
    });
    const headingsFit=await page.locator('#strafen-header th').evaluateAll(nodes=>nodes.every(el=>el.scrollWidth<=el.clientWidth+1));
    assert(headingsFit,'all table headings must remain fully readable');
    assert.equal(matrix.display,'table');assert.equal(matrix.headDisplay,'table-header-group');assert.equal(matrix.reflow,'false');
    assert.equal(matrix.rows.length,15,'one original table row for each of the 15 penalty participants');
    assert(matrix.rows.every(row=>row.display==='table-row'&&row.cellTops.every(top=>Math.abs(top)<1)),JSON.stringify(matrix));
    assert(matrix.overflow<=1,'complete catalog fits on the tablet at 100%: '+JSON.stringify(matrix));
    const spacing=await page.evaluate(()=>{
      const rows=[...document.querySelectorAll('#strafen-body tr')];
      const after=rows.map(row=>row.getBoundingClientRect().height);
      const columns=[...rows[0].cells].map(cell=>cell.getBoundingClientRect().width);
      const old=document.createElement('style');old.textContent='#tab-strafen-uebersicht tbody td {padding-top:8px!important;padding-bottom:8px!important}';document.head.append(old);
      const before=rows.map(row=>row.getBoundingClientRect().height);
      const previousColumns=[...rows[0].cells].map(cell=>cell.getBoundingClientRect().width);old.remove();
      return {delta:after.map((height,i)=>height-before[i]),columns,previousColumns};
    });
    assert(spacing.delta.every(delta=>Math.abs(delta-12)<.25),'each penalty row grows by 12px versus the original 8px spacing: '+JSON.stringify(spacing.delta));
    assert.deepEqual(spacing.columns,spacing.previousColumns,'the accepted penalty columns retain their widths');
    await page.evaluate(()=>displaySample('drinks'));
    const drinkSpacing=await page.locator('#drinks-body').evaluate(body=>{
      const rows=[...body.rows].filter(row=>row.querySelector('.counter'));
      const after=rows.map(row=>row.getBoundingClientRect().height);
      const columns=[...rows[0].cells].map(cell=>cell.getBoundingClientRect().width);
      const old=document.createElement('style');old.textContent='#drinks-body td {padding-top:8px!important;padding-bottom:8px!important}';document.head.append(old);
      const before=rows.map(row=>row.getBoundingClientRect().height);
      const previousColumns=[...rows[0].cells].map(cell=>cell.getBoundingClientRect().width);old.remove();
      return {delta:after.map((height,i)=>height-before[i]),columns,previousColumns,display:getComputedStyle(body.closest('table')).display};
    });
    assert(drinkSpacing.delta.length>0&&drinkSpacing.delta.every(delta=>Math.abs(delta-12)<.25),'drink rows gain 12px: '+JSON.stringify(drinkSpacing));
    assert.deepEqual(drinkSpacing.columns,drinkSpacing.previousColumns,'drink column widths remain unchanged');
    assert.equal(drinkSpacing.display,'table');
    await page.evaluate(()=>displaySample('penalties'));
    // These are view-only operations: the original data and booking handlers remain.
    assert(await page.locator('#strafen-body .counter-btn.minus').first().getAttribute('onclick'));
    if(process.env.TABLET_SCREENSHOT_DIR){
      fs.mkdirSync(process.env.TABLET_SCREENSHOT_DIR,{recursive:true});
      await page.screenshot({path:process.env.TABLET_SCREENSHOT_DIR+'/penalties.png'});
      await page.evaluate(()=>displaySample('settings'));
      await page.screenshot({path:process.env.TABLET_SCREENSHOT_DIR+'/settings.png'});
      await page.evaluate(()=>document.querySelector('.side-nav').classList.add('menu-open'));
      await page.screenshot({path:process.env.TABLET_SCREENSHOT_DIR+'/menu.png'});
    }
  }finally{await browser.close();}
});
