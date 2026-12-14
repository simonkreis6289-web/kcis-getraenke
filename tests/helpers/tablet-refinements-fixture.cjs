const fs=require('node:fs');
async function populated(){return require('./tablet-workspace-fixture.cjs').populated(async a=>{
 const renderAll=a.c.renderAll,renderOne=a.c.renderIndividualGame;a.c.renderAll=()=>{};a.c.renderIndividualGame=()=>{};
 for(const pins of [5,8])await a.c.indAction('siebener','throw',{kind:'pins',pins});
 a.c.indGet('tausend').config.roundModes=['free'];
 for(const pins of [1,2,3])await a.c.indAction('tausend','throw',{kind:'pins',pins});
 let poker=a.c.indGet('poker'),seq=0;
 const ctx={people:a.run('persons'),seatingOrder:a.run('seatingOrder'),now:new Date().toISOString(),eveningStartedAt:a.run('currentEveningStartedAt')};
 while(poker.phase==='deal')poker=a.c.KCExtraGames.command(poker,{gameKey:'poker',gameId:poker.id,action:'throw',kind:'pins',pins:seq%5+1,expectedRevision:poker.revision,opId:'ind_layout_hand_'+(++seq)},ctx).state;
 a.c.indSet('poker',poker);
 await a.c.indAction('kuhstall','throw',{kind:'pins',pins:5});
 a.c.renderAll=renderAll;a.c.renderIndividualGame=renderOne;for(const key of ['siebener','tausend','poker','kuhstall']){renderOne(key);a.c.applyGameInputLayout(key);}
});}
module.exports={populated};
if(require.main===module)populated().then(html=>{fs.writeFileSync(process.argv[2],html);process.exit(0)}).catch(e=>{console.error(e);process.exit(1)});
