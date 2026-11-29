// engine/world.js — 엔진: 시간 흐름, 새 날, 여행, 빠른 판정, 평판 (DOM 없음).
import {NPCS} from "../data/npcs.js";
import {DELAY, DUN, EDGES, ENV, FACT, NODES, REWARD, WEV} from "../data/world.js";
import {autoMods, avgLv, countSuccess, gradeOf, hasSS, livePcs} from "./character.js";
import {d, d20, dl, judge, pick, range, rollExpr, showR, target} from "./dice.js";
import {genIncident, makeCard} from "./incidents.js";
import {clockTxt, dayOf, dur, todOf} from "./time.js";
import {hooks} from "../state/hooks.js";
import {log, logs} from "../state/log.js";
import {S} from "../state/store.js";

export const realmOf=r=>r.startsWith("세계수")?"세계수":r==="천계"?"천계":r.startsWith("마계")?"마계":"인간계";
/* ================= WORLD: TIME ================= */
export function advance(mins,why){mins=Math.max(0,Math.round(mins));const from=S.t;S.t+=mins;const L=[];
  if(mins)L.push(`⏰ ${why||"시간 경과"} +${dur(mins)} → ${clockTxt()}`);
  const fromTod=todOf(from),toTod=todOf(S.t);
  for(let dn=dayOf(from)+1;dn<=dayOf(S.t);dn++)L.push(...newDay(dn));
  if(fromTod!==toTod&&(toTod==="밤"||fromTod==="밤"))L.push(toTod==="밤"?"🌙 밤이 되었다: 지각 −2, 은신 +2 (자동 적용)":"🌅 밤이 지났다: 밤 보정 해제");
  for(const o of S.objs)if(o.st==="on"&&o.dl!=null&&S.t>=o.dl){o.st="late";L.push({t:`⚠️ 시한 만료: '${o.t}' → ${o.ign}`,big:true});
    S.cardQueue=(S.cardQueue||[]);S.cardQueue.push({from:o.t,trig:o.ign})}
  S.pending=S.pending.filter(x=>{if(x.at!=null&&S.t>=x.at){L.push({t:`📣 드러남 (${x.name}): ${x.how}`,big:true});return false}return true});
  for(const e of [...S.pcs,...S.foes]){const n0=(e.conds||[]).length;e.conds=(e.conds||[]).filter(c=>!(c.untilT&&S.t>=c.untilT));if(e.conds.length!==n0)L.push(`✨ ${e.name}의 축복이 자정에 끝남`)}
  logs(L,{k:"시간"});if(S.cardQueue&&S.cardQueue.length&&!S.card){const q=S.cardQueue.shift();makeCard(genIncident({trig:`${q.from}의 실패 이후: ${q.trig}`}))}
  return L}
export function newDay(dn){const r=dl("사건",100);const ev=range(WEV,r);const hidden=ev[2]==="비공개";const L=[];
  S.ev={day:dn,r,name:ev[1],pub:ev[2],eff:ev[3],how:ev[4]};S.evHist.push({day:dn,r,name:ev[1],pub:ev[2]});
  if(hidden){L.push({t:`[GM] 🌍 ${dn}일차 월드 이벤트 1D100[${r}] ${ev[1]} (비공개) · ${ev[3]}`,gm:true});
    let at=null;if(DELAY[ev[1]]){const k=DELAY[ev[1]]();at=(dn-1+k)*1440+8*60;L.push({t:`[GM] → ${k}일 뒤 아침 8시에 드러남: ${ev[4]}`,gm:true})}else L.push({t:`[GM] → 일행이 단서를 따라가 밝혀낼 때 드러남`,gm:true});
    S.pending.push({name:ev[1],how:ev[4],at,day:dn});if(S.settings.gmHint)L.push("🎲 GM이 무언가를 굴렸다…")}
  else L.push({t:`🌍 ${dn}일차 아침 — ${ev[1]} (1D100[${r===100?"00":r}])\n   ${ev[4]}\n   오늘의 보정: ${ev[3]}`,big:true});
  if(ev[1]==="봉인 균열")S.seal++;
  for(const[k,since]of Object.entries(S.known||{})){const i=+k;if(i>13||S.cleared.includes("d"+i))continue;const age=dn-since;if(age>7&&(age-7)%7===0){const x=d(20);
    if(x===1){L.push({t:`🌊 방치된 던전 '${DUN[i][0]}' 범람! (1D20[${x}]) 안의 적이 ${DUN[i][1]}로 쏟아져 나온다`,big:true});S.cardQueue=(S.cardQueue||[]);S.cardQueue.push({from:DUN[i][0],trig:`던전 '${DUN[i][0]}'에서 ${DUN[i][4]} 무리가 쏟아져 나왔다`})}else L.push({t:`[GM] 방치 던전 ${DUN[i][0]} 범람 확인 1D20[${x}] 이상 없음`,gm:true})}}
  if(ev[1]==="평온한 날"&&!S.objs.some(o=>o.st==="on"))L.push({t:"[GM] 평온한 날인데 목표가 없습니다 → 새 사건을 만들까요? (세계 탭)",gm:true});
  return L}
