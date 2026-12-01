const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=f=>fs.readFileSync(f,'utf8');
test('one version source drives app, dashboard, cache and compatibility output',()=>{
 const c={window:{}};vm.createContext(c);vm.runInContext(read('js/release.js'),c);
 const r=c.window.KCRelease,[date,number]=r.version.split('-'),tag=date+'-v'+number;
 const state=read('js/state.js').split('\n\n')[0];vm.runInContext(state,c);
 assert.equal(vm.runInContext('APPVersionSelf',c),'V'+number+' © SK');
 assert.equal(vm.runInContext('APP_LAST_UPDATE',c),r.updated);
 for(const file of ['getraenke-abrechnung.html','dashboard.html'])assert(read(file).includes('js/release.js?v='+tag));
 assert(read('dashboard.html').includes('window.KCRelease.version'));
 assert(read('sw.js').includes('kcis-cache-v'+number));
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
