// engine/character.js — 엔진: 캐릭터 파생 값 — 소지품, 기술 등급, 회피·피해 감소, 자동 보정, 상태 (DOM 없음).
import {STATS} from "../data/base.js";
import {ARMOR_PROF, CLASSLV, CLS, GUIDE} from "../data/classes.js";
import {ARMOR, BASESK, GRADES, HEAVY, ROMAN, SKILLS, SKWORDS, STATSK} from "../data/rules.js";
import {d} from "./dice.js";
import {dayOf, isNight} from "./time.js";
import {sMod} from "./util.js";
import {realmOf} from "./world.js";
import {S} from "../state/store.js";
import {SKILL} from "../config/rules.js";

/* ================= CHARACTER DERIVED ================= */
export const avgLv=()=>{const P=livePcs();return P.length?Math.round(P.reduce((a,e)=>a+e.lv,0)/P.length):1};
export const livePcs=()=>S.pcs.filter(p=>!p.dead);
export const byId=id=>S.pcs.find(p=>p.id===id)||S.foes.find(f=>f.id===id)||null;
/* item stacks: {n,q}. "화살 20개" style names are parsed into quantity; same-name plain items merge */
function parseItem(it){if(typeof it==="string")it={n:it,q:1};it=Object.assign({},it);it.n=String(it.n||"").trim();if(!(+it.q>0))it.q=1;else it.q=+it.q;
  const m=it.n.match(/^(.+?)\s*[x×]?\s*(\d+)\s*(개|발|대|병|자루|묶음)?$/);if(m&&!it.magic&&(m[3]||/[x×]\s*\d+$/.test(it.n))){it.n=m[1].trim();it.q=it.q*(+m[2])}return it}
const stackable=it=>!it.magic&&!it.gmFx;
export function addItem(list,it,q){it=parseItem(typeof it==="string"?{n:it,q:q||1}:it);if(stackable(it)){const ex=list.find(x=>x.n===it.n&&stackable(x));if(ex){ex.q=(+ex.q||1)+it.q;return ex}}list.push(it);return it}
export function normItems(list){const out=[];(list||[]).forEach(it=>addItem(out,it));return out}
const AMMO=[[/석궁/,"볼트"],[/활|궁/,"화살"],[/다트/,"다트"],[/투석/,"탄환"]];
export function ammoFor(w){if(!w||w.type!=="ranged")return null;const a=AMMO.find(x=>x[0].test(w.n));return a?a[1]:null}
export const ammoStack=(e,name)=>(e.items||[]).find(x=>x.n===name||x.n.replace(/\s+/g,"")===name);
export function ensurePc(e){if(!e.conds)e.conds=[];if(!e.items)e.items=[];e.items=normItems(e.items);if(!e.spells)e.spells=[];if(!e.cantrips)e.cantrips=[];if(e.gold==null)e.gold=0;if(!e.rep)e.rep={};if(e.fate==null)e.fate=3;if(e.xp==null)e.xp=0;
  for(const b of BASESK)if(!e.skills.some(s=>s.n===b[0]))e.skills.push({n:b[0],g:0,c:0,base:1})}
