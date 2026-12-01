const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
test('TV Hektik board fills available height and scales rack and table to viewport',()=>{
 const source=fs.readFileSync('dashboard.html','utf8'),start=source.indexOf('function fitHektikBoard('),end=source.indexOf('function fitTvBoard(',start);
 const props={},classes=[],table={querySelectorAll:s=>Array(s==='tbody tr'?11:7).fill({}),querySelector:()=>({offsetHeight:30})},scroll={clientHeight:730,clientWidth:700},rack={clientHeight:730,clientWidth:470};
 const board={style:{setProperty:(name,val)=>props[name]=val},classList:{add:name=>classes.push(name)},querySelector:s=>s==='.hektik-table'?table:s.includes('ind-table-scroll')?scroll:rack},area={clientHeight:800};
 const c={board,area,getComputedStyle:()=>({paddingTop:'10',paddingBottom:'10'})};vm.createContext(c);vm.runInContext(source.slice(start,end)+';fitHektikBoard(area,board);',c);
 assert.equal(board.style.height,'778px');assert(classes.includes('hektik-tv-fit-board'));assert(parseInt(props['--hektik-pin-size'])>=75);assert(parseInt(props['--hektik-font'])>=18);assert(parseInt(props['--hektik-strike'])>=20);
});
