// ui/tabs.js — UI: 세계·던전·인물·기록 탭.
import {STATS} from "../data/base.js";
import {GR} from "../data/classes.js";
import {NPCS} from "../data/npcs.js";
import {ATT} from "../data/rules.js";
import {DUN, ENV, NODES, TOW, TOWERS7} from "../data/world.js";
import {clockTxt, dayOf, dur, hm} from "../engine/time.js";
import {sg} from "../engine/util.js";
import {attFromRep, path, realmOf} from "../engine/world.js";
import {S, U, UI} from "../state/store.js";
import {rollPair} from "./dice-input.js";
import {esc, isGM, sel} from "./dom.js";
import {cardHtml, logList, visLog} from "./render.js";

/* ---------- world tab ---------- */
export function worldHtml(){const gm=isGM();const ev=S.ev&&S.ev.day===dayOf(S.t)?S.ev:null;const realm=realmOf(S.region);
  let h=`<div class="cols"><div style="display:grid;gap:12px;align-content:start"><section class="panel"><div class="row sp"><h2>🕰️ ${esc(clockTxt())}</h2><span class="muted small">장면 ${S.scene}</span></div>
   ${ev?(ev.pub==="비공개"?`<p class="gm">오늘(비공개): <b>${esc(ev.name)}</b> · ${esc(ev.eff)}</p><p class="muted">오늘은 겉보기에 조용한 하루다.</p>`:`<p>오늘: <b>${esc(ev.name)}</b> · ${esc(ev.eff)}</p>`):'<p class="muted">오늘의 월드 이벤트는 날짜가 바뀔 때 굴립니다.</p>'}
   <div class="row">${[[10,"+10분"],[60,"+1시간"],[240,"+4시간"],["morning","다음 날 아침"]].map(([v,l])=>`<button class="sm" data-act="adv" data-v="${v}">${l}</button>`).join("")}<input id="advMin" inputmode="numeric" style="width:90px" placeholder="분"><button class="sm" data-act="adv" data-v="custom">진행</button></div>
   <div class="row"><button class="sm" data-act="restShort">🏕️ 짧은 휴식</button><button class="sm" data-act="restLong">🛌 긴 휴식</button></div>
   <div class="gmbox gm"><b class="small">대기 중인 비공개 이벤트</b>${S.pending.length?S.pending.map((x,i)=>`<div class="row sp small"><span>${esc(x.name)} — ${x.at!=null?`${dayOf(x.at)}일차 ${hm(x.at)} 드러남`:"단서로 밝혀질 때"} · ${esc(x.how)}</span><button class="sm" data-act="reveal" data-i="${i}">지금 공개</button></div>`).join(""):'<span class="muted small">없음</span>'}${S.seal?`<span class="small">봉인 균열 ${S.seal}회</span>`:""}</div></section>`;
  h+=`<section class="panel"><h2>📍 ${esc(realm)} · ${esc(S.region)}</h2><p class="muted small">${esc(S.place||"")}${ENV[realm]?" · "+esc(ENV[realm]):""}</p>
   <div class="row end"><label class="grow">같은 지역 안 장소로<input id="placeIn" placeholder="예: 여관 '황금 보리'"></label><button data-act="placeMove">이동 (1D4시간)</button></div>
   <div class="row end"><label class="grow">다른 지역으로 여행${sel("trTo",NODES.filter(n=>n!==S.region).map(n=>{const p=path(S.region,n);return[n,`${n}${p?` (${p.days}일)`:" (통로 닫힘)"}`]}),"")}</label><label class="chk"><input type="checkbox" id="horse"> 말 (절반)</label><button class="pri" data-act="travel">여행</button></div>
   <label class="chk gm"><input type="checkbox" id="portal" ${S.portal?"checked":""}> 천계·마계 통로 열림 (GM)</label></section>`;
  h+=`<section class="panel"><div class="row sp"><h2>🎯 목표 (${S.objs.filter(o=>o.st==="on").length}/3)</h2></div>${objsHtml()}
   <div class="row gm"><button class="gmb" data-act="incReg">지역 사건표 (1D6)</button><button class="gmb" data-act="incGen">사건 생성기</button><button class="gmb" data-act="press">압박 사건 (1D6)</button></div></section></div>`;
  h+=`<div style="display:grid;gap:12px;align-content:start">${S.card?cardHtml():""}<section class="panel"><h2>🔍 단서</h2>${cluesHtml()}
   <div class="row end"><label class="grow">단서<input id="clT" value="${esc(UI.clueFor?UI.clueFor.obj+"의 실마리":"")}"></label><label class="grow">줄기<input id="clF" list="flows" value="${esc(UI.clueFor?UI.clueFor.obj:"")}"></label></div><datalist id="flows">${[...new Set(S.clues.map(c=>c.f))].map(f=>`<option value="${esc(f)}">`).join("")}</datalist>
   <label class="gm">진실 (GM 전용)<input id="clTruth"></label><button data-act="clueAdd">단서 기록${UI.clueFor&&UI.clueFor.n>1?` (이 목표는 ${UI.clueFor.n}개)`:""}</button></section>
   <section class="panel"><h2>세력 평판</h2><table>${Object.entries(S.fac).map(([f,v])=>`<tr><td>${esc(f)}</td><td class="num">${sg(v)}</td><td class="gm"><button class="sm" data-act="fac" data-f="${esc(f)}" data-s="-1">−</button> <button class="sm" data-act="fac" data-f="${esc(f)}" data-s="1">+</button></td></tr>`).join("")}</table></section>
   <section class="panel gm"><h2>GM 비밀 노트</h2><textarea id="gmNotes" rows="6">${esc(S.gmNotes)}</textarea></section></div></div>`;return h}
