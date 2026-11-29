// ui/combat-view.js — UI: 전투 화면, 행동 카드, 공격 결과 팝업.
import {atkSum, foeTargets, foeTgt} from "../engine/ai.js";
import {attacksOf, byId, condTxt, evaParts, has, helpless, hpState, speedOf} from "../engine/character.js";
import {curActor, fxSuggest, side} from "../engine/combat.js";
import {target} from "../engine/dice.js";
import {S, UI} from "../state/store.js";
import {rollPair} from "./dice-input.js";
import {esc, isGM, sel} from "./dom.js";
import {openModal} from "./modal.js";

let LAST=null;
/** 마지막 공격 결과 (운명 포인트 다시 굴림용) */
export const lastAtk=()=>LAST;
/* 운명 포인트로 다시 굴릴 수 있는 PC 굴림 버튼 (rules_core 8장): 명중k는 공격자, 회피k는 방어자 */
function fateBtns(L){const A=byId(L.A),D=byId(L.D);const labels=[...new Set((L.rolls||[]).map(x=>x.l).filter(l=>/^(명중|회피)\d+$/.test(l)))].filter(l=>!(L.fated||[]).includes(l));
  const b=labels.map(l=>{const P=/^명중/.test(l)?A:D;return P&&P.kind==="pc"&&P.fate>0?`<button class="sm" data-act="fateAtk" data-l="${l}">🎲 ${esc(P.name)} ${l.replace(/(\d+)$/," $1")} 다시 (운명 ${P.fate})</button>`:""}).join("");
  return b?`<div class="row">${b}</div>`:""}
export function atkPopup(L){if(!L||!L.res)return;LAST=L;const A=byId(L.A),D=byId(L.D);if(!A||!D)return;const gm=isGM();
  const hpT=e=>e.kind==="pc"||gm?`HP ${Math.max(0,e.hp)}/${e.hpMax}`:hpState(e);
  const blk=(L,tag)=>{const A=byId(L.A),D=byId(L.D);return L.res.map((r,i)=>{const s=atkSum(r,A,D);return`<div class="rp ${s.c}"><span class="ic">${s.ic}</span><div><b>${tag}${L.res.length>1?` ${i+1}타`:""}: ${s.t}</b>${s.s?`<span>${esc(s.s)}</span>`:""}</div></div>`}).join("")+`<p class="small">${esc(D.name)} · <b>${hpT(D)}</b>${D.hp<=0?" · 쓰러짐":""}</p>`};
  let h=`<h2>${L.counterAtk?"🔄 반격":"⚔️"} ${esc(A.name)} → ${esc(D.name)}</h2>`+blk(L,L.counterAtk?"반격":"공격");
  if(L.chain&&L.chain.res)h+=`<h2>🔄 ${esc(D.name)}의 반격!</h2>`+blk(L.chain,"반격");
  h+=fateBtns(L);
  const fum=[...L.res,...((L.chain&&L.chain.res)||[])].some(r=>r.fumble);if(fum)h+=`<div class="gmbox gm"><b>공격 대실패 사건 예시</b><ul class="small">${fxSuggest("f").map(t=>`<li>${esc(t)}</li>`).join("")}</ul></div>`;
  const all=[...L,...(L.chain||[])];
  h+=`<details><summary>주사위 자세히</summary><div class="result">${esc(all.join("\n"))}</div></details><button class="pri big" data-act="closeModal">확인</button>`;
  openModal(`<div class="rpop">${h}</div>`)}
