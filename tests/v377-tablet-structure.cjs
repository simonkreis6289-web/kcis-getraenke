const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const executable=process.env.CHROMIUM_PATH;

test('tablet without app scaling keeps one status row, one menu-band row, large complete menus and one penalty row per person',{
  skip:!executable&&'Working Chromium required',timeout:120000
},async()=>{
  const {isolated}=require('./helpers/app-display-fixture.cjs');
  const html=isolated(await require('./helpers/tablet-display-fixture.cjs').populated(16,async a=>{a.run("persons[0].birthDate='1990-05-12';persons[0].memberSince='2010-03-01';renderMemberManagement();");a.c.openMemberProfile('Julian');a.document.getElementById('member-profile-modal').classList.add('hidden');a.c.openPenaltyQuick('schnapszahl');assert.equal(a.document.querySelectorAll('#quick-penalty-person-grid button').length,15);a.document.getElementById('quick-penalty-modal').classList.add('hidden');}));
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
    assert(await page.locator('#stat-strafen').evaluate(el=>parseFloat(getComputedStyle(el).fontSize)>=26),'status values use the larger type');
    const statusText=await page.locator('.status-bar .stat :is(.stat-val,.stat-label)').evaluateAll(nodes=>nodes.map(el=>({text:el.textContent,width:el.clientWidth,scroll:el.scrollWidth})));
    assert(statusText.every(el=>el.scroll<=el.width+1),'larger status values and labels fit their columns: '+JSON.stringify(statusText));
    const statusFonts=await page.locator('.status-bar :is(.stat-val,.kc-counter strong)').evaluateAll(nodes=>nodes.map(el=>parseFloat(getComputedStyle(el).fontSize)));
    assert(statusFonts.every(size=>size===26),'all status values and physical statistics use the same larger type: '+JSON.stringify(statusFonts));
    const statusLabels=await page.locator('.status-bar :is(.stat-label,.kc-counter span)').evaluateAll(nodes=>nodes.map(el=>parseFloat(getComputedStyle(el).fontSize)));
    assert(statusLabels.every(size=>size===16),'all status labels use the same larger type');
    const counterSizes=await page.locator('.kc-counter-app .kc-counter').evaluateAll(nodes=>nodes.map(el=>({width:el.getBoundingClientRect().width,height:el.getBoundingClientRect().height})));
    assert(counterSizes.every(s=>s.height>=64&&s.width>=94&&s.width===counterSizes[0].width&&s.height===counterSizes[0].height),'all five statistics have the same larger fields: '+JSON.stringify(counterSizes));
    const statisticsSettings=await page.locator('.kc-counter-app > button').boundingBox();
    assert(statisticsSettings.width>=88&&statisticsSettings.height>=64,'statistics settings has a distinctly wider touch target');
    const labelsFit=await page.locator('.kc-counter-app .kc-counter :is(span,strong)').evaluateAll(nodes=>nodes.every(el=>el.scrollWidth<=el.clientWidth+1));
    assert(labelsFit,'evening-counter labels and the actual sample counts must fit their cells');
    const tabs=await page.locator('#main-verwaltung > .kc-admin-tabs').evaluate(nav=>({tops:[...nav.children].map(el=>el.getBoundingClientRect().top),overflow:nav.scrollWidth-nav.clientWidth}));
    assert(Math.max(...tabs.tops)-Math.min(...tabs.tops)<2,JSON.stringify(tabs));
    assert(tabs.overflow<=1,'menu band must fit without horizontal scrolling: '+JSON.stringify(tabs));
    for(const [width,height]of [[1722,950],[1033,1722],[1280,800],[1366,768],[360,800]]){
      await page.setViewportSize({width,height});
      for(const expanded of [null,'organisation','getraenke','spiele','strafen','auswertung']){
        await page.evaluate(key=>{
          const nav=document.querySelector('.side-nav');nav.classList.add('menu-open');nav.scrollTop=0;
          for(const item of nav.children){const selected=item.dataset.main===key;item.classList.toggle('expanded',selected);item.querySelector('.side-submenu')?.classList.toggle('hidden',!selected);}
        },expanded);
        const menu=await page.locator('.side-nav').evaluate(nav=>{
          const r=nav.getBoundingClientRect();return {top:r.top,bottom:r.bottom,overflowX:nav.scrollWidth-nav.clientWidth,scroll:getComputedStyle(nav).overflowY,gap:parseFloat(getComputedStyle(nav).gap),tileGaps:[...nav.children].slice(1).map((el,i)=>el.getBoundingClientRect().top-nav.children[i].getBoundingClientRect().bottom),
            buttons:[...nav.querySelectorAll('.side-menu-head')].map(button=>{const b=button.getBoundingClientRect();return {width:b.width,height:b.height};})};
        });
        assert(menu.top>=0&&menu.bottom<=height+1&&menu.overflowX<=1&&menu.scroll==='auto','menu stays inside the viewport and scrolls vertically: '+JSON.stringify({width,height,expanded,menu}));
        const toggleBottom=await page.locator('.header-menu-button').evaluate(el=>el.getBoundingClientRect().bottom);
        assert(toggleBottom<=menu.top,'the main menu toggle remains reachable while the menu is open');
        assert(menu.gap>=10&&menu.tileGaps.every(gap=>gap>=9.5),'main categories retain clear space between them');
        assert(menu.buttons.every(b=>b.height>=(height>900?123.5:height>780?111.5:105.5)&&b.width>=300),'main menu buttons keep their larger size: '+JSON.stringify({width,height,menu}));
        const fonts=await page.locator('.side-menu-head strong').evaluateAll(nodes=>nodes.map(el=>parseFloat(getComputedStyle(el).fontSize)));
        assert(fonts.every(size=>size===30),'category text keeps the existing 30px size');
        if(expanded){
          const panel=await page.locator('.side-menu-item.expanded .side-submenu').evaluate(el=>{
            const r=el.getBoundingClientRect(),item=el.parentElement,head=item.querySelector('.side-menu-head').getBoundingClientRect(),tile=item.getBoundingClientRect(),next=item.nextElementSibling?.getBoundingClientRect(),css=getComputedStyle(el);
            return {position:css.position,left:r.left,right:r.right,top:r.top,bottom:r.bottom,headBottom:head.bottom,tileLeft:tile.left,tileRight:tile.right,nextTop:next?.top,padding:[css.paddingTop,css.paddingRight,css.paddingBottom,css.paddingLeft].map(parseFloat),gap:parseFloat(css.gap)};
          });
          assert(panel.position==='static'&&panel.top>=panel.headBottom-.5&&Math.abs(panel.left-panel.tileLeft)<=2&&panel.right<=panel.tileRight+1,'submenu sits directly below its own category: '+JSON.stringify({width,height,expanded,panel}));
          assert(panel.nextTop===undefined||panel.nextTop>=panel.bottom+9,'following categories move below the expanded submenu');
          assert(panel.padding.every(p=>p>=16)&&panel.gap>=10,'submenu buttons retain outer and inner spacing');
          const buttons=page.locator('.side-menu-item.expanded .side-submenu button');
          for(let index=0;index<await buttons.count();index++){
            const button=buttons.nth(index);await button.scrollIntoViewIfNeeded();
            const box=await button.evaluate(el=>{const r=el.getBoundingClientRect(),nav=el.closest('.side-nav').getBoundingClientRect();return {top:r.top,bottom:r.bottom,left:r.left,right:r.right,height:r.height,font:parseFloat(getComputedStyle(el).fontSize),overflow:el.scrollWidth-el.clientWidth,wrapped:el.getBoundingClientRect().height>100,navTop:nav.top,navBottom:nav.bottom};});
            if(width>760)assert(!box.wrapped,'tablet submenu captions fit without awkward word breaks: '+JSON.stringify({expanded,box}));
            assert(box.top>=box.navTop-1&&box.bottom<=box.navBottom+1&&box.height>=71.5&&box.font===26&&box.overflow<=1,'every submenu button is readable and reachable: '+JSON.stringify({width,height,expanded,box}));
          }
        }
        await page.locator('.side-menu-head').last().scrollIntoViewIfNeeded();
        const last=await page.locator('.side-menu-head').last().boundingBox();
        assert(last.y+last.height<=height,'the last category remains reachable at every size');
        if(process.env.TABLET_SCREENSHOT_DIR&&width===1722){fs.mkdirSync(process.env.TABLET_SCREENSHOT_DIR,{recursive:true});await page.locator('.side-nav').evaluate(nav=>nav.scrollTop=0);await page.screenshot({path:process.env.TABLET_SCREENSHOT_DIR+'/menu-'+(expanded||'closed')+'.png'});}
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
      const old=document.createElement('style');old.textContent='#tab-strafen-uebersicht tbody td {padding-top:18px!important;padding-bottom:18px!important}';document.head.append(old);
      const before=rows.map(row=>row.getBoundingClientRect().height);
      const previousColumns=[...rows[0].cells].map(cell=>cell.getBoundingClientRect().width);old.remove();
      return {delta:after.map((height,i)=>height-before[i]),columns,previousColumns};
    });
    assert(spacing.delta.every(delta=>Math.abs(delta-4)<.25),'each penalty row gains 4px of padding versus V384: '+JSON.stringify(spacing.delta));
    assert.deepEqual(spacing.columns,spacing.previousColumns,'the accepted penalty columns retain their widths');
    await page.evaluate(()=>displaySample('drinks'));
    const drinkSpacing=await page.locator('#drinks-body').evaluate(body=>{
      const rows=[...body.rows].filter(row=>row.querySelector('.counter'));
      const after=rows.map(row=>row.getBoundingClientRect().height);
      const columns=[...rows[0].cells].map(cell=>cell.getBoundingClientRect().width);
      const old=document.createElement('style');old.textContent='#drinks-body td {padding-top:18px!important;padding-bottom:18px!important}';document.head.append(old);
      const before=rows.map(row=>row.getBoundingClientRect().height);
      const previousColumns=[...rows[0].cells].map(cell=>cell.getBoundingClientRect().width);old.remove();
      return {delta:after.map((height,i)=>height-before[i]),columns,previousColumns,display:getComputedStyle(body.closest('table')).display};
    });
    assert(drinkSpacing.delta.length>0&&drinkSpacing.delta.every(delta=>Math.abs(delta-4)<.25),'drink rows gain 4px of padding versus V384: '+JSON.stringify(drinkSpacing));
    assert.deepEqual(drinkSpacing.columns,drinkSpacing.previousColumns,'drink column widths remain unchanged');
    assert.equal(drinkSpacing.display,'table');
    for(const [view,body,gap]of [['drinks','drinks-body',6],['penalties','strafen-body',4]]){
      await page.evaluate(v=>displaySample(v),view);
      await page.locator('#'+body+' .counter-val').first().evaluate(el=>el.textContent='12');
      const controls=await page.locator('#'+body+' .counter').evaluateAll(nodes=>nodes.map(el=>{
        const number=el.querySelector('.counter-val').getBoundingClientRect(),minus=el.querySelector('.minus').getBoundingClientRect(),plus=el.querySelector('.plus')?.getBoundingClientRect();return {height:minus.height,width:minus.width,font:parseFloat(getComputedStyle(el.querySelector('.minus')).fontSize),left:number.left-minus.right,right:plus?plus.left-number.right:null,numberOverflow:el.querySelector('.counter-val').scrollWidth-el.querySelector('.counter-val').clientWidth,childrenInside:[...el.querySelectorAll('button,.counter-val')].every(b=>{const r=b.getBoundingClientRect(),cell=b.closest('td').getBoundingClientRect();return r.left>=cell.left-.5&&r.right<=cell.right+.5;})};
      }));
      assert(controls.length&&controls.every(c=>c.height>=50&&c.width>=50&&c.font>=24&&c.left>=gap-.5&&(c.right===null||c.right>=gap-.5)&&c.numberOverflow<=1&&c.childrenInside),'larger booking controls, clear number spacing and no cell overlap: '+JSON.stringify({view,controls:controls.slice(0,16)}));
      if(process.env.TABLET_SCREENSHOT_DIR){await page.screenshot({path:process.env.TABLET_SCREENSHOT_DIR+'/'+view+'-controls.png'});}
    }
    await page.evaluate(()=>displaySample('penalties'));
    // These are view-only operations: the original data and booking handlers remain.
    assert(await page.locator('#strafen-body .counter-btn.minus').first().getAttribute('onclick'));
    for(const [width,height]of [[1722,950],[1033,1722],[360,800]]){
      await page.setViewportSize({width,height});
      await page.evaluate(()=>{displaySample('attendance');document.getElementById('tab-anwesenheit').classList.add('hidden');document.getElementById('tab-mitglieder').classList.remove('hidden');});
      const members=await page.locator('#tab-mitglieder').evaluate(tab=>({overflow:document.documentElement.scrollWidth-innerWidth,cards:[...tab.querySelectorAll('.member-manage-card')].map(card=>({left:card.getBoundingClientRect().left,right:card.getBoundingClientRect().right,avatar:card.querySelector('.member-manage-avatar').getBoundingClientRect().width,name:parseFloat(getComputedStyle(card.querySelector('strong')).fontSize),details:[...card.querySelectorAll('small')].map(e=>parseFloat(getComputedStyle(e).fontSize)),buttons:[...card.querySelectorAll('.member-manage-actions button')].map(e=>({font:parseFloat(getComputedStyle(e).fontSize),height:e.getBoundingClientRect().height,overflow:e.scrollWidth-e.clientWidth}))}))}));
      assert(members.cards.length===16&&members.overflow<=1,'all member, guest and drinks-only cards fit: '+JSON.stringify({width,members}));
      assert(members.cards.every(c=>c.left>=0&&c.right<=width+1&&c.avatar>=72&&c.name>=26&&c.details.every(s=>s>=20)&&c.buttons.every(b=>b.font>=22&&b.height>=56&&b.overflow<=1)),'member names, details, images and actions are readable: '+JSON.stringify({width,members}));
      if(process.env.TABLET_SCREENSHOT_DIR&&width===1722){await page.screenshot({path:process.env.TABLET_SCREENSHOT_DIR+'/members.png'});}
      await page.evaluate(()=>document.getElementById('member-profile-modal').classList.remove('hidden'));
      const profile=await page.locator('#member-profile-modal .modal').evaluate(card=>{const r=card.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,overflow:card.scrollWidth-card.clientWidth,labels:[...card.querySelectorAll('label')].map(e=>parseFloat(getComputedStyle(e).fontSize)),help:[...card.querySelectorAll('.profile-help')].map(e=>parseFloat(getComputedStyle(e).fontSize)),controls:[...card.querySelectorAll('input:not([type=checkbox]),select,button')].map(e=>({height:e.getBoundingClientRect().height,font:parseFloat(getComputedStyle(e).fontSize)}))};});
      assert(profile.left>=0&&profile.right<=width+1&&profile.top>=0&&profile.bottom<=height+1&&profile.overflow<=1&&profile.labels.every(s=>s>=22)&&profile.help.every(s=>s>=20)&&profile.controls.every(e=>e.font>=22&&e.height>=56),'personal-data form fits with large controls: '+JSON.stringify({width,profile}));
      await page.locator('#member-profile-modal button[type=submit]').scrollIntoViewIfNeeded();
      const save=await page.locator('#member-profile-modal button[type=submit]').boundingBox();assert(save.y>=0&&save.y+save.height<=height,'profile save stays reachable');
      if(process.env.TABLET_SCREENSHOT_DIR&&width===1722){await page.locator('#member-profile-modal .modal').evaluate(el=>el.scrollTop=0);await page.screenshot({path:process.env.TABLET_SCREENSHOT_DIR+'/member-profile.png'});}
      await page.evaluate(()=>document.getElementById('member-profile-modal').classList.add('hidden'));
    }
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
