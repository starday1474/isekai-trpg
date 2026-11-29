// engine/incidents.js — 엔진: 사건 생성, 사건 카드, 목표, 압박, 단서 (DOM 없음).
import {BIG, DLT, FACT, ITYPE, PRESS, REG, TWIST} from "../data/world.js";
import {livePcs} from "./character.js";
import {d, newId} from "./dice.js";
import {giveXP} from "./growth.js";
import {dayOf, dur, hm} from "./time.js";
import {deadline, npcFor, reward} from "./world.js";
import {log, logs} from "../state/log.js";
import {S, UI} from "../state/store.js";

export function genIncident(o={}){let t=d(20);let types=[t];const raw=[`유형 1D20[${t}]`];
  if(t===20){types=[];for(let k=0;k<2;k++){let x;do{x=d(20)}while(x===20);types.push(x);raw.push(`[${x}]`)}}
  const f=d(12),tw=d(12);let dl=d(6);const twTxt=TWIST[tw-1];if(tw===8)dl=Math.max(1,dl-1);const T=types.map(x=>ITYPE[x-1]);const D=deadline(DLT[dl-1]);const npc=npcFor(f-1);const rew=reward();
  return{src:"생성기",raw:`${raw.join("")} · 세력 1D12[${f}] · 반전 1D12[${tw}] · 시한 1D6[${dl}]`,title:(t===20?"겹친 사건: ":"")+T.map(x=>x[0]).join(" / "),
    trig:(o.trig?o.trig+"\n":"")+T.map(x=>x[1]).join(" 그리고 동시에 "),goal:T.map(x=>x[2]).join(" 또는 ")+(t===20?" (하나를 고른다)":""),dlTxt:D.txt,dl:D.dl,ign:T.map(x=>x[3]).join(" / "),
    rew:rew.txt,gold:rew.gold,fac:FACT[f-1],npc,twist:twTxt,twNo:tw,twHidden:tw>=5,clues:tw===10?2:1}}
export function regIncident(){const reg=S.region;if(!REG[reg])return genIncident();const r=d(6);S.used[reg]=S.used[reg]||[];
  if(S.used[reg].includes(r)){const g=genIncident();g.raw=`${reg} 사건표 1D6[${r}] 이미 씀 → `+g.raw;return g}
  S.used[reg].push(r);const x=REG[reg][r-1];const D=deadline(x[2]);const rew=reward();
  return{src:reg+" 사건표",raw:`1D6[${r}]`,title:x[1],trig:x[0],goal:x[1],dlTxt:D.txt,dl:D.dl,ign:x[3],rew:rew.txt,gold:rew.gold,who:x[4],twist:"",clues:1}}
export function makeCard(c){S.card=Object.assign({id:newId(),shown:false},c);log(`[GM] 📜 사건 카드 생성 (${c.src} ${c.raw}): ${c.title}${c.twist?` · 반전: ${c.twist}`:""}`,{k:"사건",gm:true});if(S.settings.gmHint)log("🎲 GM이 무언가를 굴렸다…",{k:"사건"})}
export function cardShow(){const c=S.card;c.shown=true;log(`⚡ ${c.trig}\n   목표: ${c.goal} · 시한: ${c.dlTxt}`,{k:"사건",big:true})}
export function cardAccept(abandonId){const c=S.card;const act=S.objs.filter(o=>o.st==="on");if(act.length>=3&&!abandonId)return false;
  if(abandonId){const o=S.objs.find(x=>x.id===abandonId);o.st="fail";log(`❌ 목표 포기: '${o.t}' → ${o.ign}`,{k:"목표",big:true})}
  S.objs.push({id:newId(),st:"on",t:c.title,goal:c.goal,dl:c.dl,dlTxt:c.dlTxt,ign:c.ign,rew:c.rew,gold:c.gold,twist:c.twist,twHidden:c.twHidden,clues:c.clues,who:c.who||(c.npc&&c.npc.txt)||"",idle:0,since:S.t});
  log(`🎯 목표가 되었다: ${c.title}${c.dl!=null?` · 마감 ${dayOf(c.dl)}일차 ${hm(c.dl)}`:` · ${c.dlTxt}`}`,{k:"목표",big:true});S.card=null;return true}
export function cardDecline(){const c=S.card;log(`🚫 일행이 사건을 거절했다: ${c.title} → ${c.ign}`,{k:"사건",big:true});S.card=null}
export function resolveObj(o,size){o.st="done";const xp={소:100,중:400,대:1500}[size];log(`✅ 목표 해결: ${o.t} · 보상: ${o.rew||"-"}`,{k:"목표",big:true});if(o.gold){S.gold+=o.gold;log(`🪙 공동 금화 +${o.gold} → ${S.gold}`,{k:"목표"})}
  giveXP(livePcs(),xp,`퀘스트 ${size}`);if(o.twHidden&&o.twist)log(`🔓 반전 공개: ${o.twist}`,{k:"목표"});UI.clueFor={obj:o.t,n:o.clues||1}}
export function pressure(){const r=d(6);const L=[`⏳ 압박 사건 1D6[${r}]: ${PRESS[r-1]}`];
  if(r===3){const act=S.objs.filter(o=>o.st==="on"&&o.dl!=null).sort((a,b)=>a.dl-b.dl)[0];if(act&&d(2)===1){act.dl=S.t+Math.floor((act.dl-S.t)/2);L.push(`   → 시한 앞당김: '${act.t}' 남은 ${dur(act.dl-S.t)}`)}else L.push("   → 희생자가 하나 늘어난다")}
  S.objs.forEach(o=>{if(o.st==="on")o.idle=0});logs(L,{k:"사건",big:true})}
export function addClue(t,flow,truth){S.clues.push({t,f:flow,truth,day:dayOf(S.t),at:S.t});const n=S.clues.filter(c=>c.f===flow).length;log(`🔍 단서: ${t} (줄기 '${flow}' ${n}/3)`,{k:"단서"});
  if(n>=3&&!S.clues.some(c=>c.f===flow&&c.big)){S.clues.filter(c=>c.f===flow).forEach(c=>c.big=true);const r=d(4);log(`[GM] 💥 같은 줄기의 단서가 셋! 큰 사건 추천 1D4[${r}]: ${BIG[r-1]} — 일으킬지 정하세요`,{k:"단서",gm:true})}}
