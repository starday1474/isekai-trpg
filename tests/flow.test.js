function manual(act,ds,vals){const b=[...document.querySelectorAll(`[data-act="manDice"][data-for="${act}"]`)].find(x=>!ds||Object.entries(ds).every(([k,v])=>x.dataset[k]==String(v)));if(!b)return false;b.click();const w=document.getElementById("dicewin");if(!w||w.hidden)return false;const ins=[...w.querySelectorAll("[data-di]")];vals.forEach((v,i)=>{if(ins[i])ins[i].value=v});w.querySelector("[data-dw=ok]").click();return w.hidden}
HTMLAnchorElement.prototype.click=function(){};window.confirm=()=>true;window.prompt=(m,d)=>d||"";const R=[],E=[];window.addEventListener("error",e=>E.push("ERR "+e.message));const oce=console.error;console.error=(...a)=>{E.push("CE "+a.join(" "));oce(...a)};
const ok=(c,m)=>R.push((c?"PASS ":"FAIL ")+m);
function click(act,ds){const b=[...document.querySelectorAll(`[data-act="${act}"]`)].find(x=>!ds||Object.entries(ds).every(([k,v])=>x.dataset[k]==String(v)));if(b&&!b.disabled){b.click();return true}return false}
setTimeout(()=>{try{setRng(seeded(4242));localStorage.clear();S=null;render();
 ok(document.querySelectorAll('[data-act=pickN]').length===5,"player count 1~5 buttons");click("pickN",{n:2});$("newName").value="흐름";click("newCamp");
 ok(S.playerCount===2,"playerCount stored 2");
 for(let n=0;n<2;n++){ok(document.body.textContent.includes(`플레이어 ${n+1}/2`),`wizard progress 플레이어 ${n+1}/2`);
  click("wzNext");for(const k of[1,2,3,4,5]){click("wzRoll",{k});click("wzNext")}UI.wz.name=["세라","카이"][n];if(UI.wz.built)UI.wz.built.name=UI.wz.name;click("wzFinish")}
 ok(S.pcs.length===2&&!UI.wz,"both characters created, wizard closed");ok(S.pcs.map(p=>p.player).join()=="플레이어 1,플레이어 2","player names "+S.pcs.map(p=>p.player));
 click("opening");ok(S.started,"opening");
 document.body.classList.add("gm");render();click("combatModal");CM.groups=[{name:"오우거",tier:"상급",n:1,boss:false,hidden:false,trait:""},{name:"고블린",tier:"하급",n:1,boss:false,hidden:false,trait:""}];click("cmGo");(S&&(S.settings.playerView=true),document.body.classList.remove("gm"));render();
 ok(!!S.combat,"combat started (player view)");
 let pcAtk=0,foeAuto=0,ev=0,ctr=0,stall=0,guard=0,seenPopup=0;
 while(S.combat&&guard++<200){const a=curActor();const C=S.combat;
  if(!S.foes.some(f=>f.hp>0)||!foeTargets().length){ok(!!document.querySelector('.endb [data-act=endCombatModal]'),"end banner shown to players");click("endCombatModal");click("ecGo");break}
  if(C.counter){click("counterGo");ctr++;click("closeModal");continue}
  if(a.kind==="foe"){const before=S.log.length;const t=foeTgt();ok(!!document.querySelector('.fturn [data-act=foeGo]'),"enemy turn panel for "+a.name+" → "+(t&&t.name));
    ok(ev%2?manual("foeGo",{m:"roll"},["",10]):click("foeGo",{m:"roll"}),"evasion "+(ev%2?"manual":"roll"));ev++;if(!$("modal").hidden&&document.querySelector(".rpop"))seenPopup++;click("closeModal");
    if(S.log.slice(before).some(l=>l.k==="공격"))foeAuto++;if(S.combat&&curActor()===a&&!S.combat.counter&&S.combat.acts<=0)stall++;continue}
  if(!helpless(a)&&C.acts){const f=S.foes.find(f=>f.hp>0);click("tapCard",{id:f.id});ok(UI.tgt===f.id,"tap foe card selects target");const opened=click("atkModal");if(!opened)R.push("INFO "+S.log.slice(-6).map(l=>l.txt.slice(0,110)).join("\n")+" actor="+curActor().name+" acts="+S.combat.acts+" cards="+document.querySelectorAll(".cc").length+" "+(document.querySelector("[data-act=atkModal]")||{}).outerHTML+" why="+(document.querySelector(".why")||{}).textContent);ok($("amT")&&$("amT").value===f.id,"attack modal preselects tapped target");click("atkGo");pcAtk++;if(document.querySelector(".rpop"))seenPopup++;click("closeModal");if(S.combat&&S.combat.counter)continue}
  click("nextTurn")}
 ok(pcAtk>0,"PC attacks "+pcAtk);ok(foeAuto>0,"enemy attacks resolved "+foeAuto);ok(stall===0,"no stall on enemy turns");ok(seenPopup>0,"result popups "+seenPopup);R.push("INFO counters "+ctr+", loops "+guard);
 ok(S.log.some(l=>/반격/.test(l.txt)),"counter logged");ok(!S.combat,"combat ended");
 click("tab",{k:"chars"});document.body.classList.add("gm");render();click("addPlayer");ok(S.playerCount===3&&UI.wz,"GM add player -> 3, wizard open");
 }catch(e){E.push("THROW "+e.stack)}
 const p=document.createElement("pre");p.id="report";p.textContent=R.join("\n")+"\n--errors--\n"+E.join("\n");document.body.appendChild(p)},300);