function objsHtml(){const V=S.objs.filter(o=>o.st==="on"||o.st==="late");if(!V.length)return'<p class="muted">진행 중인 목표가 없습니다.</p>';
  return V.map(o=>{const left=o.dl!=null?(o.st==="on"?`남은 ${dur(o.dl-S.t)} (${dayOf(o.dl)}일차 ${hm(o.dl)})`:"시한 지남"):o.dlTxt;
    return`<div class="card ${o.st==="late"?"late":""}"><div class="row sp"><b>${o.st==="late"?"⚠️ ":""}${esc(o.t)}</b><span class="tag ${o.st==="late"?"bad":""}">${esc(left)}</span></div><div class="small">${esc(o.goal)}</div><div class="small muted">무시하면: ${esc(o.ign)} · 보상: ${esc(o.rew||"-")} · 진전 없음 ${o.idle||0}라운드</div>
    ${o.twist?`<div class="small gm" style="color:var(--gmc)">반전: ${esc(o.twist)}</div>`:""}<div class="row">${o.st==="on"?`<button class="sm" data-act="objProg" data-id="${o.id}">진전 있음</button>`:""}<button class="sm pri" data-act="objDone" data-id="${o.id}" data-k="소">해결 (소 100)</button><button class="sm" data-act="objDone" data-id="${o.id}" data-k="중">중 400</button><button class="sm" data-act="objDone" data-id="${o.id}" data-k="대">대 1,500</button><button class="sm" data-act="objFail" data-id="${o.id}">${o.st==="late"?"정리":"포기"}</button></div></div>`}).join("")}
function cluesHtml(){if(!S.clues.length)return'<p class="muted">아직 찾은 단서가 없습니다.</p>';const fl={};S.clues.forEach(c=>fl[c.f]=(fl[c.f]||0)+1);
  return`<ul class="log">${S.clues.slice().reverse().map(c=>`<li><b>${esc(c.t)}</b> · ${esc(c.f)} ${fl[c.f]}/3 · ${c.day}일차${c.truth?`<span class="gm" style="color:var(--gmc)"> · 진실: ${esc(c.truth)}</span>`:""}</li>`).join("")}</ul>`}
