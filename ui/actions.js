// ui/actions.js — UI: 버튼 동작 표(ACT), 전투 준비 모달, 확인 창.
import {STATS, TIERS} from "../data/base.js";
import {GR, XP, lvGrade} from "../data/classes.js";
import {NPCS} from "../data/npcs.js";
import {ARMOR, CONDS, CRITFX, ENEMIES, FOE_TRAITS, ROMAN, TIMECOST, WEAPONS} from "../data/rules.js";
import {DUN, NODES, PRICES, TOW} from "../data/world.js";
import {foeAfter} from "../engine/ai.js";
import {addCond, addItem, avgLv, byId, clsMod, exploreOrder, has, livePcs, rmCond, skBaseStat, skLabel, skObj} from "../engine/character.js";
import {applyDamage, counterWeapon, curActor, doAttack, endCombat, fateReroll, makeFoe, nextTurn, npcToFoe, startCombat} from "../engine/combat.js";
import {wzFinish, wzNew, wzRoll} from "../engine/create.js";
import {d, d20, d4, d6, diceTxt, judge, pick, rollExpr, showR, target} from "../engine/dice.js";
import {clearDg, dgFoes, enterDungeon, loot, nextRoom, trap} from "../engine/dungeon.js";
import {longRest, lvUp, shortRest} from "../engine/growth.js";
import {addClue, cardAccept, cardDecline, cardShow, genIncident, makeCard, pressure, regIncident, resolveObj} from "../engine/incidents.js";
import {castSpell, spellData} from "../engine/magic.js";
import {dayOf, hm} from "../engine/time.js";
import {sMod, sg} from "../engine/util.js";
import {advance, newDay, realmOf, travel} from "../engine/world.js";
import {log, logs} from "../state/log.js";
import {S, U, UI, blankCampaign, commit, deleteSlot, loadSlot, lsSet, saveNow, setS, setU, snap} from "../state/store.js";
import {CK, ckEnt, ckGmSet, ckRoll, openCheck, renderCheck} from "./check.js";
import {atkPopup, lastAtk} from "./combat-view.js";
import {$, esc, isGM, num, sel, toast} from "./dom.js";
import {exportJSON} from "./files.js";
import {closeModal, openModal} from "./modal.js";
import {atkModal, castModal, editPc, itemModal, menuModal, restShortModal, socialCheck, statInfo, useItem} from "./modals.js";
import {render, visLog} from "./render.js";

export let CM=null;
function combatModal(){const N=livePcs().length;const sug=Math.max(1,d(4)+N-1);const D=S.dg;const reg=realmOf(S.region)==="인간계"?S.region:realmOf(S.region);const nm=D&&D.kind==="d"?DUN[D.i][4].split(",")[0].trim():pick((ENEMIES[reg]||"산적").split(","));
  CM={groups:D&&D.pend&&["boss","전투","정예"].includes(D.pend.type)?null:[{name:nm,tier:D?D.grade:lvGrade(avgLv()),n:sug,boss:false,hidden:false,trait:""}],sugTxt:`추천 수 1D4+${N}−1 = ${sug}`};renderCM()}
export function renderCM(){const fromDg=!CM.groups;openModal(`<div class="row sp"><h2>⚔️ 전투 준비</h2><button class="sm" data-act="closeModal">닫기</button></div>
   <div><h3>참가하는 캐릭터</h3><div class="row">${livePcs().map(p=>`<label class="chk"><input type="checkbox" data-cmpc="${p.id}" checked> ${esc(p.name)}</label>`).join("")}</div></div>
   ${fromDg?`<p>던전의 ${esc(S.dg.pend.type==="boss"?"보스와 부하":"적")}가 배치됩니다.</p>`:`<div class="gm" style="display:grid;gap:8px"><h3>적 구성 (GM) · ${esc(CM.sugTxt)}</h3>${CM.groups.map((g,i)=>`<div class="sub"><div class="row end"><label class="grow">이름<input data-cmg="${i}" data-f="name" value="${esc(g.name)}"></label><label style="width:110px">등급${sel("",Object.keys(TIERS).map(t=>[t,t]),g.tier,`data-cmg="${i}" data-f="tier"`)}</label><label style="width:70px">수<input data-cmg="${i}" data-f="n" inputmode="numeric" value="${g.n}"></label></div>
     <div class="row"><label class="chk"><input type="checkbox" data-cmg="${i}" data-f="boss" ${g.boss?"checked":""}> 보스 (HP 2배, 행동 2~3회)</label><label class="chk"><input type="checkbox" data-cmg="${i}" data-f="hidden" ${g.hidden?"checked":""}> 숨어 있음</label>${sel("",[["","특성 없음"],...FOE_TRAITS.map(t=>[t,t])],g.trait,`data-cmg="${i}" data-f="trait"`)}<button class="sm" data-act="cmDel" data-i="${i}">빼기</button></div></div>`).join("")}
     <div class="row"><button class="sm" data-act="cmAdd">+ 적 무리 추가</button>${S.foeQueue.length?`<span class="small">대기열 인물: ${S.foeQueue.map(id=>esc(id)).join(", ")} (함께 들어감)</span>`:""}</div></div><p class="muted small" style="${isGM()?"display:none":""}">적 구성은 GM 모드에서 정합니다. 기본 구성으로 시작합니다.</p>`}
   <button class="pri big" data-act="cmGo">⚔️ 전투 시작 (HP·속도 굴림, 순서 정하기)</button>`)}
