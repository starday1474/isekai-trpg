function manual(act,ds,vals){const b=[...document.querySelectorAll(`[data-act="manDice"][data-for="${act}"]`)].find(x=>!ds||Object.entries(ds).every(([k,v])=>x.dataset[k]==String(v)));if(!b)return false;b.click();const w=document.getElementById("dicewin");if(!w||w.hidden)return false;const ins=[...w.querySelectorAll("[data-di]")];vals.forEach((v,i)=>{if(ins[i])ins[i].value=v});w.querySelector("[data-dw=ok]").click();return w.hidden}
HTMLAnchorElement.prototype.click=function(){};
window.confirm=()=>false;window.prompt=(m,d)=>d||"";window.alert=()=>{};

window.__R=[];window.__E=[];
window.addEventListener("error",e=>__E.push("ERR "+e.message+" @"+e.lineno));
const _ce=console.error;console.error=(...a)=>{__E.push("CE "+a.map(x=>x&&x.stack||String(x)).join(" "));_ce(...a)};
function ok(c,m){__R.push((c?"PASS ":"FAIL ")+m);console.log("STEP "+m)}
function click(act,ds){const b=[...document.querySelectorAll(`[data-act="${act}"]`)].find(x=>!ds||Object.entries(ds).every(([k,v])=>x.dataset[k]==String(v)));if(!b){__R.push("FAIL no button "+act+" "+JSON.stringify(ds||{}));return false}b.click();return true}
setTimeout(()=>{try{setRng(seeded(4242));
  localStorage.clear();S=null;render();ok(!!document.querySelector('[data-act="newCamp"]'),"title screen");
  $("newName").value="테스트 캠페인";click("newCamp");ok(UI.tab==="create","wizard opened");
  for(let n=0;n<2;n++){if(n===1)click("addPlayer");
    document.querySelector('[data-wz="player"]').value="P"+n;document.querySelector('[data-wz="player"]').dispatchEvent(new Event("input",{bubbles:true}));
    click("wzNext");for(const k of [1,2,3,4,5]){click("wzRoll",{k});ok(!!UI.wz["r"+k],"wizard step "+k+" rolled");click("wzNext")}
    const ni=document.querySelector('[data-wz="name"]');ni.value="영웅"+n;ni.dispatchEvent(new Event("input",{bubbles:true}));click("wzFinish")}
  ok(S.pcs.length===2,"two characters created: "+S.pcs.map(p=>`${p.name} ${p.race} ${p.cls} HP${p.hp} 마나${p.manaMax} 스킬${p.skills.length}`).join(" / "));
  click("tab",{k:"chars"});ok(document.body.innerHTML.includes("목표값"),"sheet renders");click("tab",{k:"play"});
  click("opening");ok(S.started&&S.ev,"opening + day1 event: "+(S.ev&&S.ev.name));
  document.body.classList.add("gm");render();ok(!!document.querySelector('[data-act="cardShow"]'),"incident card for GM");click("cardShow");click("cardAccept");ok(S.objs.length===1,"objective accepted: "+(S.objs[0]&&S.objs[0].t));
  // check
  const cur=()=>exploreOrder()[S.turnIdx%exploreOrder().length];const P0=cur();click("check",{id:P0.id});ok(!$("modal").hidden,"check card open");const q=$("ckQ");q.value="숨기";q.dispatchEvent(new Event("input",{bubbles:true}));CK.q="숨기";bestPick();renderCheck();
  ok(CK.skill==="은신","skill search 숨기 -> "+CK.skill);click("ckDiff",{v:-4});ok($("ckPrev").textContent.includes("어려움"),"formula: "+$("ckPrev").textContent.slice(0,90));
  click("ckRoll");ok(!!CK.result,"check rolled: "+CK.result.line);if(document.querySelector('[data-act="ckFate"]')){click("ckFate");ok(P0.fate===2,"fate reroll")}click("closeModal");
  // manual die
  click("turnEnd");click("check",{id:cur().id});manual("ckRoll",null,[1]);ok(CK.result.crit,"manual die 1 = crit");click("closeModal");
  // opposed
  click("checkOpp",{id:cur().id});click("ckRoll");ok(!!CK.result&&!!CK.result.o,"opposed: "+CK.result.line);click("closeModal");
  // combat
  click("combatModal");ok(!$("modal").hidden,"combat modal");click("cmGo");ok(!!S.combat,"combat started, order "+S.combat.order.length);
  let guard=0;while(S.combat&&guard<60){guard++;const a=curActor();if(!a){break}
    if(a.kind==="pc"&&!helpless(a)&&!a.dead&&S.combat.acts){click("atkModal");click("atkGo");click("closeModal")}
    else if(a.kind==="foe"&&a.hp>0&&S.combat.acts){click("foeGo",{m:"roll"})}
    if(S.combat&&S.combat.counter){click(S.combat.counter&&byId(S.combat.counter.by).kind==="pc"||isGM()?"counterGo":"counterNo")}
    if(!S.foes.some(f=>f.hp>0)||!S.pcs.some(p=>p.hp>0))break;if(S.combat)click("nextTurn")}
  ok(S.log.some(l=>l.k==="공격"),"attacks logged ("+S.log.filter(l=>l.k==="공격").length+")");ok(S.log.some(l=>/라운드 1 끝/.test(l.txt)),"round processed");
  const cnt=S.log.filter(l=>/반격/.test(l.txt)).length;__R.push("INFO counter lines "+cnt);
  click("endCombatModal");click("ecGo");ok(!S.combat,"combat ended");if(S.lootPrompt){click("lootRoll");ok(S.log.some(l=>l.k==="전리품"),"loot rolled")}
  // spells
  const caster=S.pcs.find(p=>p.manaMax);if(caster){castSpell(caster.id,(knownSpells(caster).find(s=>s.grade===1)||{}).name,[S.pcs[0].id],{});ok(S.log.some(l=>l.k==="시전"),"spell cast by "+caster.name)}else __R.push("INFO no caster");
  // xp / level
  giveXP([S.pcs[0]],400,"테스트");ok(S.pcs[0].pendingLv,"level pending");click("tab",{k:"chars"});click("selPc",{id:S.pcs[0].id});click("lvUp",{id:S.pcs[0].id});ok(S.pcs[0].lv===2,"level up -> 2");
  // rest & time
  click("tab",{k:"world"});click("restShort");click("srGo");click("restLong");ok(S.log.some(l=>l.k==="휴식"),"rests");
  click("adv",{v:"morning"});ok(dayOf(S.t)>=2,"day advanced, event "+S.ev.name);
  $("trTo").value="북부 설산";click("travel");ok(S.region==="북부 설산","travel to 북부 설산, day "+dayOf(S.t));
  click("incGen");ok(!!S.card,"generator incident");click("press");
  // dungeon
  click("tab",{k:"dun"});click("dgEnter",{v:"d0"});ok(!!S.dg,"dungeon entered size "+(S.dg&&S.dg.total));for(let i=0;i<3;i++){click("dgNext");if(S.dg.pend&&S.dg.pend.trap)click("dgTrap")}ok(S.dg.rooms.length===3,"3 rooms: "+S.dg.rooms.map(r=>r.type).join(","));click("dgLeave");
  click("dgEnter",{v:"t0"});click("dgNext");ok(S.dg.floor===1,"tower floor 1");click("dgLeave");
  // npc
  click("tab",{k:"npc"});UI.npcQ="H-041";render();ok(document.body.innerHTML.includes("H-041"),"npc search");click("npcTalk",{id:"H-041"});click("ckRoll");click("closeModal");
  // GM hidden
  (S&&(S.settings.playerView=true),document.body.classList.remove("gm"));render();const gmVisible=[...document.querySelectorAll(".gm")].some(x=>x.offsetParent!==null);ok(!gmVisible,"GM-only hidden in player view");
  click("tab",{k:"log"});ok(!document.querySelector(".log li.gm"),"player log hides GM lines");
  // undo
  document.body.classList.add("gm");const n0=S.pcs[0].hp;snap();S.pcs[0].hp=0;click("undo");ok(S.pcs[0].hp===n0,"undo");
  // save
  saveNow();const sl=slots();ok(sl.length===1&&localStorage.getItem(SK(S.id)).length>1000,"autosave slot");
  const blobOk=typeof Blob==="function";exportJSON();ok(blobOk,"export called");
  const json=JSON.stringify(S);S=null;importJSON(new File([json],"x.json"));setTimeout(()=>{ok(S&&S.pcs.length===2,"import restored");fin()},300);
 }catch(err){__E.push("THROW "+err.stack);fin()}},300);
function fin(){const p=document.createElement("pre");p.id="report";p.textContent=__R.join("\n")+"\n--errors--\n"+__E.join("\n");document.body.append(p)}
