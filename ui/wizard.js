// ui/wizard.js — UI: 캐릭터 생성 마법사 화면.
import {STATS} from "../data/base.js";
import {CLSN} from "../data/classes.js";
import {ORIG, RACES} from "../data/origins.js";
import {pcount} from "../engine/ai.js";
import {lvName} from "../engine/character.js";
import {WZSTEPS, wzBuild, wzStats} from "../engine/create.js";
import {S, UI} from "../state/store.js";
import {rollPair} from "./dice-input.js";
import {esc, isGM, sel} from "./dom.js";
import {sheetHtml} from "./sheets.js";

let wizardHook=null;
export function setWizardHook(f){wizardHook=f}
export function renderWizard(){return wizardHook?wizardHook(renderWizardBase):renderWizardBase()}
function renderWizardBase(){const W=UI.wz;const s=W.step;const gm=isGM();
  let h=`<section class="panel"><div class="row sp"><h2>캐릭터 만들기${!S.started?` <span class="tag ok">플레이어 ${W.slot||S.pcs.length+1}/${Math.max(pcount(),W.slot||1)}</span>`:""}</h2><button class="sm" data-act="wzCancel">그만두기</button></div><div class="steps">${WZSTEPS.map((n,i)=>`<span class="${i===s?"on":i<s?"done":""}">${i+1}. ${n}</span>`).join("")}</div>`;
  const can=k=>!!W["r"+k];const nav=(ok)=>`<div class="row sp"><button data-act="wzPrev" ${s===0?"disabled":""}>← 이전</button><button class="pri" data-act="wzNext" ${ok?"":"disabled"}>다음 →</button></div>`;
  const rollBtns=k=>`<div class="row">${!can(k)?rollPair("wzRoll",`data-k="${k}"`):`<button class="gmb gm" data-act="wzRoll" data-k="${k}">GM 승인: 다시 굴리기</button>`}</div>`;
  if(s===0){h+=`<p class="muted">주인 플레이어와 원래 세계를 적습니다. 이름은 마지막에 정해도 됩니다.</p>
    <div class="row"><label class="grow">플레이어<input data-wz="player" value="${esc(W.player)}" placeholder="예: 민지"></label><label class="grow">원래 세계<input data-wz="world" value="${esc(W.world)}"></label><label class="grow">신분<input data-wz="status" value="${esc(W.status)}"></label></div>
    <label>배경 (플레이어나 GM이 씀)<textarea data-wz="background" rows="3" placeholder="원래 세계에서 무엇을 하던 사람이었나요?">${esc(W.background)}</textarea></label>${nav(true)}`}
  if(s===1){h+=`<p class="muted">성별 1D6, 종족 1D100(하위 표 포함), 나이대 1D12를 한 번에 굴립니다.</p>${rollBtns(1)}${can(1)?`<div class="result">${esc(W.log[1])}</div>`:""}
    <div class="gm gmbox"><label>GM 승인: 종족 직접 고르기${sel("wzRace",[["","—"],...RACES.map((r,i)=>[i,r[1]])],"")}</label></div>${nav(can(1))}`}
  if(s===2){h+=`<p class="muted">힘부터 행운까지 1D20을 하나씩 굴립니다. 종족·나이대 보정이 더해집니다.</p>${rollBtns(2)}`;
    if(can(2)){const{st,ml}=wzStats();h+=`<div class="stats">${STATS.map(k=>`<div class="stat"><b>${st[k]}</b><span>${k} [${W.r2.raw[k]}]</span><span>${lvName(st[k])}</span></div>`).join("")}</div><p class="muted small">보정: ${esc(ml.join(", ")||"없음")}</p>`}h+=nav(can(2))}
  if(s===3){h+=`<p class="muted">몸·머리·얼굴·분위기와 특징을 묶음마다 굴립니다.</p>${rollBtns(3)}${can(3)?`<div class="result">${esc(W.log[3])}</div>`:""}${nav(can(3))}`}
  if(s===4){h+=`<p class="muted">출신 1D12와 클래스 1D12, 그리고 1레벨의 무작위 항목(클래스 스킬, 전투 스타일, 비술 등)을 모두 굴립니다.</p>${rollBtns(4)}${can(4)?`<div class="result">${esc(W.log[4])}</div>`:""}
    <div class="gm gmbox"><div class="row"><label class="grow">GM 승인: 클래스 직접${sel("wzCls",[["","—"],...CLSN.map((c,i)=>[i,c])],"")}</label><label class="grow">출신 직접${sel("wzOrig",[["","—"],...ORIG.map((o,i)=>[i,o[0]])],"")}</label></div></div>${nav(can(4))}`}
  if(s===5){h+=`<p class="muted">이 세계에 온 방식 1D12, 시작 지역 1D6, 깨어나는 곳 1D12.</p>${rollBtns(5)}${can(5)?`<div class="result">${esc(W.log[5])}</div>`:""}${nav(can(5))}`}
  if(s===6){if(!W.built)W.built=wzBuild();const e=W.built;e.name=W.name||"이름 미정";h+=`<label>캐릭터 이름<input data-wz="name" value="${esc(W.name)}" placeholder="이름을 정하세요"></label>${sheetHtml(e,true)}
    <div class="row sp"><button data-act="wzPrev">← 이전</button><button class="pri big" data-act="wzFinish">✔ 캐릭터 완성</button></div>`}
  return h+`</section>`}
