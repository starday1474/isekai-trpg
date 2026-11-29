// engine/growth.js — 엔진: 경험치, 레벨 업, 휴식 (DOM 없음).
import {STATS} from "../data/base.js";
import {CLASSLV, CLS, INVOC, META, STYLE, XP} from "../data/classes.js";
import {HEAL_STEP, ROMAN, SPELLS, SPFAM} from "../data/rules.js";
import {addCond, casterType, clsMod, has, livePcs, maxMana, rmCond, skLabel, topGrade} from "./character.js";
import {soloResist} from "./combat.js";
import {d, pick} from "./dice.js";
import {learnSpell} from "./magic.js";
import {dayOf} from "./time.js";
import {sMod, sg} from "./util.js";
import {advance, realmOf} from "./world.js";
import {hooks} from "../state/hooks.js";
import {logs} from "../state/log.js";
import {S} from "../state/store.js";

/* ================= XP / LEVEL ================= */
export function giveXP(list,n,why){const L=[];for(const e of list){e.xp+=n;L.push(`⭐ ${e.name} 경험치 +${n}${why?` (${why})`:""} → ${e.xp}${e.lv<20?` / 다음 ${XP[e.lv]}`:""}`);
  if(e.lv<20&&e.xp>=XP[e.lv]&&!e.pendingLv){e.pendingLv=true;L.push(`🆙 ${e.name} 레벨 업 대기! 쉬는 때나 장면이 끝날 때 캐릭터 탭에서 올리세요.`)}}logs(L,{k:"성장"});return L}
export function lvUp(e){const C=CLS[e.cls]||{hd:e.hd||8,cast:0};const L=[];e.lv++;const lv=e.lv;
  const r=d(e.hd);const gain=Math.max(1,r+sMod(e.stats.체력));e.hpMax+=gain;e.hp+=gain;e.hdLeft=(e.hdLeft||0)+1;
  L.push(`HP +${gain} (1D${e.hd}[${r}]${sg(sMod(e.stats.체력))}) → ${e.hp}/${e.hpMax} · 히트 다이 ${lv}개 · 클래스 보정 +${clsMod(lv)}`);
  if(C.cast){const nm=maxMana(e);e.mana+=Math.max(0,nm-e.manaMax);e.manaMax=nm;L.push(`마나 최대 ${nm} · 시전 최고 ${topGrade(e)}등급`)}
  if([4,8,12,16,19].includes(lv)){let a,b;const ra=[],rb=[];do{a=d(12);ra.push(a)}while(a>8);do{b=d(12);rb.push(b)}while(b>8);const sa=STATS[a-1],sb=STATS[b-1];const before={...e.stats};
    if(sa===sb)e.stats[sa]=Math.min(30,e.stats[sa]+2);else{e.stats[sa]=Math.min(30,e.stats[sa]+1);e.stats[sb]=Math.min(30,e.stats[sb]+1)}
    const cross=[sa,sb].filter((s,i,arr)=>arr.indexOf(s)===i).filter(s=>[5,10,15].some(t=>before[s]<t&&e.stats[s]>=t));
    L.push(`능력치 2D12 [${ra.join(",")}][${rb.join(",")}]: ${sa===sb?sa+" +2":`${sa} +1, ${sb} +1`}${cross.length?` · ${cross.join(", ")} 계열 능력치 스킬 열림/상위`:""}`)}
  if([5,9,13,17].includes(lv)){const own=e.skills.filter(s=>s.g>=1&&s.g<4);const got=[];for(let k=0;k<2&&own.length;k++){const s=own.splice(d(own.length)-1,1)[0];s.g++;got.push(`${skLabel(e,s.n)} ${ROMAN[s.g]}`)}L.push(`스킬 등급 +1: ${got.join(", ")}`)}
  if(lv===3){const p=d(4);e.sub=p-1;const sp=(CLASSLV[e.cls]||{sub:[]}).sub[p-1];L.push(`하위 경로 1D4[${p}]: ${sp||"?"}`)}
  if(C.cast&&casterType(e)===2&&(lv===4||lv===10)){const fam=SPFAM[e.cls];const c=SPELLS[fam][0].map(s=>s.split("|")[0]).filter(n=>!e.cantrips.includes(n));if(c.length){const n=pick(c);e.cantrips.push(n);L.push(`새 소마법: ${n}`)}}
  if(C.cast)L.push(learnSpell(e,e.cls==="위저드"?2:1));
  if(lv===2&&(e.cls==="팔라딘"||e.cls==="레인저")){const s=d(4);e.style=STYLE[s-1];L.push(`전투 스타일 1D4[${s}] ${e.style}`)}
  /* 겹치면 그 주사위만 다시 (classes_levels 4-2) → 이미 고른 스킬은 후보에서 뺀다 */const spec=n=>{const got=[],used=[];for(let k=0;k<n;k++){const own=e.skills.filter(s=>s.g>=1&&s.g<4&&!used.includes(s));if(!own.length)break;const s=pick(own);used.push(s);s.g++;got.push(`${skLabel(e,s.n)} ${ROMAN[s.g]}`)}return got.join(", ")};
  if(e.cls==="바드"&&(lv===2||lv===9))L.push(`전문화 2개: ${spec(2)}`);if(e.cls==="레인저"&&lv===2)L.push(`전문화 1개: ${spec(1)}`);if(e.cls==="로그"&&lv===6)L.push(`전문화 2개: ${spec(2)}`);
  if(e.cls==="소서러"&&lv===2){const a=d(6);let b;do{b=d(6)}while(b===a);L.push(`주문 변형 1D6[${a},${b}] ${META[a-1]}, ${META[b-1]}`)}
  if(e.cls==="워락"&&[2,5,7,9,12,15,18].includes(lv)){const n=lv===2?2:1;const got=[];for(let k=0;k<n;k++){const r=d(8);got.push(`1D8[${r}] ${INVOC[r-1]}`)}L.push(`비술 ${got.join(", ")}`)}
  const ab=(CLASSLV[e.cls]||{lv:{}}).lv[String(lv)];if(ab&&ab!=="하위 경로")L.push(`클래스 능력: ${ab}`);
  e.pendingLv=e.lv<20&&e.xp>=XP[e.lv];return`🆙 ${e.name} 레벨 ${lv}! `+L.join("\n   ")}
