const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {parseHTML}=require('linkedom');
const {spawnSync}=require('node:child_process');

// 1033 dp is the user's confirmed smallest-width setting. Use the corresponding
// landscape aspect ratio as a layout case, not as a claimed hardware reading.
function app(width=1722,height=1033,saved='100') {
  const {document,window}=parseHTML(fs.readFileSync('getraenke-abrechnung.html','utf8'));
  const callbacks={};
  const context={document,innerWidth:width,innerHeight:height,Event:window.Event,
    MutationObserver:class{observe(){}},localStorage:{getItem:()=>saved,setItem(){}},
    addEventListener:(type,fn)=>{callbacks[type]=fn;},dispatchEvent:event=>callbacks[event.type]?.()};
  context.window=context;
  vm.runInNewContext(fs.readFileSync('js/app-display.js','utf8'),context);
  return {document,context,set(value){const slider=document.getElementById('app-display-size');slider.value=String(value);slider.dispatchEvent(new window.Event('input'));}};
}

test('tablet baseline, percentage, layout width and dialog height share one scale',()=>{
  const a=app(),root=a.document.documentElement;
  for(const [percent,scale] of [[80,1.2],[100,1.5],[130,1.95],[180,2.7]]){
    a.set(percent);
    assert.equal(Number(root.style.getPropertyValue('--app-display-scale')),scale);
    assert.equal(parseFloat(root.style.getPropertyValue('--app-viewport-width')),1722/scale);
    assert.equal(parseFloat(root.style.getPropertyValue('--app-viewport-height')),1033/scale);
    assert.equal(a.document.getElementById('app-display-percent').textContent,percent+' %');
  }
  a.document.getElementById('app-display-reset').click();
  assert.equal(root.style.getPropertyValue('--app-display-scale'),'1.5');
  assert.equal(root.dataset.appWidth,'wide');
  assert.equal(app(1033,1722).document.documentElement.dataset.appWidth,'compact');
  const laptop=app(1366,768,'80');
  assert.equal(laptop.document.documentElement.style.getPropertyValue('--app-display-scale'),'1.2');
});

const executable=process.env.CHROMIUM_PATH;
test('rendered tablet controls scale together at 80/100/130%, in mobile and desktop browser contexts',{
  skip:!executable||spawnSync(executable,['--version'],{timeout:5000}).status!==0?'Working Chromium required':false,
  timeout:30000
},async()=>{
  const {isolated}=require('./helpers/app-display-fixture.cjs');
  const browser=await require('playwright').chromium.launch({executablePath:executable,args:['--no-sandbox','--disable-dev-shm-usage']});
  try {
    for(const mobile of [false,true]){
      const page=await browser.newPage({viewport:{width:1722,height:1033},deviceScaleFactor:1200/1033,isMobile:mobile,hasTouch:true});
      await page.route('**/*',route=>route.abort());
      await page.setContent(isolated(fs.readFileSync('getraenke-abrechnung.html','utf8')));
      await page.evaluate(()=>{document.getElementById('app').style.display='block';displaySample('settings');});
      const sizes={};
      for(const percent of [80,100,130]){
        sizes[percent]=await page.evaluate(value=>{
          const slider=document.getElementById('app-display-size');slider.value=String(value);slider.dispatchEvent(new Event('input'));
          const button=document.getElementById('app-display-reset');
          return {height:button.getBoundingClientRect().height,minHeight:getComputedStyle(button).minHeight,zoom:Number(getComputedStyle(document.documentElement).zoom),width:parseFloat(document.documentElement.style.getPropertyValue('--app-viewport-width')),inner:innerWidth};
        },percent);
      }
      assert.equal(sizes[100].zoom,1.5);
      assert(sizes[100].height>=83.5,'the complete 56px control is enlarged at the tablet baseline: '+JSON.stringify(sizes));
      for(const percent of [80,130]){
        assert(Math.abs(sizes[percent].height/sizes[100].height-percent/100)<.01,JSON.stringify(sizes));
        assert(Math.abs(sizes[percent].width-sizes[percent].inner/sizes[percent].zoom)<.1);
      }
      await page.close();
    }
  } finally {await browser.close();}
});