/* ---------- dungeon tab ---------- */
export function dunHtml(){const D=S.dg;let h="";
  if(D){const isD=D.kind==="d";const N=isD?DUN[D.i]:TOW[D.i];const p=D.pend||{};
    h+=`<section class="panel hl"><div class="row sp"><h2>${isD?"🏚️":"🗼"} ${esc(N[0])}</h2><span class="tag">${esc(D.grade)} · 난이도 ${GR[D.grade].diff}</span></div>
     <p class="muted small">${isD?`방 ${D.room}/${D.total} · 주된 적 ${esc(N[4])}`:`${D.floor}층 / ${N[2]}층 · 귀환문 ${S.towers[D.i]||"없음"} · ${esc(N[5])}`}</p>
     <div class="rooms">${D.rooms.map((r,i)=>`<span class="${i===D.rooms.length-1?"cur":""}">${r.n}${isD?"":"층"} ${esc(r.type)}</span>`).join("")}${isD?Array.from({length:Math.max(0,D.total-D.room)},(_,i)=>`<span class="todo">${D.room+i+1}${D.room+i+1===D.total?" 보스":""}</span>`).join(""):""}</div>`;
    const acts=[];if(p.type==="boss"||p.type==="전투"||p.type==="정예")acts.push(`<button class="pri" data-act="dgFight">⚔️ ${p.type==="boss"?"보스전":"전투"} 시작</button>`);
    if(p.trap)acts.push(`<button class="pri" data-act="dgTrap">🪤 함정 처리</button>`);if(p.loot)acts.push(rollPair("dgLoot","",`💰 전리품 ${p.loot>1?"×2":""}`));
    if(p.puzzle)acts.push(`<button data-act="dgPuzzle">🧩 수수께끼 (지능)</button>`);if(p.hazard)acts.push(`<button data-act="dgHazard">⚠ 환경 위험 판정</button>`);
    if(p.type==="빈 방"||p.type==="휴식 층")acts.push(`<button data-act="restShort">🏕️ 짧은 휴식</button>`);
    h+=`<div class="row">${acts.join("")}</div><div class="row"><button class="big" data-act="dgNext" ${(isD&&D.room>=D.total)||S.combat?"disabled":""}>${isD?"다음 방으로 →":"다음 층으로 ↑"}</button>${(isD&&D.room>=D.total)||(!isD&&D.floor%10===0&&D.floor>0)||(!isD&&D.floor>=N[2])?`<button class="pri" data-act="dgClear">🏆 ${isD?"공략 완료":D.floor>=N[2]?"탑 정복":"보스층 돌파 (귀환문)"}</button>`:""}<button data-act="dgLeave">${isD?"던전에서 나가기":"귀환문으로 1층 입구로"}</button></div>
     <p class="gm small" style="color:var(--gmc)">${isD?`보스 ${esc(N[5])} · 고유 보물 ${esc(N[6])} · 고유 사건 ${esc(N[7])}`:`정상 보상 ${esc(N[6])}`}</p></section>`}
  h+=`<section class="panel"><h2>던전 ${DUN.length}곳</h2><div class="scroll"><table><tr><th>이름</th><th>지역</th><th>등급</th><th></th></tr>${DUN.map((x,i)=>`<tr><td>${esc(x[0])}<div class="muted small">${esc(x[4])}</div></td><td class="small">${esc(x[1])}</td><td class="small">${x[2]} Lv${x[3]}</td><td>${S.cleared.includes("d"+i)?'<span class="tag ok">공략</span>':`<button class="sm" data-act="dgEnter" data-v="d${i}" ${D?"disabled":""}>입장</button>`}${S.known[i]!=null?`<div class="muted small">${S.known[i]}일차 발견</div>`:""}</td></tr>`).join("")}</table></div></section>
   <section class="panel"><h2>탑 ${TOW.length}곳</h2><div class="scroll"><table><tr><th>이름</th><th>지역</th><th>층·레벨</th><th></th></tr>${TOW.map((x,i)=>`<tr><td>${esc(x[0])}<div class="muted small">${esc(x[5])}</div></td><td class="small">${esc(x[1])}</td><td class="small">${x[2]}층 Lv${x[3]}~${x[4]}${S.towers[i]?` · 귀환문 ${S.towers[i]}`:""}</td><td><button class="sm" data-act="dgEnter" data-v="t${i}" ${D?"disabled":""}>입장</button></td></tr>`).join("")}</table></div><p class="muted small">마탑 7곳: ${TOWERS7.join(", ")}</p></section>`;return h}
