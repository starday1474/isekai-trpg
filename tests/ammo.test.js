HTMLAnchorElement.prototype.click=function(){};window.confirm=()=>true;window.prompt=(m,d)=>d||"";const R=[],E=[];window.addEventListener("error",e=>E.push("ERR "+e.message));const oce=console.error;console.error=(...a)=>{E.push("CE "+a.join(" "));oce(...a)};
const ok=(c,m)=>R.push((c?"PASS ":"FAIL ")+m);
function click(act,ds){const b=[...document.querySelectorAll(`[data-act="${act}"]`)].find(x=>!ds||Object.entries(ds).every(([k,v])=>x.dataset[k]==String(v)));if(b&&!b.disabled){b.click();return true}return false}
setTimeout(()=>{try{setRng(seeded(4242));localStorage.clear();S=null;render();
 click("pickN",{n:1});$("newName").value="탄약";click("newCamp");
 click("wzNext");for(const k of[1,2,3,4,5]){click("wzRoll",{k});click("wzNext")}UI.wz.name="세라";if(UI.wz.built)UI.wz.built.name="세라";click("wzFinish");click("opening");
 const P=S.pcs[0];
 // parse / migrate
 const p1=parseItem("화살 20개");ok(p1.n==="화살"&&p1.q===20,"parse 화살 20개 -> 화살 q20");
 ok(parseItem("치유 물약(2D4+2)").q===1,"parse potion name untouched");
 const old={name:"x",pcs:[JSON.parse(JSON.stringify(P))],stash:[{n:"식량 3개",q:1},{n:"식량",q:2}]};old.pcs[0].items=[{n:"화살 20개",q:1},"횃불",{n:"횃불",q:1}];
 const m=migrate(old);ok(m.pcs[0].items.find(i=>i.n==="화살").q===20,"migrate save 화살 20개 -> ×20");ok(m.pcs[0].items.find(i=>i.n==="횃불").q===2,"migrate merges duplicate 횃불 -> 2");ok(m.stash.length===1&&m.stash[0].q===5,"stash 식량 merged 5");
 // ranged weapon with ammo
 P.weapons=[{n:"장궁",die:"1D8",type:"ranged",grade:0},{n:"숏소드",die:"1D6",type:"finesse",grade:0}];P.items=normItems(["화살 20개","치유 물약(2D4+2)","치유 물약(2D4+2)"]);render();
 ok(document.body.textContent.includes("화살 ×20"),"inventory shows 화살 ×20");
 document.body.classList.add("gm");render();click("combatModal");CM.groups=[{name:"고블린",tier:"하급",n:1,boss:false,hidden:false,trait:""}];click("cmGo");
 const F=S.foes[0];F.hp=F.hpMax=9999;
 const n=attacksOf(P);doAttack(P.id,0,F.id,{noEvade:true});const a=ammoStack(P,"화살");
 ok(a&&a.q===20-n,"one ranged attack spends "+n+" arrow(s) -> "+(a&&a.q));UI.tab="chars";render();ok(document.body.textContent.includes("화살 ×"+(20-n)),"shows 화살 ×"+(20-n));
 ok(S.log.some(l=>/화살 −\d+ → 남은 화살/.test(l.txt)),"ammo log line");
 a.q=1;const L=doAttack(P.id,0,F.id,{noEvade:true});ok(!ammoStack(P,"화살"),"stack removed at 0");
 const before=S.log.length;const r=doAttack(P.id,0,F.id,{noEvade:true});ok(r===undefined&&S.log.length===before,"attack blocked with no arrows");ok(/화살이\(가\) 없어/.test($("toast").textContent),"clear reason toast: "+$("toast").textContent);
 ok(doAttack(P.id,1,F.id,{noEvade:true})!==undefined,"melee still works without arrows");
 // potion use 1
 const pi=P.items.findIndex(i=>/물약/.test(i.n));ok(P.items[pi].q===2,"potions stacked ×2");closeModal&&closeModal();useItem(P.id,pi);ok(P.items.find(i=>/물약/.test(i.n)).q===1,"use potion consumes 1");
 // purchase stacks
 S.combat=null;P.gold=1000;UI.tab="chars";render();const bi=PRICES.findIndex(x=>/물약/.test(x[0]));$("buyWho").value=P.id;$("buyItem").value=bi;click("buy");ok(P.items.find(i=>/물약/.test(i.n)).q===2,"bought potion stacks -> ×2");
 // give stacks
 S.stash=[{n:"화살",q:10}];UI.tab="chars";render();$("give0").value=P.id;click("give",{i:0});ok(ammoStack(P,"화살").q===10,"give from stash adds stack 화살 10");
 }catch(e){E.push("EX "+e.stack)}
 const p=document.createElement("pre");p.id="report";p.textContent=R.join("\n")+"\n--errors--\n"+E.join("\n");document.body.appendChild(p)},300);