/* ================= REST ================= */
export function shortRest(nMap){const L=[`🏕️ 짧은 휴식 (1시간)`];for(const e of livePcs()){const want=nMap[e.id];let used=0,sum=0;const rolls=[];const cm=sMod(e.stats.체력);
  const n=want==null?0:Math.min(+want,e.hdLeft);for(let i=0;i<n;i++){const r=d(e.hd);rolls.push(r);sum+=r;used++}
  let heal=used?Math.max(1,sum+used*cm):0;e.hdLeft-=used;const before=e.hp;if(e.hp>0)e.hp=Math.min(e.hpMax,e.hp+heal);
  let mana="";if(e.manaMax>0){let m,t;if(e.cls==="워락"){m=Math.ceil(e.manaMax/2);t="계약 마법"}else if(e.cls==="위저드"){const r=d(6);m=r+Math.ceil(e.lv/2);t=`비전 회복 1D6[${r}]+${Math.ceil(e.lv/2)}`}else{m=d(6);t=`1D6[${m}]`}const b=e.mana;e.mana=Math.min(e.manaMax,e.mana+m);mana=` · 마나 ${t} → ${e.mana}/${e.manaMax}`}
  L.push(`   ${e.name}: 히트 다이 ${used}개${rolls.length?`[${rolls.join(",")}]${sg(cm)}×${used}`:""} HP ${before}→${e.hp}/${e.hpMax} (남은 다이 ${e.hdLeft})${mana}`)}
  logs(L,{k:"휴식"});advance(60,"짧은 휴식")}
export function longRest(){if(S.lastLongDay===dayOf(S.t)){hooks.toast("긴 휴식은 하루에 한 번만 할 수 있습니다.");return false}
  const L=[`🛌 긴 휴식 (8시간)`];if(S.dg){const r=d(6);L.push(`   던전 안 휴식 습격 확인 1D6[${r}] ${r===1?"→ ⚠ 습격! (휴식이 끊김)":"→ 안전"}`);if(r===1){logs(L,{k:"휴식"});S.ambush=true;return true}}
  const realm=realmOf(S.region);const steps=realm==="세계수"?2:1;
  for(const e of livePcs()){const spent=e.lv-e.hdLeft;e.hdLeft=Math.min(e.lv,e.hdLeft+Math.max(1,Math.floor(spent/2)));if(e.hp>0||!has(e,"빈사"))e.hp=e.hpMax;e.mana=e.manaMax;e.orcUsed=false;
    const rm=[];if(rmCond(e,"피로"))rm.push("피로");for(let s=0;s<steps;s++){const c=e.conds.find(c=>HEAL_STEP.includes(c.n));if(c){rmCond(e,c.n);rm.push(c.n)}}
    let ex="";if(realm==="마계"){const s=soloResist(e,"신체",0);ex=` · 마계 몸 저항 ${s.txt}${s.ok?"":" → 피로"}`;if(!s.ok)addCond(e,"피로")}
    L.push(`   ${e.name}: HP ${e.hp}/${e.hpMax} · 마나 ${e.mana}/${e.manaMax} · 히트 다이 ${e.hdLeft}/${e.lv}${rm.length?` · 풀림: ${rm.join(", ")}`:""}${ex}`)}
  logs(L,{k:"휴식"});S.lastLongDay=dayOf(S.t+480);advance(480,"긴 휴식");return true}