/* ---------- NPC tab ---------- */
export function npcHtml(){const q=UI.npcQ.trim().toLowerCase();const hit=q?NPCS.filter(n=>JSON.stringify(n).toLowerCase().includes(q)).slice(0,30):NPCS.filter(n=>S.npc[n.id]&&S.npc[n.id].met).slice(0,30);
  let h=`<section class="panel"><h2>인물 ${NPCS.length}명</h2><input id="npcQ" value="${esc(UI.npcQ)}" placeholder="번호·이름·역할·거점·소속 (예: H-041, 왕도, 고블린)"><p class="muted small">${q?`${hit.length}명${hit.length===30?" 이상":""}`:"만난 인물이 여기에 보입니다. 검색해 찾으세요."}</p></section>`;
  h+=hit.map(n=>{const st=S.npc[n.id]||{};const att=st.att||attFromRep(st.rep||0);return`<section class="panel"><div class="row sp"><b>${esc(n.id)} ${esc(n.이름)}</b><span class="tag">${esc(att)}</span></div>
   <p class="small">${esc(n["종족·성별"]||n.종류||"")} · ${esc(n.역할||n.등급||"")}${n.거점?" · "+esc(n.거점):""}${n["주로 나타나는 곳"]?" · "+esc(n["주로 나타나는 곳"]):""} · <span class="muted">${esc(n.sec)}</span></p><p class="small">${esc(n.특징)}</p>
   <div class="gmbox gm"><span class="small num">${STATS.map(s=>s+" "+(n[s]||"-")).join(" · ")}</span><span class="small">${n.Lv?"Lv "+esc(n.Lv)+" · ":""}HP ${esc(n.HP)} · 공격 ${esc(n["공격 목표"])} · 회피 ${esc(n["회피 목표"])} · ${esc(n["무기·피해"]||n["공격 방식·피해"]||"")} · 감소 ${esc(n["피해 감소"])}${n.스킬?" · "+esc(n.스킬):""} · ${esc(n.특수)}</span>
    <div class="row end"><label style="width:120px">태도${sel("att_"+n.id,ATT.map(a=>[a,a]),att)}</label><label style="width:100px">평판${sel("rep_"+n.id,[-3,-2,-1,0,1,2,3].map(v=>[v,sg(v)]),st.rep||0)}</label></div>
    <label>비밀 · 정체 · 드러나는 조건 (GM 전용)<textarea data-npcsec="${n.id}" rows="2">${esc(st.secret||"")}</textarea></label></div>
   <div class="row"><button class="sm" data-act="npcMeet" data-id="${n.id}">${st.met?"만남 기록됨":"만남 기록"}</button><button class="sm" data-act="npcTalk" data-id="${n.id}">💬 사교 판정</button><button class="sm gm" data-act="npcFight" data-id="${n.id}">⚔️ 전투 대기열에</button></div></section>`}).join("");return h}
/* ---------- log tab ---------- */
export function logHtml(){const q=UI.logQ.trim();const L=visLog().filter(l=>!q||l.txt.includes(q)||(l.who||"").includes(q));
  return`<section class="panel"><div class="row sp"><h2>게임 기록 (${L.length})</h2><div class="row"><button class="sm" data-act="exportLog">📄 읽기용 문서로 내보내기</button><button class="sm gmb gm" data-act="undo" ${U.length?"":"disabled"}>↶ 실수 정정 (되돌리기)</button></div></div>
   <input id="logQ" value="${esc(UI.logQ)}" placeholder="검색 (이름, 스킬, 사건…)">${logList(L.slice().reverse().slice(0,400))}</section>`}