export const skObj=(e,n)=>e&&e.kind==="pc"?(e.skills.find(s=>s.n===n)||null):null;
export const gradeOf=(e,n)=>{const s=skObj(e,n);return s?s.g:0};
export const clsMod=lv=>Math.floor((lv-1)/4)+1;
const spellStat=e=>(CLS[e.cls]||{}).ss||null;
export const casterType=e=>(CLS[e.cls]||{}).cast||0;
function statLevel(v){const g=GUIDE.힘;const r=g.find(x=>v>=x[0]&&v<=x[1]);return r?r[2]:""}
export function statDesc(stat,v){const g=GUIDE[stat];if(!g)return"";const i=g.findIndex(x=>v>=x[0]&&v<=x[1]);return{cur:g[i],lo:g[i-1],hi:g[i+1]}}
const LEVELNAME=[[1,1,"극단적 결핍"],[2,3,"심각한 결핍"],[4,5,"약함"],[6,7,"평균 이하"],[8,9,"조금 낮음"],[10,11,"평범한 성인"],[12,13,"좋음"],[14,15,"숙련"],[16,17,"뛰어남"],[18,19,"탁월"],[20,20,"인간의 한계"],[21,25,"초인"],[26,30,"신화"]];
export const lvName=v=>(LEVELNAME.find(x=>v>=x[0]&&v<=x[1])||[0,0,""])[2];
export function statSkills(e){const L=[];for(const s of STATS){const v=e.stats[s];if(v<5)continue;const i=v>=15?2:v>=10?1:0;const k=STATSK[s][i];L.push({stat:s,n:k[0],desc:k[1],key:"◆"+s,always:k[1].startsWith("(항상)")})}return L}
export const hasSS=(e,name)=>e.kind==="pc"&&statSkills(e).some(x=>x.n===name);
export function abilitiesOf(e){const C=CLASSLV[e.cls];if(!C)return[];const L=[];for(let l=1;l<=e.lv;l++){const t=C.lv[String(l)];if(t&&t!=="하위 경로")L.push({lv:l,t})}if(e.sub!=null&&C.sub[e.sub])L.push({lv:3,t:"하위 경로: "+C.sub[e.sub]});return L}
export function attacksOf(e){if(e.kind==="foe")return Math.max(1,+e.attacks||1);let n=1;for(const a of abilitiesOf(e)){if(/추가 공격/.test(a.t)){const m=a.t.match(/추가 공격[^/]*?공격 (\d)회/);if(m)n=Math.max(n,+m[1])}}return n}
export function speedOf(e){if(e.kind==="foe")return+e.speed;let s=e.stats.속도;if(e.armor==="판금"&&e.stats.힘<13)s-=2;if(e.cls==="바바리안"&&e.lv>=5)s+=2;return s}
export function evaParts(e){if(e.kind==="foe")return{base:+e.eva,parts:[],txt:`회피 ${e.eva}`};const ar=ARMOR[e.armor]||[0,0];const g=gradeOf(e,"회피");const P=[];
  P.push({l:`회피 ${ROMAN[g]||"없음"}`,v:g,kind:"grade"});if(ar[1])P.push({l:e.armor,v:ar[1],kind:"grade"});if(e.shield)P.push({l:"방패",v:2,kind:"grade"});if(+e.evaBonus)P.push({l:"클래스·스타일",v:+e.evaBonus,kind:"grade"});
  return{base:e.stats.민첩,parts:P,txt:`민첩 ${e.stats.민첩}`}}
export function drOf(e){if(e.kind==="foe")return+e.dr;let v=(ARMOR[e.armor]||[0])[0]+(e.armor!=="없음"?(+e.armorGrade||0):0);if(/도마뱀인/.test(e.race)&&e.armor==="없음")v+=1;return v}
/* 받는 물리 피해 감소 (skills.md 4장 체력 계열). 15 이상은 강철 몸이 불굴로 "대체"되므로(skills.md 4장·rules_core 14장) 감소 없음. review.md M4 해석 */
export function physRed(e){if(e.kind!=="pc")return 0;const v=e.stats.체력;return v>=15?0:v>=10?2:v>=5?1:0}
/** 지금 입은 갑옷·방패를 다룰 수 있는지 (classes_levels.md 4-2). 못 다루면 힘·민첩 판정·공격·회피 불리, 주문 불가 (rules_core 10장) */
export function armorOk(e){if(!e||e.kind!=="pc")return true;const P=ARMOR_PROF[e.cls];if(!P)return true;
  const sub=e.sub!=null&&CLASSLV[e.cls]?String(CLASSLV[e.cls].sub[e.sub]||""):"";
  if(e.armor&&e.armor!=="없음"&&!P.armor.includes(e.armor)&&!(e.armor==="판금"&&P.subHeavy&&P.subHeavy.test(sub)))return false;
  if(e.shield&&!P.shield)return false;return true}
export const UNARMED={n:"맨손",die:"1",type:"melee",grade:0};/* rules_core 10장 무기표: 맨손 1 */
/** 무기 wi의 공격 정보. wi=-1 이면 맨손 (근접 무기 없는 반격 등) */
export function atkInfo(e,wi){if(e.kind==="foe")return{base:+e.atk,parts:[],mod:0,die:e.dmg,type:"melee",name:"공격",skill:null,txt:`공격 ${e.atk}`};
  const w=wi===-1?UNARMED:(e.weapons[wi]||e.weapons[0]||UNARMED);let stat,skill;
  if(w.type==="ranged"){stat="민첩";skill="원거리 전투"}else if(w.type==="finesse"){stat=e.stats.민첩>e.stats.힘?"민첩":"힘";skill="근접 전투"}else if(w.type==="spell"){stat=w.stat||spellStat(e)||"지능";skill="주문 시전"}else{stat="힘";skill="근접 전투"}
  const g=gradeOf(e,skill),wg=+w.grade||0;const P=[{l:`${skill} ${ROMAN[g]||"없음"}`,v:g,kind:"grade"}];if(wg)P.push({l:`${GRADES[wg]} 무기`,v:wg,kind:"grade"});
  let dmgBonus=0;if(/결투/.test(e.style||"")&&w.type!=="ranged"&&w.type!=="spell")dmgBonus+=2;if(/궁술/.test(e.style||"")&&w.type==="ranged")P.push({l:"궁술",v:2,kind:"grade"});
  return{base:e.stats[stat],stat,parts:P,mod:w.type==="spell"?0:sMod(e.stats[stat])+dmgBonus,die:w.die,type:w.type,name:w.n,skill,txt:`${stat} ${e.stats[stat]}`,heavy:HEAVY.includes(w.n)}}
