const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=f=>fs.readFileSync(f,'utf8');
test('main app and protected TV build use their own release metadata',()=>{
 const c={window:{}};vm.createContext(c);vm.runInContext(read('js/dashboard-release.js'),c);
 const r=c.window.KCRelease,[date,number]=r.version.split('-'),tag=date+'-v'+number;
 const state=read('js/state.js').split('\n\n')[0];vm.runInContext(state,c);
 assert.equal(vm.runInContext('APPVersionSelf',c),'V'+number+' © SK');
 assert.equal(vm.runInContext('APP_LAST_UPDATE',c),r.updated);
 assert(read('dashboard.html').includes('js/dashboard-release.js?v='+tag));
 const main={window:{}};vm.createContext(main);vm.runInContext(read('js/main-release.js'),main);
 const mainRelease=main.window.KCRelease,[mainDate,mainNumber]=mainRelease.version.split('-');
 assert(read('getraenke-abrechnung.html').includes('js/main-release.js?v='+mainDate+'-v'+mainNumber));
 vm.runInContext(state,main);assert.equal(vm.runInContext('APPVersionSelf',main),'V'+mainNumber+' © SK');
 assert(read('sw.js').includes('kcis-cache-v'+mainNumber));
 assert(read('dashboard.html').includes('window.KCRelease.version'));
 assert(read('dashboard-compat.html').includes('tv-compat/dashboard.js?v='+r.version));
 assert(read('tv-compat/dashboard.js').includes(r.version));
});

test('dashboard suppresses decorative player color dots globally without removing game-specific colors',()=>{
 const css=fs.readFileSync('css/dashboard-layout.css','utf8');
 assert.match(css,/#game-body \[data-dashboard-player\]::before\{content:none;display:none\}/);
 assert.doesNotMatch(css,/#game-body \[data-dashboard-player\]::before\{[^}]*background:var\(--dashboard-player-color\)/);
 const board=fs.readFileSync('dashboard.html','utf8');
 assert.match(board,/setProperty\('--dashboard-player-color',playerColor\(/);
});