/* --------- render --------- */
function cCard(e,i,C){const gm=isGM();const a=curActor();const cur=a&&a.id===e.id;const down=e.dead||e.hp<=0;const foe=e.kind==="foe";
  const pcTurn=a&&a.kind==="pc";const tgtSel=foe?(pcTurn&&UI.tgt===e.id):(C.ai&&C.ai.tgt===e.id&&a&&a.kind==="foe");
  const tappable=!down&&((foe&&pcTurn)||(!foe&&gm&&a&&a.kind==="foe"));
  const p=e.hpMax?Math.max(0,Math.min(100,e.hp/e.hpMax*100)):0;const st=down?(e.dead?"사망":foe?"쓰러짐":"빈사"):"";
  const hpTxt=!foe||gm?`${Math.max(0,e.hp)}/${e.hpMax}`:hpState(e);
  return`<${tappable?"button":"div"} class="cc ${foe?"foe":"pc"} ${cur?"cur":""} ${down?"down":""} ${tgtSel?"tgt":""}" ${tappable?`data-act="tapCard" data-id="${e.id}" aria-pressed="${tgtSel}" aria-label="${esc(e.name)} 대상으로 선택"`:""}>
   <span class="ccn"><span class="ord">${i+1}</span><b>${esc(e.name)}</b>${cur?'<span class="now-dot">차례</span>':""}${tgtSel?'<span class="tg-dot">🎯 대상</span>':""}</span>
   <span class="hpb ${p<30?"low":p<60?"mid":""}"><i style="width:${p}%"></i></span>
   <span class="ccs"><span class="num">HP ${hpTxt}</span><span class="muted">속도 ${speedOf(e)}</span>${foe&&gm?`<span class="muted">${e.tier}${e.boss?" 보스":""}${e.hidden?" 숨음":""}</span>`:""}${!foe&&e.manaMax?`<span class="num muted">마나 ${e.mana}/${e.manaMax}</span>`:""}</span>
   ${condTxt(e)||st?`<span class="ccc">${st?`<span class="tag bad">${st}</span>`:""}${condTxt(e)?`<span class="tag bad">${esc(condTxt(e))}</span>`:""}</span>`:""}</${tappable?"button":"div"}>`}