/* ================= INCIDENTS / OBJECTIVES ================= */
export function deadline(txt){const now=S.t,ds=Math.floor(now/1440)*1440;
  if(/라운드/.test(txt)){const r=d(6);return{dl:null,txt:`${r}라운드 (1D6[${r}])`,rounds:r}}
  let m=txt.match(/(\d+)일/);if(m)return{dl:now+ +m[1]*1440,txt};
  if(/해 질 녘/.test(txt)){let t=ds+18*60;if(t<=now)t+=1440;return{dl:t,txt}}
  if(/밤/.test(txt)){let t=ds+22*60;if(t<=now)t=now+120;return{dl:t,txt}}
  return{dl:null,txt:"이번 장면"}}
export function reward(){const L=avgLv();const R=range(REWARD,L);const g=rollExpr("2D6");return{gold:g.sum*R[1],txt:`금화 ${g.sum*R[1]} (2D6[${g.rolls.join(",")}]×${R[1]}) + ${pick(R[2].split(","))}`}}
export function npcFor(f){const reg=S.region;let pool;const secHas=s=>NPCS.filter(n=>n.id[0]!=="M"&&(n.sec||"").includes(s));
  if(f===2)pool=secHas("칠탑");else if(f<=5)pool=secHas(FACT[f]);else if(f===8)pool=secHas("경쟁 모험가");else if(f===9)pool=secHas("마왕군");
  else if(f===10){pool=NPCS.filter(n=>n.id[0]==="M"&&(n["주로 나타나는 곳"]||"").includes(reg.split(" ")[0]));if(!pool.length)pool=NPCS.filter(n=>n.id[0]==="M"&&n["주로 나타나는 곳"])}
  else if(f===11)pool=NPCS.filter(n=>n.id[0]==="R");else pool=NPCS.filter(n=>n.거점&&reg.includes(String(n.거점).slice(0,2)));if(!pool||!pool.length)pool=NPCS.filter(n=>n.id[0]==="H");
  const n=pick(pool);return n?{id:n.id,txt:`${n.id} ${n.이름}${n.역할?` (${n.역할})`:""}`}:null}
/* travel */
export function path(a,b){const dist={},prev={},Q=new Set(NODES);NODES.forEach(n=>dist[n]=Infinity);dist[a]=0;
  while(Q.size){let u=null;for(const n of Q)if(u===null||dist[n]<dist[u])u=n;Q.delete(u);if(dist[u]===Infinity)break;
    for(const[x,y,w,p]of EDGES){if(p&&!S.portal)continue;const v=x===u?y:y===u?x:null;if(v&&dist[u]+w<dist[v]){dist[v]=dist[u]+w;prev[v]=u}}}
  /* 모르는 목적지(빈 값 등)는 null — 예전에는 경로 복원이 끝나지 않아 앱이 멈췄다 */if(!NODES.includes(a)||!NODES.includes(b)||dist[b]===Infinity)return null;const route=[b];while(route[0]!==a)route.unshift(prev[route[0]]);return{days:dist[b],route}}
export function travel(to,horse){if(!to||to===S.region){hooks.toast("갈 곳을 고르세요.");return}const p=path(S.region,to);if(!p){hooks.toast("통로가 닫혀 있어 갈 수 없습니다.");return}let days=horse?Math.ceil(p.days/2):p.days;
  log(`🧭 여행 시작: ${S.region} → ${to} (${p.route.join(" → ")}) · ${days}일${horse?" (말)":""}`,{k:"이동",big:true});S.place="길 위";let rain=0;
  for(let i=1;i<=days&&i<60;i++){advance(1440,`여정 ${i}일째`);if(S.ev&&S.ev.name==="폭우"&&rain<3){days++;rain++;log("☔ 폭우로 이동이 절반 — 하루 더 걸린다",{k:"이동"})}}
  if(realmOf(S.region)==="인간계"&&realmOf(to)==="세계수"&&!S.elfPermit)log(`[GM] 엘프의 허락 없이 세계수에 들어가면 수호단의 추적을 받습니다.`,{k:"이동",gm:true});
  S.region=to;S.place="도착 지점";log(`📍 도착: ${realmOf(to)} · ${to}${ENV[realmOf(to)]?`\n   진영 규칙: ${ENV[realmOf(to)]}`:""}`,{k:"이동",big:true});S.askIncident=true}
/* ================= DUNGEON ================= */
export function bestPc(stat,skill){const P=livePcs().filter(e=>e.hp>0);if(!P.length)return null;return P.reduce((a,b)=>(b.stats[stat]+gradeOf(b,skill)>a.stats[stat]+gradeOf(a,skill)?b:a))}
export function quick(e,stat,skill,diff,ctx){const P=[{l:skill,v:gradeOf(e,skill),kind:"grade"},{l:"난이도",v:diff,kind:"adj"},...autoMods(e,stat,skill,ctx||{}).filter(m=>m.on)];if(ctx&&ctx.trapFind&&hasSS(e,"행운의 감각"))P.push({l:"행운의 감각",v:2,kind:"adj"});
  const T=target(e.stats[stat],P);const x=d20(0);const j=judge(x.r,T.t);if(j.ok)countSuccess(e,skill);return{ok:j.ok,j,txt:`${e.name} ${skill} ${showR(x)}/${T.t}${j.ic}`}}
export const attFromRep=r=>r>=2?"우호":r>=0?"무관심":r===-1?"경계":"적대";
