// ui/render.js — UI: 메인 화면 렌더링, 진행 탭, 기록 목록.
import {TIMECOST} from "../data/rules.js";
import {pcount} from "../engine/ai.js";
import {condTxt, exploreOrder, livePcs, todayEv} from "../engine/character.js";
import {clockTxt, dayOf, dur, hm, isNight, todOf} from "../engine/time.js";
import {S, UI, slots} from "../state/store.js";
import {combatHtml} from "./combat-view.js";
import {rollPair} from "./dice-input.js";
import {$, esc, isGM} from "./dom.js";
import {M} from "./modal.js";
import {charsHtml} from "./sheets.js";
import {dunHtml, logHtml, npcHtml, worldHtml} from "./tabs.js";
import {renderWizard} from "./wizard.js";

/* ================= RENDER ================= */
const TABS=[["play","진행"],["chars","캐릭터"],["world","세계"],["dun","던전"],["npc","인물"],["log","기록"]];
/* optional wrapper installed by ui/fx (roll popup); called as hook(base, args) */
let renderHook=null;
export function setRenderHook(f){renderHook=f}
export function render(){return renderHook?renderHook(renderBase,arguments):renderBase()}
function renderBase(){const app=$("app");if(!S||!S.settings||!S.settings.playerView)document.body.classList.add("gm");if(!S){app.innerHTML=titleHtml();return}
  document.title=`${S.name} · 이세계 TRPG`;
  let h=`<div class="top"><div class="bar1"><div class="grow"><h1>${esc(S.name)}</h1><div class="clock">${esc(clockTxt())} · ${esc(S.region)} · ${esc(S.place||"")}${todayEv()?" · "+esc(todayEv().name):""} <span id="saveSt">자동 저장됨</span></div></div>
   ${isGM()?`<span class="gmtag">GM</span>`:""}${S.settings.playerView?`<button class="sm ${isGM()?"gmb":""}" data-act="gmToggle">${isGM()?"플레이어 화면으로":"GM 모드"}</button>`:""}<button class="sm" data-act="menu" aria-label="메뉴">☰ 저장</button></div>
   <nav class="tabs">${TABS.map(([k,n])=>`<button data-act="tab" data-k="${k}" aria-selected="${UI.tab===k||(k==="chars"&&UI.tab==="create")}">${n}${k==="play"&&S.combat?" ⚔️":""}</button>`).join("")}</nav></div><main>`;
  const T={play:playHtml,chars:charsHtml,create:renderWizard,world:worldHtml,dun:dunHtml,npc:npcHtml,log:logHtml}[UI.tab]||playHtml;
  try{h+=T()}catch(err){h+=`<div class="panel"><p class="warn">화면 오류: ${esc(err.message)}</p></div>`;console.error(err)}
  app.innerHTML=h+`</main>`;if(M.update&&!$("modal").hidden)M.update()}
function titleHtml(){const L=slots();return`<div class="title"><div><h1>이세계 TRPG</h1><p class="muted">사람 GM 한 명과 플레이어 1~5명이 한 화면에서 함께하는 게임. 주사위·계산·표·기록은 프로그램이 맡습니다. 인터넷 없이 이 파일 하나로 돌아갑니다.</p></div>
  <div class="panel"><h2>새 캠페인</h2><input id="newName" placeholder="캠페인 이름 (예: 붉은 달의 전이자들)"><div><h3>몇 명이서 플레이하나요? (GM 제외)</h3><div class="seg pcount" role="radiogroup" aria-label="플레이어 수">${[1,2,3,4,5].map(n=>`<button role="radio" data-act="pickN" data-n="${n}" aria-checked="${(UI.newN||1)===n}">${n}명</button>`).join("")}</div><p class="muted small">플레이어마다 캐릭터를 차례로 만듭니다. 나중에 GM이 플레이어를 더 추가할 수 있어요.</p></div><button class="pri big" data-act="newCamp">시작 → 플레이어 1 캐릭터 만들기</button></div>
  <div class="panel"><h2>저장된 캠페인</h2>${L.length?L.map(x=>`<div class="slot"><div class="grow"><b>${esc(x.name)}</b><div class="muted small">${x.day}일차 · ${esc(x.pcs||"캐릭터 없음")} · ${new Date(x.updated).toLocaleString("ko-KR")}</div></div><button class="pri sm" data-act="openSlot" data-id="${x.id}">이어 하기</button><button class="sm" data-act="delSlot" data-id="${x.id}">삭제</button></div>`).join(""):'<p class="muted">아직 없습니다.</p>'}
  <button data-act="import">📂 캠페인 파일 불러오기 (.json)</button></div></div>`}