function cmGo(){const pcs=[...document.querySelectorAll("[data-cmpc]")].filter(x=>x.checked).map(x=>x.dataset.cmpc);if(!pcs.length){toast("참가할 캐릭터를 고르세요.");return}snap();let F=[];
  if(!CM.groups)F=dgFoes();else for(const g of CM.groups){const n=Math.max(0,Math.min(20,+g.n||0));for(let i=0;i<n;i++)F.push(makeFoe(g.tier,n>1?`${g.name} ${i+1}`:g.name,{boss:g.boss,hidden:g.hidden,traits:g.trait}))}
  for(const id of S.foeQueue){const n=NPCS.find(x=>x.id===id);if(n)F.push(npcToFoe(n))}S.foeQueue=[];if(!F.length){toast("적이 없습니다.");return}
  S.ambush=false;closeModal();startCombat(pcs,F)}
function endCombatModal(){openModal(`<div class="row sp"><h2>🏁 전투 종료</h2><button class="sm" data-act="closeModal">닫기</button></div><p>쓰러진 적의 등급 경험치를 참가한 캐릭터가 각자 전액 받고, 전투 라운드만큼 시간이 흐릅니다.</p>
  <label class="chk"><input type="checkbox" id="ecAll"> 설득·잠입·협상으로 전투를 피하고 목적을 이룸 (모든 적의 경험치)</label><label class="chk"><input type="checkbox" id="ecNoLoot"> 전리품 없음</label><button class="pri big" data-act="ecGo">전투 끝내기</button>`)}