function pips(C){const p=(n,ic,l)=>`<span class="pip ${n?"":"off"}" title="${l}">${ic} ${l} <b>${n}</b></span>`;return p(C.acts,"⚔️","행동")+p(C.move,"🏃","이동")+p(C.bonus,"✋","보조")}
function abtn(act,ic,lbl,sub,dis,extra="",cls=""){return`<button class="ab ${cls}" data-act="${act}" ${extra} ${dis?"disabled":""}><span class="ai">${ic}</span><span class="al">${lbl}</span><span class="as">${sub}</span></button>`}
export function combatHtml(){const C=S.combat;const a=curActor();const gm=isGM();
  const ents=C.order.map((o,i)=>({e:byId(o.id),i})).filter(x=>x.e&&!(x.e.kind==="foe"&&x.e.hidden&&!gm));
  const fl=S.foes.filter(f=>f.hp>0).length,pl=foeTargets().length;const over=!fl||!pl;
  let h=`<section class="cbx">`;
  /* turn banner */
  if(a){const pc=a.kind==="pc";const out=helpless(a)||a.dead;
    h+=`<div class="tb ${pc?"pc":"foe"}" role="status" aria-live="polite"><div class="tbl"><span class="tbr">라운드 ${C.round} · ${C.cur+1}/${C.order.length}번째</span><span class="tbn">${pc?"🧑":"👹"} ${esc(a.name)}의 차례</span></div><div class="pips">${out?'<span class="pip off">행동 불가</span>':pips(C)}</div></div>`}
  if(over)h+=`<div class="endb"><b>🏁 ${!fl?"적이 모두 쓰러졌습니다!":"일행이 모두 쓰러졌습니다…"}</b><button class="pri big" data-act="endCombatModal">전투 종료</button></div>`;
  /* counter prompt (PC·적 모두 반격 여부를 고른다; 설정 autoFoeCounter면 적은 즉시) */
  if(C.counter){const by=byId(C.counter.by),vs=byId(C.counter.vs);
    h+=`<div class="cpr"><b>🔄 ${by.kind==="foe"?"GM: ":""}${esc(by.name)}, 반격할 수 있어요!</b>${by.kind==="foe"?'<p class="small">적의 반격 여부는 GM이 정합니다 (규칙: 원하지 않으면 반격하지 않아도 된다).</p>':""}<p class="small">${esc(vs.name)}의 근접 공격을 피했습니다. ${esc(vs.name)}의 차례는 끝나고, 지금 바로 공격합니다 (상대는 회피 못 함${C.counter.adv?" · 유리":""}).</p>${rollPair("counterGo","","반격 굴리기")}<button data-act="counterNo">반격 안 함</button></div>`}
  /* enemy turn */
  if(a&&a.kind==="foe"&&!over&&!C.counter){const D=foeTgt();
    if(D){const ep=evaParts(D);const eT=target(ep.base,ep.parts).t;
      h+=`<div class="fturn"><p class="ftl">👹 <b>${esc(a.name)}</b>이(가) <b class="pcn">${esc(D.name)}</b>을(를) 공격합니다!${attacksOf(a)>1?` <span class="tag bad">${attacksOf(a)}회 공격</span>`:""}</p>
       <p class="small muted">${gm?`공격 목표 ${a.atk} · 피해 ${esc(a.dmg)} · `:""}${esc(D.name)}의 회피 목표 <b>${eT}</b> 이하${D.kind==="pc"?" · 근접 공격을 피하면 반격!":""}</p>
       <div class="row"><label class="grow">대상 (제안: ${esc(D.name)})${sel("foeTgtSel",foeTargets().map(t=>[t.id,`${t.name} HP ${t.hp}/${t.hpMax}`]),D.id)}</label></div>
       ${rollPair("foeGo",'data-m="roll"',`공격 실행 · ${esc(D.name)} 회피는 앱이 굴림`)}
       <div class="gmbox gm"><span class="small">대상 바꾸기: 아래 캐릭터 카드를 누르세요.${a.traits?` 특성: ${esc(a.traits)}`:""}</span><div class="row"><button class="sm gmb" data-act="foeGo" data-m="noev">회피 없이 공격</button><button class="sm gmb" data-act="useAct">다른 행동</button><button class="sm gmb" data-act="nextTurn">차례 넘기기</button></div></div></div>`}
    else h+=`<div class="fturn"><p>공격할 대상이 없습니다.</p><button class="pri" data-act="nextTurn">차례 넘기기 →</button></div>`}
  /* cards */
  const cards=k=>ents.filter(x=>side(x.e)===k).map(x=>cCard(x.e,x.i,C)).join("");
  const pcTurn=a&&a.kind==="pc";
  h+=`<h3 class="ch">👹 적 ${pcTurn&&!over?'<span class="hint">· 카드를 눌러 공격 대상 선택</span>':""}</h3><div class="cgrid">${cards("foe")}</div><h3 class="ch">🧑 일행</h3><div class="cgrid">${cards("pc")}</div>`;
  /* player actions */
  if(pcTurn){const out=helpless(a)||a.dead;const noA=!C.acts||!!C.counter;const sp=a.manaMax||a.cantrips.length;
    if(UI.tgt&&!S.foes.some(f=>f.id===UI.tgt&&f.hp>0))UI.tgt=null;const tg=UI.tgt&&byId(UI.tgt);
    const why=out?`행동할 수 없습니다 (${has(a,"빈사")?"빈사":has(a,"기절")?"기절":"쓰러짐"}) — 턴 종료를 누르세요`:C.counter?"반격을 먼저 처리하세요":!C.acts?"이번 차례 행동을 모두 썼어요 → 턴 종료":"";
    h+=`<div class="abar">${why?`<p class="why">ℹ️ ${why}</p>`:""}<div class="agrid">
     ${abtn("atkModal","⚔️","공격",tg?`🎯 ${esc(tg.name)}`:`${attacksOf(a)}회 · 행동 1`,noA||out||!fl,"","main")}
     ${abtn("castModal","✨","주문",sp?(a.manaMax?`마나 ${a.mana}`:"소주문"):"주문 없음",noA||out||!sp,`data-id="${a.id}"`)}
     ${abtn("itemModal","🎒","아이템","행동 1",noA||out,`data-id="${a.id}"`)}
     ${abtn("toggleMore","🏃","이동·기타",UI.more?"닫기 ▲":"더 보기 ▼",out,`aria-expanded="${!!UI.more}"`)}
     ${abtn("nextTurn","⏭️","턴 종료",noA||out?"다음 차례로":"행동 남음",!!C.counter,"",noA||out?"go":"")}</div>
     ${UI.more&&!out?`<div class="more"><button data-act="useMove" ${C.move?"":"disabled"}>🏃 이동</button><button data-act="useBonus" ${C.bonus?"":"disabled"}>✋ 보조 행동</button>${a.cls==="바바리안"?`<button data-act="rage" ${C.bonus?"":"disabled"}>🔥 ${a.rage?"격노 중":"격노 (보조)"}</button>`:""}<button data-act="check" data-id="${a.id}" ${noA?"disabled":""}>🎲 스킬·판정</button><button data-act="breath" ${noA?"disabled":""}>💨 숨 고르기</button><button data-act="shove" ${noA?"disabled":""}>🤼 몸 던지기</button><button data-act="firstAid" ${noA?"disabled":""}>🩹 응급처치</button><button data-act="useAct" ${noA?"disabled":""}>💬 기타 행동</button></div><p class="muted small">이동·보조는 행동과 따로 1회씩. 나머지는 행동 1을 씁니다.</p>`:""}</div>`}
  h+=`<div class="row gm" style="justify-content:flex-end"><button class="sm gmb" data-act="endCombatModal">GM: 전투 종료</button></div>`;
  return h+`</section>`}