export const RESIST={신체:["체력","인내"],정신:["지혜","통찰"],회피:["민첩","회피"],붙잡기:["힘","운동"]};
/* 적의 저항 (review.md M3): e.res[kind](인물 명부 스탯+스킬, 또는 GM이 덮어씀)가 있으면 그것, 없으면 회피 목표값을 기본으로 */
export function resistBase(e,kind){if(e.kind==="foe"){const v=e.res&&e.res[kind];if(v!=null&&v!=="")return{base:+v,parts:[],txt:`${kind} 저항 ${v}`};return{base:+e.eva,parts:[],txt:`등급 기준(회피) ${e.eva}`}}const[s,k]=RESIST[kind];const g=gradeOf(e,k);return{base:e.stats[s],parts:[{l:`${k} ${ROMAN[g]||"없음"}`,v:g,kind:"grade"}],txt:`${s} ${e.stats[s]}`}}
export function maxMana(e){const C=CLS[e.cls];if(!C||!C.cast)return 0;return Math.max(1,(C.cast===2?e.lv*2:e.lv)+sMod(e.stats[C.ss]))}
export function topGrade(e){const c=casterType(e);if(!c)return 0;return c===2?Math.min(5,Math.ceil(e.lv/2)):Math.min(5,Math.ceil(e.lv/4))}
export function castBase(e){const ss=spellStat(e)||"지능";const g=gradeOf(e,"주문 시전");return{base:e.stats[ss],stat:ss,parts:[{l:`주문 시전 ${ROMAN[g]||"없음"}`,v:g,kind:"grade"}],txt:`${ss} ${e.stats[ss]}`}}
export const has=(e,n)=>(e.conds||[]).some(c=>c.n===n);
export const helpless=e=>has(e,"기절")||has(e,"빈사")||e.hp<=0;
export function hpState(e){if(e.dead)return"사망";if(e.hp<=0)return e.kind==="foe"?"쓰러짐":"빈사";return e.hp>=e.hpMax*0.75?"멀쩡함":e.hp>=e.hpMax*0.3?"다침":"크게 다침"}
export function condTxt(e){return(e.conds||[]).map(c=>c.n+(c.r?`(${c.r})`:"")+(c.n==="저주"?c.v:"")).join(", ")}
/* auto situational modifiers */
export function autoMods(e,stat,skill,ctx={}){const L=[];const add=(l,v,on=true)=>L.push({l,v,on,kind:"adj",auto:true});
  if(!e)return L;const pc=e.kind==="pc";
  if(has(e,"피로"))add("피로",-2);if(has(e,"축복"))add("축복",+2);if(has(e,"골절")&&(stat==="힘"||stat==="민첩"))add("골절",-2);
  (e.conds||[]).filter(c=>c.n==="저주").forEach(c=>add("저주",c.v||-1));
  if(has(e,"고양")&&(ctx.attack||ctx.resist))add("고양",+1);
  const ev=todayEv();
  if(ev){const n=ev.name;if(n==="짙은 안개"){if(skill==="지각")add("짙은 안개",-2);if(skill==="은신")add("짙은 안개",+2)}
    if(n==="폭우"&&skill==="원거리 전투")add("폭우",-2);if(n==="축제"&&stat==="매력")add("축제",+2);if(n==="혈월"&&skill==="주문 시전")add("혈월",+2);
    if(n==="맑고 시원한 날"&&["생존","자연학","질주","운동"].includes(skill))add("맑고 시원한 날",+1);
    if(n==="일식"&&skill==="주문 시전"&&ctx.divine)add("일식(신성)",-2);if(n==="이단 심문관 도착"&&stat==="매력"&&pc&&(/마족/.test(e.race)||["워락","소서러"].includes(e.cls)))add("이단 심문관",-2);
    if(n==="행상단 도착"&&skill==="설득")add("행상단(거래)",+1,false)}
  if(isNight()){if(skill==="지각"&&!(pc&&/엘프/.test(e.race||"")))add("밤",-2);if(skill==="은신")add("밤",+2)}
  if(pc){if(hasSS(e,"화술")&&(skill==="설득"||skill==="기만"))add("화술",+1);if(hasSS(e,"직감")&&skill==="지각"&&ctx.ambush)add("직감",+2);
    if(e.cls==="바드"&&e.lv>=2&&skill&&gradeOf(e,skill)===0&&!skill.startsWith("◆"))add("만능 재주",+1);
    if(e.lv>=18&&e.cls==="바바리안"&&stat==="힘")add("압도적인 힘",+2)}
  const realm=realmOf(S.region);
  if(realm==="세계수"&&skill==="주문 시전"&&ctx.nature)add("세계수(자연)",+1);
  if(realm==="천계"&&skill==="주문 시전"&&ctx.divine)add("천계(신성)",+2);if(realm==="마계"&&skill==="주문 시전"&&ctx.divine)add("마계(신성)",-2);
  if(realm==="천계"&&pc&&/마족/.test(e.race))add("천계(마족)",-2);
  return L}
