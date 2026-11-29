// ui/dice-input.js — UI: '직접 입력' 주사위 창과 각 행동의 주사위 명세.
import {STATS} from "../data/base.js";
import {foeTgt} from "../engine/ai.js";
import {atkInfo, attacksOf, byId, helpless} from "../engine/character.js";
import {atkAdvSuggest, counterWeapon, curActor} from "../engine/combat.js";
import {diceSpec, withManual} from "../engine/dice.js";
import {cantripDice, spellData} from "../engine/magic.js";
import {S} from "../state/store.js";
import {CK} from "./check.js";
import {$, esc, num} from "./dom.js";

/* spec: [{k:queue key, l:label, s:sides, opt:true=비우면 앱이 굴림}] → separate window, one field per die, Enter = next/confirm */
export function manualDice(title,spec,run){let w=document.getElementById("dicewin");if(!w){w=document.createElement("div");w.id="dicewin";w.className="modal dwin";document.body.appendChild(w)}
  w.innerHTML=`<div class="mbox" role="dialog" aria-modal="true" aria-label="주사위 직접 입력"><div><div class="row sp"><h2>✍️ ${esc(title)}</h2><button class="sm" data-dw="x">닫기</button></div>
   <p class="small muted">플레이어가 실제로 굴린 눈을 순서대로 입력하세요. Enter로 다음 칸·확인.</p>
   <div class="dfl">${spec.map((x,i)=>`<label>${esc(x.l)} <span class="muted">(1~${x.s}${x.opt?" · 비우면 앱이 굴림":""})</span><input data-di="${i}" type="number" inputmode="numeric" min="1" max="${x.s}" enterkeyhint="${i===spec.length-1?"done":"next"}"></label>`).join("")}</div>
   <p class="warn" id="dwErr" hidden></p><button class="pri big" data-dw="ok">확인 — 이 값으로 적용</button></div></div>`;w.hidden=false;
  const ins=[...w.querySelectorAll("[data-di]")];const close=()=>{w.hidden=true;w.innerHTML=""};
  const ok=()=>{const Q={};for(let i=0;i<spec.length;i++){const x=spec[i],raw=ins[i].value.trim(),v=+raw;
      if(raw===""&&x.opt)continue;if(!(Number.isInteger(v)&&v>=1&&v<=x.s)){const e=w.querySelector("#dwErr");e.hidden=false;e.textContent=`${x.l}: 1~${x.s} 사이 정수를 입력하세요.`;ins[i].focus();return}(Q[x.k]=Q[x.k]||[]).push(v)}
    close();withManual(Q,run)};
  w.onclick=e=>{const b=e.target.closest("[data-dw]");if(b){e.stopPropagation();if(b.dataset.dw==="ok")ok();else close()}};
  ins.forEach((el,i)=>el.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();if(i<ins.length-1)ins[i+1].focus();else ok()}}));if(ins[0])ins[0].focus()}
export const rollPair=(act,attrs,lbl)=>`<div class="rbx"><button class="pri big" data-act="${act}" ${attrs||""}>🎲 ${lbl||"굴리기"}</button><button class="big" data-act="manDice" data-for="${act}" ${attrs||""}>✍️ 직접 입력</button></div>`;
/* ===== "✍️ 직접 입력": dice each roll needs, in order (GM enters what players rolled on real dice) ===== */
const d20s=(k,l,adv,opt)=>adv?[{k,l:l+" 1D20 (유리·불리 첫째)",s:20,opt},{k,l:l+" 1D20 (둘째)",s:20,opt}]:[{k,l:l+" 1D20",s:20,opt}];
const atkSpec=(A,wi,D,n,adv,noEv,first)=>{const ai=atkInfo(A,wi);const o=[];for(let k=1;k<=n;k++){const t=n>1?`${k}회차 `:"";const later=k>1;
  o.push(...d20s("명중"+k,`${t}${A.name} 명중`,adv,later));if(!noEv)o.push({k:"회피"+k,l:`${t}${D?D.name:"대상"} 회피 1D20`,s:20,opt:later||!first});
  o.push(...diceSpec(ai.die,"피해"+k,`${t}피해`).map(x=>({...x,opt:true})))}return o};
export const DSPEC={
 atkGo:()=>{const A=curActor();if(!A)return null;const wi=num("amW"),D=byId($("amT").value);const adv=!!($("amAdv").checked^$("amDis").checked);const n=attacksOf(A)+($("amFl")&&$("amFl").checked?1:0);
   const noEv=$("amNoEv").checked||(D&&helpless(D));return{t:`${A.name}의 공격`,s:atkSpec(A,wi,D,n,adv,noEv,D&&D.kind==="pc")}},
 counterGo:()=>{const C=S.combat;if(!C||!C.counter)return null;const by=byId(C.counter.by),vs=byId(C.counter.vs);const wi=counterWeapon(by);
   return{t:`${by.name}의 반격`,s:atkSpec(by,wi,vs,C.counter.n,!!C.counter.adv,true,false)}},
 foeGo:()=>{const A=curActor(),D=foeTgt();if(!A||!D)return null;const n=attacksOf(A);const o=[];const adv=atkAdvSuggest(A,0).reduce((x,y)=>x+y.v,0)+(A.advNext?1:0);
   /* 적 공격도 실물 주사위로 (비우면 앱이 굴림) — review.md M5 */for(let k=1;k<=n;k++){const t=n>1?k+"회차 ":"";o.push(...d20s("명중"+k,`${t}${A.name} 공격`,Math.sign(adv),true));o.push({k:"회피"+k,l:`${t}${D.name} 회피 1D20`,s:20,opt:k>1})}
   return{t:`${A.name} → ${D.name}: 공격·회피 주사위`,s:o}},
 ckRoll:()=>{const e=byId(CK.who);const adv=!!(CK.adv^CK.dis);const o=d20s("판정",`${e?e.name:""} 판정`,adv,false);if(CK.opp&&CK.opp.mode!=="fixed")o.push({k:"상대",l:"상대 1D20",s:20,opt:true});return{t:CK.label||"판정",s:o}},
 castGo:d=>{const A=byId(d.id);const sp=spellData($("csS").value);if(!A||!sp)return null;const adv=!!($("csAdv").checked^$("csDis").checked);let dice=sp.dice||"";if(sp.grade===0&&dice)dice=cantripDice(dice,A.lv);dice=dice.replace("+M","");
   const o=sp.grade===0&&sp.type!=="공격"?[]:d20s("시전",`${A.name} 시전`,adv,false);o.push(...diceSpec(dice,"효과",sp.type==="치유"?"회복":"피해").map(x=>({...x,opt:true})));return{t:`${sp.name} 시전`,s:o}},
 wzRoll:d=>{const k=+d.k;const S1={1:[["성별",6],["종족",100],["나이대",12]],2:STATS.map(s=>[s,20]),3:[["키",6],["키",6]],4:[["출신",12],["클래스",12]],5:[["전이 방식",12],["지역",6],["깨어난 곳",12]]}[k]||[];
   return{t:"캐릭터 만들기 굴림 (세부 표는 앱이 굴림)",s:S1.map(([n,s],i)=>({k:n,l:`${n} 1D${s}${k===3?` #${i+1}`:""}`,s}))}},
 lootRoll:()=>({t:"전리품",s:[{k:"전리품",l:"전리품 1D100",s:100}]}),
 dgLoot:()=>{const n=S.dg&&S.dg.pend.loot||1;return{t:"전리품",s:Array.from({length:n},(_,i)=>({k:"전리품",l:`전리품 1D100${n>1?" #"+(i+1):""}`,s:100}))}}};
