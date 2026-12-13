const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const executable=process.env.CHROMIUM_PATH;

test('tablet without app scaling keeps one status row, one menu-band row, large complete menus and one penalty row per person',{
  skip:!executable&&'Working Chromium required',timeout:120000
},async()=>{
  const {isolated}=require('./helpers/app-display-fixture.cjs');
  const html=isolated(await require('./helpers/tablet-display-fixture.cjs').populated(16,async a=>{a.c.openPenaltyQuick('schnapszahl');assert.equal(a.document.querySelectorAll('#quick-penalty-person-grid button').length,15);a.document.getElementById('quick-penalty-modal').classList.add('hidden');}));
  const browser=await require('playwright').chromium.launch({executablePath:executable,args:['--no-sandbox','--disable-dev-shm-usage']});
  try{
    const page=await browser.newPage({viewport:{width:1722,height:950},deviceScaleFactor:1200/1033,isMobile:true,hasTouch:true});
    await page.route('**/*',route=>route.abort());
    await page.setContent(html,{waitUntil:'domcontentloaded'});
    await page.evaluate(()=>{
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
    assert(status.height>=85.5,'status bar is a little taller while retaining one row');
    assert(await page.locator('#stat-strafen').evaluate(el=>parseFloat(getComputedStyle(el).fontSize)>=25),'status values use the larger type');
    const statusTextFit=await page.locator('.status-bar .stat :is(.stat-val,.stat-label)').evaluateAll(nodes=>nodes.every(el=>el.scrollWidth<=el.clientWidth+1));
    assert(statusTextFit,'larger status values and labels fit their columns');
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
        const r=nav.getBoundingClientRect();return {top:r.top,bottom:r.bottom,viewport:innerHeight,overflowY:nav.scrollHeight-nav.clientHeight,overflowX:getComputedStyle(nav).overflowX,gap:parseFloat(getComputedStyle(nav).gap),tileGaps:[...nav.children].slice(1).map((el,i)=>el.getBoundingClientRect().top-nav.children[i].getBoundingClientRect().bottom),
          buttons:[...nav.querySelectorAll('.side-menu-head')].map(button=>{const b=button.getBoundingClientRect();return {width:b.width,height:b.height};})};
      });
      assert(menu.top>=0&&menu.bottom<=menu.viewport+1,JSON.stringify(menu));
      const toggleBottom=await page.locator('.header-menu-button').evaluate(el=>el.getBoundingClientRect().bottom);
      assert(toggleBottom<=menu.top,'the main menu toggle remains reachable while the menu is open');
      assert(menu.overflowX==='visible'&&menu.overflowY<=1,'tablet menu must not clip its side panel: '+JSON.stringify(menu));
      assert(menu.gap>=12&&menu.tileGaps.every(gap=>gap>=11.5),'main categories have clear space between them: '+JSON.stringify(menu));
      assert(menu.buttons.every(b=>b.height>=111.5&&b.width>=315),'main menu buttons keep their larger size: '+JSON.stringify(menu));
      const fonts=await page.locator('.side-menu-head strong').evaluateAll(nodes=>nodes.map(el=>parseFloat(getComputedStyle(el).fontSize)));
      assert(fonts.every(size=>size===30),'category text keeps the existing 30px size');
      if(process.env.TABLET_SCREENSHOT_DIR){fs.mkdirSync(process.env.TABLET_SCREENSHOT_DIR,{recursive:true});await page.screenshot({path:process.env.TABLET_SCREENSHOT_DIR+'/menu-'+(expanded||'closed')+'.png'});}
      if(expanded){
        const panel=await page.locator('.side-menu-item.expanded .side-submenu').evaluate(el=>{const r=el.getBoundingClientRect(),tile=el.parentElement.getBoundingClientRect(),css=getComputedStyle(el);return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,viewport:innerHeight,width:innerWidth,tileRight:tile.right,padding:[css.paddingTop,css.paddingRight,css.paddingBottom,css.paddingLeft].map(parseFloat),gap:parseFloat(css.gap)};});
        assert(panel.left-panel.tileRight>=12&&panel.right<=panel.width&&panel.top>=0&&panel.bottom<=panel.viewport,'submenu fits beside its category: '+JSON.stringify(panel));
        assert(panel.padding.every(p=>p>=16)&&panel.gap>=10,'submenu buttons have outer and inner spacing: '+JSON.stringify(panel));
        const submenu=await page.locator('.side-menu-item.expanded .side-submenu button').evaluateAll(nodes=>nodes.map(el=>({height:el.getBoundingClientRect().height,font:parseFloat(getComputedStyle(el).fontSize)})));
        assert(submenu.every(b=>b.height>=63.5&&b.font===26),'submenu buttons are larger as well: '+JSON.stringify(submenu));
      }
    }
    for(const [width,height]of [[1033,1722],[1280,800],[1366,768],[360,800]]){
      await page.setViewportSize({width,height});
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(resolve)));
      for(const expanded of ['organisation','getraenke','spiele','strafen','auswertung']){
        const layout=await page.locator('.side-nav').evaluate((nav,key)=>{
          nav.scrollTop=0;for(const item of nav.children){const selected=item.dataset.main===key;item.classList.toggle('expanded',selected);item.querySelector('.side-submenu')?.classList.toggle('hidden',!selected);}
          const panel=nav.querySelector('.expanded .side-submenu'),r=panel.getBoundingClientRect(),css=getComputedStyle(panel);
          return {position:css.position,left:r.left,right:r.right,top:r.top,bottom:r.bottom,scroll:getComputedStyle(nav).overflowY,tiles:[...nav.querySelectorAll('.side-menu-head')].map(e=>{const b=e.getBoundingClientRect();return {left:b.left,right:b.right,bottom:b.bottom};})};
        },expanded);
        assert(layout.left>=0&&layout.right<=width+1,JSON.stringify({width,height,expanded,layout}));
        if(width>760){assert(layout.top>=0&&layout.bottom<=height+1&&layout.tiles.every(t=>t.bottom<=height+1),'all tablet tiles and submenu remain visible: '+JSON.stringify({width,height,expanded,layout}));assert.equal(layout.position,'absolute');}
        else{assert.equal(layout.position,'static');await page.locator('.side-menu-head').last().scrollIntoViewIfNeeded();const last=await page.locator('.side-menu-head').last().boundingBox();assert(last.y+last.height<=height,'phone menu remains scrollable to its final category');}
      }
    }
    await page.setViewportSize({width:1722,height:950});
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
    assert(matrix.overflow<=1,'complete catalog fits on the tablet without app scaling: '+JSON.stringify(matrix));
    const spacing=await page.evaluate(()=>{
      const rows=[...document.querySelectorAll('#strafen-body tr')];
      const after=rows.map(row=>row.getBoundingClientRect().height);
      const columns=[...rows[0].cells].map(cell=>cell.getBoundingClientRect().width);
      const old=document.createElement('style');old.textContent='#tab-strafen-uebersicht tbody td {padding-top:8px!important;padding-bottom:8px!important}';document.head.append(old);
      const before=rows.map(row=>row.getBoundingClientRect().height);
      const previousColumns=[...rows[0].cells].map(cell=>cell.getBoundingClientRect().width);old.remove();
      return {delta:after.map((height,i)=>height-before[i]),columns,previousColumns};
    });
    assert(spacing.delta.every(delta=>Math.abs(delta-20)<.25),'each penalty row grows by 20px versus the original 8px spacing: '+JSON.stringify(spacing.delta));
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
    assert(drinkSpacing.delta.length>0&&drinkSpacing.delta.every(delta=>Math.abs(delta-20)<.25),'drink rows gain 20px: '+JSON.stringify(drinkSpacing));
    assert.deepEqual(drinkSpacing.columns,drinkSpacing.previousColumns,'drink column widths remain unchanged');
    assert.equal(drinkSpacing.display,'table');
    await page.evaluate(()=>displaySample('penalties'));
    // These are view-only operations: the original data and booking handlers remain.
    assert(await page.locator('#strafen-body .counter-btn.minus').first().getAttribute('onclick'));
    const peopleMarkup=await page.locator('#quick-penalty-person-grid').innerHTML();
    for(const [width,height]of [[1722,950],[1033,1722],[360,800]]){
      await page.setViewportSize({width,height});
      for(const count of [8,15]){
        await page.evaluate(({markup,count})=>{displaySample('settings');const grid=document.getElementById('quick-penalty-person-grid');grid.innerHTML=markup;[...grid.children].slice(count).forEach(el=>el.remove());document.getElementById('quick-penalty-modal').classList.remove('hidden');},{markup:peopleMarkup,count});
        const choice=await page.locator('#quick-penalty-modal .modal').evaluate(card=>{
          const r=card.getBoundingClientRect(),footer=card.querySelector('.modal-btns').getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,overflow:card.scrollWidth-card.clientWidth,footer:footer.bottom,
            people:[...card.querySelectorAll('.quick-penalty-person-btn')].map(button=>{const name=button.querySelector(':scope > span:not(.quick-penalty-avatar)'),avatar=button.querySelector('.quick-penalty-avatar');return {height:button.getBoundingClientRect().height,minHeight:getComputedStyle(button).minHeight,font:parseFloat(getComputedStyle(name).fontSize),avatar:avatar.getBoundingClientRect().width,overflow:name.scrollWidth-name.clientWidth,contentFits:avatar.getBoundingClientRect().top>=button.getBoundingClientRect().top&&name.getBoundingClientRect().bottom<=button.getBoundingClientRect().bottom};})};
        });
        assert(choice.left>=0&&choice.right<=width+1&&choice.top>=0&&choice.bottom<=height+1&&choice.overflow<=1&&choice.footer<=height+1,'large selection and booking controls fit: '+JSON.stringify({width,height,count,choice}));
        assert(choice.width>=Math.min(995,width-64),'person selection is substantially wider');
        assert(choice.people.length===count&&choice.people.every(p=>p.height>=164&&p.font>=30&&p.avatar>=76&&p.overflow<=1&&p.contentFits),'large readable names, portraits and touch targets: '+JSON.stringify({width,height,count,people:choice.people}));
        if(process.env.TABLET_SCREENSHOT_DIR&&width===1722){fs.mkdirSync(process.env.TABLET_SCREENSHOT_DIR,{recursive:true});await page.screenshot({path:process.env.TABLET_SCREENSHOT_DIR+'/people-'+count+'.png'});}
      }
    }
    await page.setViewportSize({width:1722,height:950});await page.evaluate(()=>displaySample('penalties'));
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