export const ACT={
 closeModal,tab:d=>{UI.tab=d.k;render();window.scrollTo(0,0)},menu:menuModal,
 newCamp:()=>{setS(blankCampaign($("newName").value.trim()||"새 캠페인"));S.playerCount=UI.newN||1;setU([]);log(`📖 캠페인 '${S.name}' 시작 (${S.ruleset}) · 플레이어 ${S.playerCount}명`,{k:"캠페인",big:true});saveNow();UI.tab="play";wzNew()},
 openSlot:d=>{if(loadSlot(d.id)){UI.tab="play";render()}},delSlot:d=>askYes("이 캠페인을 삭제할까요? 되돌릴 수 없습니다. (먼저 내보내기를 권합니다)",()=>{deleteSlot(d.id);render()}),
 import:()=>$("fileIn").click(),export:exportJSON,toTitle:()=>{saveNow();setS(null);closeModal();render()},
 theme:()=>{const r=document.documentElement;const dark=r.dataset.theme?r.dataset.theme==="dark":matchMedia("(prefers-color-scheme: dark)").matches;r.dataset.theme=dark?"light":"dark";lsSet("isekai-trpg:theme",r.dataset.theme)},
 pinSave:()=>{S.settings.pin=$("pinSet").value.trim();S.settings.gmHint=$("gmHint").checked;S.settings.playerView=$("pvOn").checked;const nm=$("campName").value.trim();if(nm)S.name=nm;closeModal();commit();toast("저장했습니다.")},
 gmToggle:()=>{const b=document.body;if(b.classList.contains("gm")){b.classList.remove("gm");UI.gmUnlocked=false;closeModal();render();return}
   const on=()=>{b.classList.add("gm");render()};if(S.settings.playerView&&S.settings.pin&&!UI.gmUnlocked){ask("GM 비밀번호","",p=>{if(p!==S.settings.pin){toast("비밀번호가 다릅니다.");return}UI.gmUnlocked=true;on()},{pw:1});return}on()},
 wzNew,wzCancel:()=>{UI.wz=null;UI.tab=S.pcs.length?"chars":"play";render()},wzPrev:()=>{UI.wz.step=Math.max(0,UI.wz.step-1);render()},wzNext:()=>{UI.wz.step++;render()},
 wzRoll:d=>{const k=+d.k;const f={};if(k===1&&$("wzRace")&&$("wzRace").value!=="")f.race=+$("wzRace").value;if(k===4){if($("wzCls")&&$("wzCls").value!=="")f.cls=+$("wzCls").value;if($("wzOrig")&&$("wzOrig").value!=="")f.orig=+$("wzOrig").value}
   wzRoll(k,Object.keys(f).length?f:null);if(k===1){UI.wz.r2=null}render()},wzFinish,
 opening:()=>{snap();S.started=true;const p=S.pcs[0];const tr=p.transfer;S.region=NODES.includes(tr.region)?tr.region:"중앙 평원";S.place=tr.wake;
   log(`🌀 오프닝 — ${dayOf(S.t)}일차 ${hm(S.t)}`,{k:"오프닝",big:true});for(const e of S.pcs)log(`   ${e.name}: ${e.transfer.how}… 눈을 뜨니 ${e.transfer.wake} (${e.transfer.region})`,{k:"오프닝"});
   logs(newDay(1),{k:"시간"});makeCard(regIncident());commit()},
 check:d=>openCheck({who:d.id,onDone:(r,ck)=>spendAct(ck)}),checkOpp:d=>openCheck({who:d.id,opp:{mode:S.foes.some(f=>f.hp>0)?"foe":"fixed",id:(S.foes.find(f=>f.hp>0)||{}).id,t:12},stat:"민첩",skill:"은신"}),checkSocial:d=>socialCheck(d.id),
 ckSkill:d=>{CK.skill=d.k;CK.stat=skBaseStat(ckEnt(),d.k)||CK.stat;renderCheck()},ckDiff:d=>{CK.diff=+d.v;ckGmSet();renderCheck()},ckDesc:d=>{CK.desc=+d.v;renderCheck()},
 ckAdv:()=>{CK.adv=!CK.adv;renderCheck()},ckDis:()=>{CK.dis=!CK.dis;renderCheck()},ckRoll:()=>{CK.manual=($("ckManual")||{}).value||"";snap();ckRoll(false)},
 ckFate:()=>{const e=ckEnt();if(e.fate<1)return;snap();e.fate--;CK.fated=true;CK.result=null;ckRoll(true)},
 ckAuto:()=>{const e=ckEnt();log(`✔ ${e.name} ${CK.label||skLabel(e,CK.skill)||CK.stat}: 굴리지 않고 성공 (GM 판단)`,{k:"판정"});closeModal();commit()},
 ckImpossible:()=>{log(`✖ ${ckEnt().name}: 그 일은 할 수 없다 (GM) — 원하면 영웅적 판정`,{k:"판정"});CK.diff=-8;CK.gmSet=true;renderCheck();saveNow()},
 ckFx:(d)=>{const t=d.t||($("ckFxTxt")||{}).value;if(!t)return;log(`   ↳ ${t}`,{k:"판정"});saveNow();toast("기록했습니다: "+t);render()},
 ckFxRoll:d=>{const D=CRITFX[CK.domain];const r=d6();const t=(d.k==="c"?D.c:D.f)[r-1];log(`   ↳ 1D6[${r}] ${t}`,{k:"판정"});saveNow();toast(t);render()},
 ckDomain:d=>{CK.domain=d.k;renderCheck()},ckTime:()=>{advance(CK.timeCost,CK.label);CK.timeCost=0;commit();renderCheck()},
 turnEnd:()=>{S.turnIdx++;const O=exploreOrder();log(`→ ${O[S.turnIdx%O.length].name}의 차례`,{k:"진행"});commit()},
 sceneEnd:()=>{snap();S.scene++;S.sceneRounds=(S.sceneRounds||0)+1;S.turnIdx=0;log(`🎬 장면 ${S.scene} 시작`,{k:"진행"});
   if(S.sceneRounds%2===0){for(const o of S.objs)if(o.st==="on")o.idle=(o.idle||0)+1;const idle=S.objs.find(o=>o.st==="on"&&o.idle>=2);if(idle)log(`[GM] ⏳ '${idle.t}' 진전 없음 2라운드 → 압박 사건을 굴리세요`,{k:"사건",gm:true});
     if(!S.objs.some(o=>o.st==="on"))S.askIncident=true}
   for(const p of S.pcs)if(p.pendingLv)log(`🆙 ${p.name} 레벨 업 가능 — 캐릭터 탭`,{k:"성장"});commit()},
 timeCost:d=>{const[n,m]=TIMECOST[+d.k];snap();if(m==="1D4h"){const h=d4();advance(h*60,`${n} 1D4[${h}]`)}else advance(m,n);commit()},
 restShort:restShortModal,srGo:()=>{snap();const m={};document.querySelectorAll("[data-hd]").forEach(x=>m[x.dataset.hd]=+x.value);shortRest(m);closeModal();S.askIncident=true;commit()},
 restLong:()=>{snap();if(longRest()){S.askIncident=!S.ambush}commit()},ambushNo:()=>{S.ambush=false;commit()},
 combatModal,cmAdd:()=>{CM.groups.push({name:"적",tier:"하급",n:1,boss:false,hidden:false,trait:""});renderCM()},cmDel:d=>{CM.groups.splice(+d.i,1);renderCM()},cmGo,
 endCombatModal,ecGo:()=>{const all=$("ecAll").checked,nl=$("ecNoLoot").checked;closeModal();endCombat({allXp:all,noLoot:nl})},
 nextTurn:()=>{snap();nextTurn();commit()},
 atkModal,atkGo:()=>{const A=curActor();const r=doAttack(A.id,num("amW"),$("amT").value,{aAdv:($("amAdv").checked?1:0)-($("amDis").checked?1:0),aMod:num("amMod"),noEvade:$("amNoEv").checked,power:$("amPow")&&$("amPow").checked,flurry:$("amFl")&&$("amFl").checked});
   if(r){closeModal();atkPopup(r)}},
 foeAtk:()=>{const A=curActor();doAttack(A.id,0,$("foeTgt").value,{})},
 counterGo:()=>{const C=S.combat;const by=byId(C.counter.by);const wi=counterWeapon(by);const r=doAttack(by.id,wi,C.counter.vs,{noEvade:true,counter:true,aAdv:C.counter.adv?1:0});foeAfter();commit();if(r)atkPopup(r)},
 fateAtk:d=>{const r=fateReroll(lastAtk(),d.l);if(!r){toast("다시 굴릴 수 없습니다 (운명 포인트 없음 또는 이미 다시 굴림).");return}closeModal();commit();atkPopup(r)},
 counterNo:()=>{log(`${byId(S.combat.counter.by).name}은(는) 반격하지 않았다`,{k:"전투"});S.combat.counter=null;foeAfter();commit()},
 castModal:d=>castModal(d.id),castGo:d=>{const ts=[...document.querySelectorAll("[data-cst]")].filter(x=>x.checked).map(x=>x.dataset.cst);const sp=spellData($("csS").value);if(!sp){toast("주문을 고르세요.");return}
   if(!ts.length&&["공격","범위","상태","자동","치유"].includes(sp.type)){toast("대상을 고르세요.");return}const o={adv:($("csAdv").checked?1:0)-($("csDis").checked?1:0),mod:num("csMod")};const r=castSpell(d.id,sp.name,ts,o);closeModal();
   if(r&&r.blocked)askYes(`${r.msg} GM 판단으로 그래도 시전할까요?`,()=>{castSpell(d.id,sp.name,ts,{...o,force:true});commit()})},
 itemModal:d=>itemModal(d.id),useItem:d=>useItem(d.id,+d.i),
 breath:()=>{const A=curActor();openCheck({who:A.id,stat:"체력",skill:"숨 고르기",diff:0,label:"숨 고르기",domain:"전투",onDone:(r,ck)=>{if(r.ok){const x=rollExpr("1D4");const v=Math.max(1,x.sum+sMod(A.stats.체력));A.hp=Math.min(A.hpMax,A.hp+v);log(`   💚 ${A.name} HP +${v} (${diceTxt(x)}${sg(sMod(A.stats.체력))}) → ${A.hp}/${A.hpMax}`,{k:"전투"})}spendAct(ck)}})},
 shove:()=>{const A=curActor();const F=S.foes.find(f=>f.hp>0);openCheck({who:A.id,stat:"힘",skill:"몸 던지기",label:"몸 던지기",domain:"전투",opp:{mode:"foe",id:F&&F.id},onDone:(r,ck)=>{spendAct(ck);if(r.ok)log(`   → 상대를 밀치거나 넘어뜨렸다`,{k:"전투"});else{A.throwFail=true;log(`   → 자세가 무너져 다음 회피 −2`,{k:"전투"})}}})},
 firstAid:()=>{const A=curActor();const tgt=S.pcs.find(p=>!p.dead&&(has(p,"빈사")||has(p,"출혈")))||A;openCheck({who:A.id,stat:"지혜",skill:"의학",diff:0,label:`${tgt.name} 응급처치`,domain:"탐색",onDone:(r,ck)=>{spendAct(ck);if(r.ok){if(rmCond(tgt,"빈사")){tgt.hp=Math.max(1,tgt.hp);log(`   💚 ${tgt.name} HP 1로 깨어났다`,{k:"전투"})}if(rmCond(tgt,"출혈"))log(`   💚 ${tgt.name} 출혈이 멎었다`,{k:"전투"})}}})},
 rage:()=>{const A=curActor();if(A.rage){A.rage=false;log(`${A.name} 격노를 멈춘다`,{k:"전투"});commit();return}snap();const T=target(A.stats.체력+clsMod(A.lv),[]);const x=d20(0);const j=judge(x.r,T.t);S.combat.bonus=0;if(j.ok)A.rage=true;
   log(`🔥 ${A.name} 격노 (체력 ${A.stats.체력} + 클래스 보정 ${clsMod(A.lv)}) ${showR(x)}/${T.t} ${j.ic}${j.ok?" → 근접 피해 +2~4, 받는 물리 피해 절반":""}`,{k:"전투"});commit()},
 useMove:()=>{S.combat.move=0;log(`${curActor().name} 이동`,{k:"전투"});commit()},useBonus:()=>ask("보조 행동 내용","",t=>{S.combat.bonus=0;log(`${curActor().name}: ${t||"보조 행동"}`,{k:"전투"});commit()}),
 useAct:()=>ask("행동 내용 (숨기, 이탈, 대화 등)","",t=>{S.combat.acts=Math.max(0,S.combat.acts-1);log(`${curActor().name}: ${t||"행동"}`,{k:"전투"});if(curActor().kind==="foe")foeAfter();commit()}),
 lootRoll:()=>{snap();loot(S.lootPrompt);S.lootPrompt=null;commit()},lootSkip:()=>{S.lootPrompt=null;commit()},
 askNo:()=>{S.askIncident=false;commit()},incReg:()=>{snap();S.askIncident=false;makeCard(regIncident());UI.tab=UI.tab==="world"?"world":"play";commit()},incGen:()=>{snap();S.askIncident=false;makeCard(genIncident());commit()},press:()=>{snap();pressure();commit()},
 cardShow:()=>{cardShow();commit()},cardDrop:()=>{log("[GM] 사건 카드를 버렸다",{gm:true});S.card=null;commit()},cardAccept:d=>{snap();cardAccept(d.id);commit()},cardDecline:()=>{snap();cardDecline();commit()},
 objProg:d=>{const o=S.objs.find(x=>x.id===d.id);o.idle=0;log(`➡ 목표 '${o.t}'에 진전이 있었다`,{k:"목표"});commit()},
 objDone:d=>{snap();resolveObj(S.objs.find(x=>x.id===d.id),d.k);S.askIncident=true;UI.tab="world";commit()},
 objFail:d=>{snap();const o=S.objs.find(x=>x.id===d.id);if(o.st==="on"){o.st="fail";log(`❌ 목표 실패: '${o.t}' → ${o.ign}`,{k:"목표",big:true})}else o.st="expired";S.askIncident=true;commit()},
 clueAdd:()=>{const t=$("clT").value.trim(),f=$("clF").value.trim()||"미분류";if(!t)return;snap();addClue(t,f,$("clTruth")?$("clTruth").value.trim():"");if(UI.clueFor){UI.clueFor.n--;if(UI.clueFor.n<=0)UI.clueFor=null}commit()},
 fac:d=>{S.fac[d.f]=Math.max(-3,Math.min(3,(S.fac[d.f]||0)+ +d.s));log(`[GM] ${d.f} 평판 → ${sg(S.fac[d.f])}`,{gm:true});commit()},
 adv:d=>{snap();let m;if(d.v==="morning")m=(Math.floor(S.t/1440)+1)*1440+6*60-S.t;else if(d.v==="custom")m=num("advMin");else m=+d.v;advance(m,d.v==="morning"?"다음 날 아침까지":"시간 경과");commit()},
 reveal:d=>{const x=S.pending.splice(+d.i,1)[0];log(`📣 드러남 (${x.name}): ${x.how}`,{k:"사건",big:true});commit()},
 placeMove:()=>{snap();const h=d4();S.place=$("placeIn").value.trim()||S.place;advance(h*60,`장소 이동 1D4[${h}]시간`);log(`📍 ${S.region} · ${S.place}`,{k:"이동"});S.askIncident=true;commit()},
 travel:()=>{snap();travel($("trTo").value,$("horse").checked);commit()},
 dgEnter:d=>enterDungeon(d.v),dgNext:nextRoom,dgFight:()=>{CM={groups:null};renderCM()},
 dgTrap:()=>{snap();trap(S.dg.grade);S.dg.pend.trap=false;commit()},dgLoot:()=>{snap();loot(S.dg.grade,S.dg.pend.loot);S.dg.pend.loot=0;commit()},
 dgPuzzle:()=>{openCheck({stat:"지능",skill:"수사",diff:GR[S.dg.grade].diff,label:"수수께끼·장치",domain:"탐색",onDone:r=>{S.dg.pend.puzzle=false;if(r.ok){S.dg.pend.loot=1;log("   🧩 풀었다! 다음 방이 유리하거나 전리품 한 번",{k:"던전"})}}})},
 dgHazard:()=>{openCheck({stat:"체력",skill:"인내",diff:GR[S.dg.grade].diff,label:"환경 위험 (붕괴·독가스·침수)",domain:"탐색",onDone:(r,ck)=>{S.dg.pend.hazard=false;if(!r.ok){const e=byId(ck.who);const x=rollExpr(GR[S.dg.grade].trap.replace(/^\d+/,m=>Math.max(1,Math.ceil(+m/2))));const res=applyDamage(e,x.sum,false);log(`   ⚠ ${e.name} 피해 ${diceTxt(x)} → HP ${e.hp}/${e.hpMax}${res.note}`,{k:"던전"})}}})},
 dgClear:clearDg,dgLeave:()=>{snap();const D=S.dg;log(`🚶 ${D.kind==="d"?DUN[D.i][0]:TOW[D.i][0]}에서 나왔다${D.kind==="t"?` (최고 ${D.best}층, 귀환문 ${S.towers[D.i]||"없음"})`:""}`,{k:"던전"});S.dg=null;S.place="입구 밖";commit()},
 npcMeet:d=>{S.npc[d.id]=Object.assign(S.npc[d.id]||{},{met:true,metAt:S.t});const n=NPCS.find(x=>x.id===d.id);log(`🤝 ${n.이름}(${n.역할||n.종류||""})을(를) 만났다`,{k:"인물"});commit()},
 npcTalk:d=>{const p=(curActor()&&curActor().kind==="pc"?curActor():exploreOrder()[S.turnIdx%Math.max(1,exploreOrder().length)]);if(!p){toast("캐릭터가 없습니다.");return}socialCheck(p.id,d.id)},
 npcFight:d=>{if(!S.foeQueue.includes(d.id))S.foeQueue.push(d.id);toast("전투 대기열에 넣었습니다. 전투 시작 때 함께 나옵니다.");commit()},
 selPc:d=>{UI.selPc=d.id;render()},lvUp:d=>{const e=byId(d.id);snap();log(lvUp(e),{k:"성장",big:true});commit()},editPc:d=>editPc(d.id),
 epSave:d=>{const e=byId(d.id);snap();e.name=$("ep_name").value.trim()||e.name;e.player=$("ep_player").value;e.background=$("ep_background").value;
   if(isGM()){const ch=[];for(const s of STATS){const v=Math.max(1,Math.min(30,num("ep_s_"+s,e.stats[s])));if(v!==e.stats[s]){ch.push(`${s} ${e.stats[s]}→${v}`);e.stats[s]=v}}
     for(const k of["hpMax","fate","gold","xp"]){const v=num("ep_"+k,e[k]);if(v!==e[k]){ch.push(`${k} ${e[k]}→${v}`);e[k]=v}}e.hp=Math.min(e.hp,e.hpMax);
     e.armor=$("ep_armor").value;e.armorGrade=+$("ep_armorGrade").value;e.shield=$("ep_shield").checked;const w=$("ep_wadd").value;if(w){e.weapons.unshift({n:w,die:WEAPONS[w][0],type:WEAPONS[w][1],grade:0});ch.push("무기 +"+w)}
     document.querySelectorAll("[data-wg]").forEach(x=>{e.weapons[+x.dataset.wg].grade=+x.value});const it=$("ep_item").value.trim();if(it){addItem(e.items,it);ch.push("소지품 +"+it)}
     if(e.lv<20&&e.xp>=XP[e.lv])e.pendingLv=true;if(ch.length)log(`[GM] ${e.name} 수정 (GM 지정): ${ch.join(", ")}`,{gm:true})}closeModal();commit()},
 wDel:d=>{const e=byId(d.id);e.weapons.splice(+d.i,1);editPc(d.id);saveNow()},skSet:d=>{const e=byId(d.id);const k=$("ep_sk").value,g=+$("ep_skg").value;let s=skObj(e,k);if(!s){s={n:k,g:0,c:0};e.skills.push(s)}s.g=g;log(`[GM] ${e.name} ${k} 등급 ${ROMAN[g]||"없음"} (GM 지정)`,{gm:true});editPc(d.id);saveNow()},
 pcDel:d=>askYes("이 캐릭터를 삭제할까요?",()=>{snap();S.pcs=S.pcs.filter(p=>p.id!==d.id);commit()}),revive:d=>{const e=byId(d.id);e.dead=false;e.hp=1;log(`[GM] 실수 정정: ${e.name} 사망 취소`,{gm:true});closeModal();commit()},
 statInfo:d=>statInfo(d.id,d.s),
 hp:d=>{const e=byId(d.id);const v=Math.abs(num("hpAmt"+d.id));if(!v)return;snap();if(+d.s<0){const r=applyDamage(e,v,false);log(`💥 ${e.name} 피해 ${r.v} → HP ${e.hp}/${e.hpMax}${r.note}`,{k:"HP"})}else{const b=e.hp;e.hp=Math.min(e.hpMax,e.hp+v);if(has(e,"빈사")){rmCond(e,"빈사");e.hp=Math.max(1,e.hp)}log(`💚 ${e.name} 회복 ${v} → HP ${b}→${e.hp}/${e.hpMax}`,{k:"HP"})}commit()},
 mana:d=>{const e=byId(d.id);const v=Math.abs(num("hpAmt"+d.id))||1;e.mana=Math.max(0,Math.min(e.manaMax,e.mana+v*(+d.s)));log(`🔷 ${e.name} 마나 ${+d.s>0?"+":"−"}${v} → ${e.mana}/${e.manaMax}`,{k:"마나"});commit()},
 condAdd:d=>{const e=byId(d.id);const n=$("condSel"+d.id).value;const go=v=>{snap();log(addCond(e,n,v)+` (${CONDS[n]})`,{k:"상태"});if(n==="빈사")e.hp=0;commit()};if(n==="저주")ask("저주 세기 (1~3)","1",x=>go(-(parseInt(x,10)||1)));else go(0)},
 condRm:d=>{const e=byId(d.id);snap();rmCond(e,d.n);log(`✅ ${e.name} ${d.n} 해제`,{k:"상태"});commit()},
 toStash:d=>{const e=byId(d.id);const it=e.items.splice(+d.i,1)[0];addItem(S.stash,it);commit()},
 give:d=>{const it=S.stash.splice(+d.i,1)[0];const e=byId($("give"+d.i).value);if(!e){S.stash.splice(+d.i,0,it);return}addItem(e.items,it);log(`🎁 ${e.name}이(가) ${it.n}을(를) 받았다`,{k:"아이템"});commit();
   if(it.base&&(WEAPONS[it.base]||ARMOR[it.base]||it.base==="방패"))askYes(`${e.name}이(가) ${it.n}을(를) 바로 장비할까요?`,()=>{if(WEAPONS[it.base])e.weapons.unshift({n:it.base,die:WEAPONS[it.base][0],type:WEAPONS[it.base][1],grade:it.grade||0});if(ARMOR[it.base]){e.armor=it.base;e.armorGrade=it.grade||0}if(it.base==="방패")e.shield=true;log(`🛡️ ${e.name} ${it.n} 장비`,{k:"아이템"});commit()})},
 identify:d=>{if(S.gold<10){toast("공동 금화가 모자랍니다.");return}const it=S.stash[+d.i];ask("감정 결과 (GM이 정한 효과·저주 여부)",it.gmFx||"",fx=>{S.gold-=10;it.magic=false;it.n+=fx?` (${fx})`:"";it.gmFx="";log(`🔎 감정 (금화 10): ${it.n}`,{k:"아이템"});commit()})},
 sell:d=>{const it=S.stash[+d.i];ask(`${it.n}의 시세 (판매가는 절반)`,"10",x=>{const v=parseInt(x,10);if(!v)return;S.stash.splice(S.stash.indexOf(it),1);S.gold+=Math.floor(v/2);log(`🪙 ${it.n} 판매 +${Math.floor(v/2)} → 공동 금화 ${S.gold}`,{k:"아이템"});commit()})},
 gold:d=>{const v=Math.abs(num("goldAmt"))*(+d.s);if(!v)return;S.gold=Math.max(0,S.gold+v);log(`🪙 공동 금화 ${v>0?"+":""}${v} → ${S.gold}`,{k:"금화"});commit()},
 buy:()=>{const e=byId($("buyWho").value);const[n,p]=PRICES[+$("buyItem").value];if(!e)return;if(e.gold<p){toast(`${e.name}의 금화가 모자랍니다.`);return}snap();e.gold=Math.round((e.gold-p)*100)/100;addItem(e.items,n);log(`🛒 ${e.name} ${n} 구입 −${p} → 금화 ${e.gold}`,{k:"상점"});advance(60,"상점에서 물건 고르기");commit()},
 undo:()=>{if(!U.length)return;const last=U.pop();setS(JSON.parse(last));log("↶ 실수 정정: 마지막 처리를 되돌렸다",{k:"정정",big:true});saveNow();render()},
 exportLog:()=>{const L=visLog().map(l=>`[${l.day}일차 ${l.hm}] ${l.txt}`).join("\n");const head=`${S.name}\n${S.ruleset} · ${new Date().toLocaleString("ko-KR")} 내보냄\n일행: ${S.pcs.map(p=>`${p.name}(${p.race} ${p.cls} Lv${p.lv})`).join(", ")}\n${"=".repeat(40)}\n\n`;
   const blob=new Blob([head+L],{type:"text/plain;charset=utf-8"});const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=`${S.name}-기록.txt`;document.body.append(a);a.click();setTimeout(()=>a.remove(),500)}
};
function spendAct(ck){if(S.combat&&!ck.spent){ck.spent=1;S.combat.acts=Math.max(0,S.combat.acts-1)}}
let ASK=null;
function ask(title,def,cb,o={}){ASK=cb;openModal(`<h2>${esc(title)}</h2><input id="askIn" ${o.pw?'type="password"':""} value="${esc(def)}"><div class="row sp"><button data-act="closeModal">취소</button><button class="pri" data-act="askOk">확인</button></div>`);setTimeout(()=>{const x=$("askIn");if(x)x.focus()},30)}
export function askYes(msg,cb){ASK=cb;openModal(`<h2>${esc(msg)}</h2><div class="row sp"><button data-act="closeModal">아니오</button><button class="pri" data-act="askOk">예</button></div>`)}

/* side effects (listeners / ACT extensions) run from app.js in a fixed order */
export function installAskKeys(){
ACT.askOk=()=>{const x=$("askIn");const v=x?x.value:true;const cb=ASK;ASK=null;closeModal();if(cb)cb(v)};
}
