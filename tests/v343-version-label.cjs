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
