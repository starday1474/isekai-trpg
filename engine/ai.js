// engine/ai.js — 엔진: 적 행동 — 대상 선택, 추가 행동, 공격 요약 (DOM 없음).
import {byId, livePcs} from "./character.js";
import {curActor, nextTurn} from "./combat.js";
import {d} from "./dice.js";
import {log} from "../state/log.js";
import {S} from "../state/store.js";
import {AI} from "../config/rules.js";

/* ================= COMBAT UI + ENEMY AI ================= */
export const pcount=()=>Math.max(1,+(S&&S.playerCount)||0,S?S.pcs.length:0);
/* 대상 고르기 전략 (전략 패턴): 새 AI는 TARGETING에 등록하고 pickStrategy에서 고른다. */
export const TARGETING={
  /** 영리함: HP가 가장 낮은 PC */ lowestHp:{pick:P=>P.slice().sort((a,b)=>a.hp-b.hp)[0]},
  /** 보통: 무작위 */ random:{pick:P=>P[d(P.length)-1]}};
export const pickStrategy=e=>(AI.smartBoss&&e.boss)||AI.smartTiers.includes(e.tier)?TARGETING.lowestHp:TARGETING.random;
export function foeTargets(){const C=S.combat;return livePcs().filter(p=>p.hp>0&&(!C||C.pcs.includes(p.id)))}
/* enemy chooses a target: smart enemies (상급+ / boss) go for lowest HP, others pick at random */
export function foePick(e){const P=foeTargets();if(!P.length)return null;
  return pickStrategy(e).pick(P)}
export function foeTgt(){const C=S.combat,a=curActor();if(!C||!a||a.kind!=="foe")return null;let t=C.ai&&byId(C.ai.tgt);
  if(!t||t.dead||t.hp<=0){t=foePick(a);C.ai={tgt:t?t.id:null}}return t}
/* after an enemy action: more actions -> new target, else end its turn automatically */
export function foeAfter(){const C=S.combat;if(!C)return;const a=curActor();if(!a||a.kind!=="foe"||C.counter)return;
  if(C.acts>0&&a.hp>0&&foeTargets().length){C.ai={tgt:(foePick(a)||{}).id};log(`   ↪ ${a.name} 추가 행동 (남은 ${C.acts})`,{k:"전투"});return}
  log(`   ⏭ ${a.name} 차례 끝`,{k:"전투"});nextTurn()}
/* clear result popup for every attack */
export function atkSum(r,A,D){if(!r)return{c:"miss",ic:"🛡️",t:"빗나감"};
  if(r.crit)return{c:"crit",ic:"🌟",t:"치명타!",s:`피해 ${r.dmg}`};if(r.hit)return{c:"hit",ic:"💥",t:"명중!",s:`피해 ${r.dmg}`};
  if(r.counter)return{c:"counter",ic:"🔄",t:"회피 성공 — 반격 기회!",s:`${D.name}이(가) 반격할 수 있습니다`};
  if(r.fumble)return{c:"fumble",ic:"💀",t:"대실패!"};return{c:"miss",ic:"🛡️",t:D.kind==="pc"?"회피 성공!":"빗나감"}}