/** 규칙상 유리·불리 제안. ctx: {attack, evade, mental, heavy, stealth, stat}. 완벽 회피 후 유리는 '행동'에만 (회피 제외, rules_core 10장) */
export function autoAdv(e,ctx={}){const L=[];if(!e)return L;if(has(e,"공포")&&(ctx.attack||ctx.mental))L.push({v:-1,l:"공포"});if(e.advNext&&!ctx.evade)L.push({v:1,l:"완벽 회피 후 유리"});
  if(ctx.evade&&e.disEva)L.push({v:-1,l:"회피 대실패 후 불리"});  if(e.kind==="pc"&&ctx.attack&&ctx.heavy&&(e.stats.힘<12||/하플링|노움|고블린|요정족/.test(e.race)))L.push({v:-1,l:"무거운 무기"});
  if(e.kind==="pc"&&ctx.stealth&&e.armor==="판금")L.push({v:-1,l:"판금 은신"});
  if(e.kind==="pc"&&(ctx.attack||ctx.evade||ctx.stat==="힘"||ctx.stat==="민첩")&&!armorOk(e))L.push({v:-1,l:"다룰 수 없는 갑옷"});
  return L}
export const todayEv=()=>S.ev&&S.ev.day===dayOf(S.t)&&S.ev.pub!=="비공개"?S.ev:null;
/* success counting */
export function countSuccess(e,name){if(!e||e.kind!=="pc"||!name)return"";let s=skObj(e,name);if(!s){if(SKILLS[name]||name.startsWith("◆")){s={n:name,g:0,c:0};e.skills.push(s)}else return""}
  if(name.startsWith("◆")){const ss=statSkills(e).find(x=>x.key===name);if(ss&&ss.always)return""}
  if(s.g>=SKILL.maxGrade)return"";s.c++;if(s.c>=SKILL.need[s.g]){s.g++;s.c=0;return` · 📌 ${skLabel(e,name)} 등급 ${ROMAN[s.g]} 달성!`}return` · ${skLabel(e,name)} ${s.c}/${SKILL.need[s.g]}`}
export function skLabel(e,key){if(key&&key.startsWith("◆")){const st=key.slice(1);const ss=e&&e.kind==="pc"?statSkills(e).find(x=>x.stat===st):null;return ss?ss.n:st+" 계열"}return key}
export function skBaseStat(e,key){if(!key)return null;if(key.startsWith("◆"))return key.slice(1);if(key==="주문 시전")return spellStat(e)||"지능";const b=BASESK.find(x=>x[0]===key);if(b)return b[1]==="*"?null:b[1];return SKILLS[key]||null}
export function allSkillKeys(e){const L=Object.keys(SKILLS).map(k=>({k,l:k}));BASESK.forEach(b=>L.push({k:b[0],l:b[0]+" (기본)"}));if(e&&e.kind==="pc")statSkills(e).forEach(x=>L.push({k:x.key,l:`${x.n} (${x.stat} 계열)`}));return L}
export function findSkills(q){q=q.trim();if(!q)return[];const out=[];for(const[k,w]of Object.entries(SKWORDS))if(k.includes(q)||w.split(" ").some(x=>x.includes(q)||q.includes(x)))out.push(k);for(const b of BASESK)if(b[0].includes(q))out.push(b[0]);return[...new Set(out)].slice(0,6)}
/* conditions */
export function addCond(e,n,v){e.conds=e.conds||[];const c={n};let x="";
  if(n==="중독")c.r=3;if(n==="공포"){c.r=d(6);x=` 1D6[${c.r}]라운드`}if(n==="기절")c.r=1;if(n==="빈사")c.r=(/반신/.test(e.race||"")?3:2);if(n==="저주")c.v=Math.min(-1,Math.max(-3,+v||-1));
  if(n==="축복")c.untilT=Math.floor(S.t/1440)*1440+1440;if(n==="매혹"&&v)c.by=v;
  if(n!=="저주")e.conds=e.conds.filter(k=>k.n!==n);e.conds.push(c);return`🩸 ${e.name}: ${n}${x}`}
export function rmCond(e,n){const i=(e.conds||[]).findIndex(c=>c.n===n);if(i>=0){e.conds.splice(i,1);return true}return false}
export function exploreOrder(){return livePcs().slice().sort((a,b)=>speedOf(b)-speedOf(a))}