export function bar(v,max,cls=""){const p=max?Math.max(0,Math.min(100,v/max*100)):0;return`<div class="meter ${cls} ${p<30&&cls!=="mana"?"low":""}"><i style="width:${p}%"></i></div>`}
function pcMini(p){return`<div class="sub"><div class="row sp"><b>${esc(p.name)}</b><span class="muted small">${esc(p.player||"")} · ${esc(p.cls)} Lv${p.lv}</span></div>
  <div class="row small"><span class="num">HP ${p.hp}/${p.hpMax}</span>${p.manaMax?`<span class="num">마나 ${p.mana}/${p.manaMax}</span>`:""}<span class="num">운명 ${p.fate}</span>${p.dead?'<span class="tag bad">사망</span>':""}${condTxt(p)?`<span class="tag bad">${esc(condTxt(p))}</span>`:""}${p.pendingLv?'<span class="tag ok">레벨 업!</span>':""}</div>${bar(p.hp,p.hpMax)}${p.manaMax?bar(p.mana,p.manaMax,"mana"):""}</div>`}
function playHtml(){let h="";const P=livePcs();
  if(!S.pcs.length)return`<section class="panel hl"><h2>환영합니다</h2><p>먼저 플레이어마다 캐릭터를 만듭니다. 성별, 종족, 능력치, 외모, 출신, 클래스, 이세계 전이까지 모두 주사위로 정해집니다.</p><button class="pri big" data-act="wzNew">🧬 캐릭터 만들기</button></section>`;
  if(!S.started)h+=`<section class="panel hl"><h2>오프닝 준비</h2><p class="muted">캐릭터가 모두 준비되면 모험을 시작합니다. 첫 캐릭터가 깨어난 곳에서 이야기가 열리고, 1일차 월드 이벤트와 첫 사건이 굴려집니다.</p><div class="row">${S.pcs.map(p=>`<span class="tag">${esc(p.name)} · ${esc(p.race)} ${esc(p.cls)}</span>`).join("")}</div><p class="small"><b>준비된 캐릭터 ${S.pcs.length}/${pcount()}명</b>${S.pcs.length<pcount()?` · <span class="warn">플레이어 ${S.pcs.length+1}의 캐릭터가 아직 없습니다</span>`:""}</p><div class="row">${S.pcs.length<pcount()?`<button class="pri" data-act="wzNew">🧬 플레이어 ${S.pcs.length+1} 캐릭터 만들기</button>`:""}<button data-act="addPlayer">+ 플레이어 추가</button><button class="pri big" data-act="opening">🌀 모험 시작</button></div></section>`;
  if(S.card)h+=cardHtml();
  if(S.lootPrompt)h+=`<section class="panel hl"><div class="row sp"><h2>💰 전리품</h2><span class="tag">${esc(S.lootPrompt)} 등급</span></div><div class="row">${rollPair("lootRoll","","전리품 굴리기")}<button data-act="lootSkip">건너뛰기</button></div></section>`;
  if(S.askIncident&&!S.card)h+=`<section class="panel gm"><div class="row sp"><b>GM: 새 사건을 만들까요?</b><div class="row"><button class="sm gmb" data-act="incReg">지역 사건표</button><button class="sm gmb" data-act="incGen">생성기</button><button class="sm" data-act="askNo">아니오</button></div></div></section>`;
  if(S.ambush)h+=`<section class="panel hl"><b>⚠ 습격!</b> <button class="pri" data-act="combatModal">전투 준비</button> <button class="sm" data-act="ambushNo">닫기</button></section>`;
  h+=`<div class="cols"><div style="display:grid;gap:12px;align-content:start">`;
  h+=S.combat?combatHtml():exploreHtml();
  if(!S.combat)h+=`<section class="panel"><h3>일행</h3><div style="display:grid;gap:6px">${S.pcs.map(pcMini).join("")}</div>${S.gold||S.stash.length?`<p class="muted small">공동 금화 ${S.gold} · 일행 짐 ${S.stash.length}개</p>`:""}</section>`;
  h+=`</div>`;
  h+=`<section class="panel"><div class="row sp"><h3>최근 기록</h3><button class="sm" data-act="tab" data-k="log">전체 기록</button></div>${logList(visLog().slice(-40).reverse())}</section></div>`;return h}
function exploreHtml(){const O=exploreOrder();if(!O.length)return`<section class="panel"><p>살아 있는 캐릭터가 없습니다.</p><button class="pri" data-act="wzNew">새 캐릭터</button></section>`;
  const i=S.turnIdx%O.length;const e=O[i];const dg=S.dg;
  return`<section class="panel hl"><div class="row sp"><h2>장면 ${S.scene} · 지금 차례</h2><span class="muted small">${esc(todOf(S.t))}${isNight()?" · 밤 보정":""}</span></div>
   <div class="now"><b style="font-size:1.1rem">${esc(e.name)}</b> <span class="muted">${esc(e.player||"")}</span><div class="muted small">순서: ${O.map((p,k)=>k===i?`<b>${esc(p.name)}</b>`:esc(p.name)).join(" → ")}</div></div>
   <p class="muted small">하려는 일을 말하고 GM이 판정을 정합니다. 결과가 뻔한 일은 굴리지 않습니다.</p>
   <div class="row"><button class="pri" data-act="check" data-id="${e.id}">🎲 판정</button><button data-act="checkOpp" data-id="${e.id}">⚖️ 대항</button><button data-act="checkSocial" data-id="${e.id}">💬 사교</button>${e.manaMax||e.cantrips.length?`<button data-act="castModal" data-id="${e.id}">✨ 주문</button>`:""}<button data-act="itemModal" data-id="${e.id}">🎒 아이템</button></div>
   <div class="row"><button data-act="turnEnd">차례 끝 →</button><button data-act="sceneEnd">장면 끝</button><button class="pri" data-act="combatModal">⚔️ 전투 시작</button></div>
   <details><summary>시간 · 휴식</summary><div class="row" style="margin-top:8px">${TIMECOST.map(([n,m],k)=>`<button class="sm" data-act="timeCost" data-k="${k}">${n}${typeof m==="number"?` ${dur(m)}`:""}</button>`).join("")}</div>
   <div class="row" style="margin-top:6px"><button class="sm" data-act="restShort">🏕️ 짧은 휴식</button><button class="sm" data-act="restLong">🛌 긴 휴식${S.lastLongDay===dayOf(S.t)?" (오늘 함)":""}</button>${dg?`<button class="sm" data-act="tab" data-k="dun">던전으로</button>`:""}</div></details></section>`}
export function cardHtml(){const c=S.card;const gm=isGM();if(!c.shown&&!gm)return"";
  let h=`<section class="panel hl"><div class="row sp"><h2>📜 ${esc(c.title)}</h2><span class="tag">${esc(c.src)}</span></div><div class="kv"><b>계기</b><span>${esc(c.trig)}</span><b>목표</b><span>${esc(c.goal)}</span><b>시한</b><span>${esc(c.dlTxt)}${c.dl!=null?` (${dayOf(c.dl)}일차 ${hm(c.dl)})`:""}</span><b>무시하면</b><span>${esc(c.ign)}</span><b>보상</b><span>${esc(c.rew)}</span></div>`;
  h+=`<div class="gmbox gm"><span class="small">굴림: ${esc(c.raw)}${c.fac?` · 얽힌 세력: ${esc(c.fac)}`:""}${c.npc?` · 추천 인물: ${esc(c.npc.txt)}`:""}${c.who?` · 인물·장소: ${esc(c.who)}`:""}</span>${c.twist?`<span><b>반전 [${c.twNo}]:</b> ${esc(c.twist)}${c.twHidden?" (숨김)":""}</span>`:""}</div>`;
  const act=S.objs.filter(o=>o.st==="on");
  if(!c.shown)h+=`<div class="row gm"><button class="pri gmb" data-act="cardShow">일행 앞에 장면으로 보이기</button><button class="sm" data-act="cardDrop">버리기</button></div>`;
  else h+=`<div class="row">${act.length<3?`<button class="pri" data-act="cardAccept">🎯 받아들인다 (목표로)</button>`:`<span class="warn">목표가 이미 3개 — 하나를 포기하고 받기:</span>${act.map(o=>`<button class="sm" data-act="cardAccept" data-id="${o.id}">'${esc(o.t)}' 포기</button>`).join("")}`}<button data-act="cardDecline">거절한다</button></div>`;
  return h+`</section>`}
export function visLog(){return S.log.filter(l=>l.vis==="all"||isGM())}
export function logList(L){if(!L.length)return'<p class="muted">아직 기록이 없습니다.</p>';return`<ul class="log">${L.map(l=>`<li class="${l.vis==="gm"?"gm":""} ${l.big?"big":""}"><span class="lt">${l.day}일 ${l.hm}</span>${esc(l.txt)}</li>`).join("")}</ul>`}
