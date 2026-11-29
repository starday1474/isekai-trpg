// engine/combat.js — 엔진: 전투 — 적 생성, 순서, 턴·라운드, 피해, 공격, 종료 (DOM 없음; 화면 갱신은 hooks).
import {TIERS} from "../data/base.js";
import {TIER_XP, lvGrade} from "../data/classes.js";
import {foePick} from "./ai.js";
import {RESIST, addCond, ammoFor, ammoStack, atkInfo, attacksOf, autoAdv, autoMods, avgLv, byId, condTxt, countSuccess, drOf, evaParts, has, hasSS, helpless, physRed, resistBase, rmCond, speedOf, statSkills} from "./character.js";
import {d, d20, diceTxt, fmtT, judge, newId, opposed, recordRolls, replayRolls, rollExpr, rs, showR, target, withL} from "./dice.js";
import {giveXP} from "./growth.js";
import {clockTxt} from "./time.js";
import {sg} from "./util.js";
import {advance, realmOf} from "./world.js";
import {hooks} from "../state/hooks.js";
import {log, logs} from "../state/log.js";
import {S, commit, saveNow, setS, snap} from "../state/store.js";
import {SETTINGS} from "../config/settings.js";
import {CRITFX, ROMAN} from "../data/rules.js";
import {COMBAT, SPEED} from "../config/rules.js";
import {CONDITIONS} from "./registry.js";
import {Combatant} from "./model.js";
import {CONDITIONS_READY} from "./conditions.js";

/* ================= COMBAT ================= */
export function makeFoe(tier,name,o={}){const T=TIERS[tier]||TIERS.하급;const h=rollExpr(T.hp),s=rollExpr(T.spd);let hp=h.sum;if(o.boss)hp*=2;
  return{id:newId(),kind:"foe",name,tier,hp,hpMax:hp,atk:T.atk,eva:T.eva,dmg:T.dmg,dr:T.dr,speed:s.sum,attacks:["상급","정예"].includes(tier)?2:tier==="전설"?3:1,
    canCounter:T.c,boss:!!o.boss,acts:o.boss?(tier==="전설"?3:2):1,traits:o.traits||"",hidden:!!o.hidden,conds:[],xp:TIER_XP[tier]||0,
    roll:`HP ${diceTxt(h)}${o.boss?"×2":""} · 속도 ${diceTxt(s)}`}}
export function npcToFoe(n){const num=s=>{const m=String(s||"").match(/\d+/);return m?+m[0]:0};const g=(n.등급||"").split("~")[0];const lv=+n.Lv||0;
  const tier=TIERS[g]?g:lv>=13?"정예":lv>=9?"상급":lv>=5?"중급":"하급";
  const dmg=(String(n["무기·피해"]||n["공격 방식·피해"]||"").match(/\d*D\d+([+-]\d+)?/i)||["1D4"])[0];
  const as=String(n["공격 목표"]||"");const ov=as.match(/19\(압도 (\d+)\)/);const nums=(as.match(/\d+/g)||[]).map(Number);const atk=ov?19+ +ov[1]:nums.length?Math.max(...nums):0;
  const hits=(String(n["무기·피해"]||n["공격 방식·피해"]||"").match(/공격 (\d)회/)||[])[1];
  const f=makeFoe(tier,`${n.이름}`);Object.assign(f,{npcId:n.id,hp:num(n.HP)||f.hp,hpMax:num(n.HP)||f.hpMax,atk:atk||f.atk,eva:num(n["회피 목표"])||f.eva,dmg,dr:num(n["피해 감소"]),speed:+n.속도||f.speed,attacks:+hits||1,
    canCounter:n.id[0]==="M"?["상급","정예","전설"].includes(g):(lv>=7&&!/비전투원/.test(n.특수||"")),roll:"인물 명부 수치",traits:n.특수||"",acts:+n["차례당 행동"]||1});if(/보스/.test(n.sec||"")||n.던전||n.탑)f.boss=true;
  /* 저항 = 스탯 + 관련 스킬 등급 (rules_core 6장 표). 회피 저항은 명부의 회피 목표값 */const sk=k=>{const m=String(n.스킬||"").match(new RegExp(k+"\\s*([IV]+)"));return m?Math.max(0,ROMAN.indexOf(m[1])):0};
  if(n.체력&&n.지혜&&n.힘)f.res={신체:num(n.체력)+sk("인내"),정신:num(n.지혜)+sk("통찰"),회피:f.eva,붙잡기:num(n.힘)+sk("운동")};return f}
const canCounter=e=>Combatant.of(e).canCounter();
export const curActor=()=>{const C=S.combat;if(!C)return null;const o=C.order[C.cur];return o?byId(o.id):null};
export const side=e=>Combatant.of(e).side;
/** 속도 비교로 얻는 추가 행동 수 (rules_core.md 9장). 상대편 중 가장 빠른 쪽과 비교, 질풍은 기준이 낮다. 최대 SPEED.maxExtra. */
export function extraActsFor(mySpeed,fastestOpp,gale){if(!fastestOpp)return 0;const r=mySpeed/fastestOpp;const th=gale?SPEED.galeRatios:SPEED.ratios;let n=0;th.forEach((t,i)=>{if(r>=t)n=i+1});return Math.min(SPEED.maxExtra,n)}
function extraActs(e,P){const opp=P.filter(x=>side(x)!==side(e)&&x.hp>0);const f=Math.max(0,...opp.map(speedOf));const c=Combatant.of(e);return extraActsFor(c.speed(),f,c.hasGale())}
export function startCombat(pcIds,foes){const P=[...pcIds.map(byId).filter(Boolean),...foes];S.foes=foes;
  const rows=P.map(e=>({id:e.id,s:speedOf(e),fast:Combatant.of(e).firstOnTie()?0:1/* 선수 */,tb:d(20)}));
  rows.sort((a,b)=>b.s-a.s||a.fast-b.fast||a.tb-b.tb);
  const dup=new Set(rows.filter(x=>rows.some(y=>y!==x&&y.s===x.s)).map(x=>x.id));
  S.combat={round:1,order:rows.map(r=>({id:r.id,s:r.s,tb:dup.has(r.id)?r.tb:null})),cur:0,startT:S.t,pcs:pcIds,counter:null,defeated:[]};
  const L=[`⚔️ 전투 시작! (${clockTxt()})`];
  for(const f of foes)L.push({t:`👹 ${f.name} (${f.tier}${f.boss?" 보스":""}) · ${f.roll}`,gm:true});
  L.push(`⏱️ 순서: `+S.combat.order.map(o=>{const e=byId(o.id);return`${e.kind==="foe"&&e.hidden&&!hooks.isGM()?"?":e.name}(${o.s}${o.tb!=null?`, 동점 1D20[${o.tb}]`:""})`}).join(" → "));
  L.push({t:`ℹ️ 순서는 전투 시작 때 정한다. 판금 착용·레벨 업 등으로 속도가 바뀌면 순서는 다음 전투부터 반영`,gm:true});
  logs(L,{k:"전투"});beginTurn();commit()}
function beginTurn(){const C=S.combat;const o=C.order[C.cur];const e=byId(o.id);if(!e)return;const P=C.order.map(x=>byId(x.id)).filter(Boolean);
  const ex=extraActs(e,P);C.acts=(e.kind==="foe"?Math.max(1,e.acts||1):1)+ex;C.ex=ex;C.move=1;C.bonus=1;C.counter=null;C.used=[];
  e.advNext=e.advNext||false;C.ai=e.kind==="foe"&&!helpless(e)?{tgt:(foePick(e)||{}).id||null}:null;
  const dead=e.dead||(e.kind==="foe"&&e.hp<=0);const out=helpless(e);
  if(!dead)log(`👉 ${e.name} 차례 (라운드 ${C.round})${C.acts>1?` · 행동 ${C.acts}회${ex?` (속도 추가 +${ex})`:""}`:""}${out?" · 행동 불가 ("+(has(e,"빈사")?"빈사":"기절")+")":""}`,{k:"전투"})}
export function nextTurn(){const C=S.combat;if(!C)return;let guard=0;
  do{C.cur++;if(C.cur>=C.order.length){C.cur=0;endRound()}guard++;const e=byId(C.order[C.cur].id);if(e&&!e.dead&&!(e.kind==="foe"&&e.hp<=0)){if(e.kind==="foe"&&helpless(e)){log(`💤 ${e.name} 행동 불가 (${condTxt(e)}) — 차례를 넘깁니다`,{k:"전투"});continue}break}}while(guard<50);
  if(!S.combat)return;beginTurn()}
function endRound(){const C=S.combat;const L=[`🔁 라운드 ${C.round} 끝`];
  for(const e of [...S.pcs,...S.foes]){if(e.dead)continue;const p=[];
    for(const c of [...(e.conds||[])]){const h=CONDITIONS.get(c.n);if(h&&h.onRoundEnd)p.push(...h.onRoundEnd(e,c))}/* 상태이상 효과는 engine/conditions.js 레지스트리 */
    if(e.hp<=0&&e.kind==="pc"&&!e.dead&&!has(e,"빈사"))p.push(dropTo0(e));
    if(p.length)L.push(`   ${e.name}: ${p.join(", ")} (HP ${Math.max(0,e.hp)}/${e.hpMax})`)}
  for(const o of S.objs)if(o.st==="on")o.idle=(o.idle||0)+1;
  const idle=S.objs.filter(o=>o.st==="on"&&o.idle>=2);if(idle.length)L.push({t:`⏳ [GM] 목표 '${idle[0].t}'에 2라운드 진전 없음 → 압박 사건을 굴리세요 (세계 탭)`,gm:true});
  C.round++;logs(L,{k:"전투"});
  const fl=S.foes.filter(f=>f.hp>0).length,pl=S.pcs.filter(p=>C.pcs.includes(p.id)&&!p.dead&&p.hp>0).length;
  if(!fl||!pl)log(`🏁 ${!fl?"적이 모두 쓰러졌다":"일행이 모두 쓰러졌다"} — 전투 종료를 누르세요`,{k:"전투",big:true})}
export function soloResist(e,kind,diff){if(e.kind!=="pc"){const r=d(20);const T=target(resistBase(e,kind).base,[{l:"난이도",v:diff,kind:"adj"}]);const j=judge(r,T.t);return{ok:j.ok,txt:`[${r}]/${T.t}${j.ic}`}}
  const R=resistBase(e,kind);const st=RESIST[kind][0];const P=[...R.parts,{l:"난이도",v:diff,kind:"adj"},...autoMods(e,st,RESIST[kind][1],{resist:true}).filter(m=>m.on)];const T=target(R.base,P);
  const adv=kind==="정신"&&has(e,"공포")?-1:0;const x=d20(adv);const j=judge(x.r,T.t);if(j.ok)countSuccess(e,RESIST[kind][1]);return{ok:j.ok,j,txt:`${showR(x)}/${T.t}${j.ic}`}}
function dropTo0(e){if(e.kind!=="pc"){return`${e.name} 쓰러짐`}
  if(hasSS(e,"불굴")){const s=soloResist(e,"신체",0);if(s.ok){e.hp=1;return`불굴 ${s.txt} → HP 1로 버팀`}}
  if(/하프 오크/.test(e.race)&&!e.orcUsed){e.orcUsed=true;e.hp=1;return"버티기(하프 오크) → HP 1"}
  addCond(e,"빈사");return`💀 빈사 (${has(e,"빈사")?e.conds.find(c=>c.n==="빈사").r:2}라운드 안에 응급처치·치유 필요)`}
export function applyDamage(D,dmg,physical=true){let red=physical?physRed(D):0;let v=Math.max(1,dmg-red);if(D.kind==="pc"&&D.rage&&physical)v=Math.max(1,Math.floor(v/2));
  D.hp=Math.max(0,D.hp-v);let note="";if(has(D,"기절")){rmCond(D,"기절");note+=" · 기절에서 깸"}if(has(D,"매혹"))note+=" · 매혹 저항 다시 굴림";
  if(D.hp===0&&!has(D,"빈사")){note+=" · "+dropTo0(D);if(D.kind==="foe"&&S.combat&&!S.combat.defeated.includes(D.id))S.combat.defeated.push(D.id)}
  return{v,note,red}}
function rollDamage(A,ai,D,crit,manual,extraDie){const mv=parseInt(manual,10);let r;if(mv>=0&&String(manual).trim()!==""){r={rolls:[mv],sum:mv,flat:0,expr:"실물"}}else r=rollExpr(ai.die,crit?COMBAT.critDiceMult:1,extraDie||0);
  let raw=r.sum+(ai.mod||0);let fire="";if(realmOf(S.region)==="마계"&&/화염|불/.test(ai.name)){const f=d(6);raw+=f;fire=` +마계 화염 1D6[${f}]`}
  if(A.kind==="pc"&&A.rage&&ai.type!=="spell"&&ai.type!=="ranged"){const rb=A.lv>=16?4:A.lv>=9?3:2;raw+=rb;fire+=` +격노 ${rb}`}
  if(ai.bonusDie){const b=rollExpr(ai.bonusDie,crit?COMBAT.critDiceMult:1);/* rules_core 10장: 치명타는 추가 주사위도 2배 */raw+=b.sum;fire+=` +${ai.bonusLbl} ${diceTxt(b)}`}
  const dr=ai.type==="spell"?0:drOf(D);const pre=Math.max(1,raw-dr);const res=applyDamage(D,pre,ai.type!=="spell");
  return{txt:`피해 ${r.expr==="실물"?"실물 "+mv:diceTxt(r)}${crit?" (치명 2배)":""}${ai.mod?sg(ai.mod):""}${fire}${dr?` −감소${dr}`:""}${res.red?` −몸${res.red}`:""} = ${res.v}`,dmg:res.v,note:res.note}}
function injury(D){const r=d(6);let t;if(r<=2){addCond(D,"출혈");t="출혈"}else if(r<=4){addCond(D,"골절");t="골절"}else if(r===5){t="흉터 (외모 특징 추가)";if(D.kind==="pc")D.look=(D.look||"")+" · 전투 흉터"}else{if(D.kind==="pc"){const s=rs();D.stats[s]=Math.max(1,D.stats[s]-1);t=`영구 손상: ${s} −1`}else t="영구 손상"}return`중상표 1D6[${r}] ${t}`}
/* one attack. opt: {aAdv,dAdv,aMod,dMod,manA,manD,manDmg,noEvade,counter} */
function attackOnce(A,ai,D,opt){const aParts=[...ai.parts];if(opt.aMod)aParts.push({l:"보정",v:opt.aMod,kind:"adj"});if(A.kind==="pc")autoMods(A,ai.stat,ai.skill,{attack:true}).forEach(m=>m.on&&aParts.push(m));
  const aT=target(ai.base,aParts);const K=opt.k||1;const a=withL("명중"+K,()=>d20(opt.aAdv,opt.manA));const ja=judge(a.r,aT.t);
  const tag=opt.counter?"🔄 반격":"⚔️";const head=`${tag} ${A.name} ${ai.name} ${showR(a)}/${fmtT(aT)}`;
  const noEv=opt.noEvade||helpless(D);
  if(ja.crit){const dm=withL("피해"+K,()=>rollDamage(A,ai,D,true,opt.manDmg));return{line:`${head} 🌟 대성공 → 회피 없이 치명타 · ${dm.txt} → ${D.name} HP ${D.hp}/${D.hpMax}${dm.note} · ${injury(D)}${countSuccess(A,ai.skill)}`,hit:true,crit:true,dmg:dm.dmg}}
  if(noEv){if(ja.ok){const dm=withL("피해"+K,()=>rollDamage(A,ai,D,false,opt.manDmg));return{line:`${head} ✅ 명중 (회피 없음) · ${dm.txt} → ${D.name} HP ${D.hp}/${D.hpMax}${dm.note}${countSuccess(A,ai.skill)}`,hit:true,dmg:dm.dmg}}
    return{line:`${head} ${ja.fumble?"💀 대실패":"❌ 빗나감"}`,fumble:ja.fumble}}
  const ep=evaParts(D);const dParts=[...ep.parts];if(opt.dMod)dParts.push({l:"보정",v:opt.dMod,kind:"adj"});if(D.throwFail){dParts.push({l:"몸 던지기 실패",v:-2,kind:"adj"});D.throwFail=false}
  if(D.kind==="pc")autoMods(D,"민첩","회피",{}).forEach(m=>m.on&&dParts.push(m));
  const dT=target(ep.base,dParts);/* 규칙상 회피 불리 (회피 대실패 후, 다룰 수 없는 갑옷 — rules_core 10장) */const dAdv=(opt.dAdv||0)+autoAdv(D,{evade:true}).reduce((a,x)=>a+x.v,0);/* 완벽 회피의 유리는 "다음 행동"에만 (회피는 행동 아님) */D.disEva=false;
  /* 압도는 양쪽 모두 상대 목표값을 낮춘다 (rules_core 3·6장) */const tA=Math.max(1,aT.t-dT.ov),tB=Math.max(1,dT.t-aT.ov);const b=withL("회피"+K,()=>d20(Math.sign(dAdv),opt.manD));const o=opposed({r:a.r,t:tA},{r:b.r,t:tB});
  const line0=`${head} ${o.ja.ic} vs ${D.name} 회피 ${showR(b)}/${tB} ${o.jb.ic}`;
  if(o.win==="a"){const dm=withL("피해"+K,()=>rollDamage(A,ai,D,false,opt.manDmg));return{line:`${line0} → 명중 (${o.why}) · ${dm.txt} → ${D.name} HP ${D.hp}/${D.hpMax}${dm.note}${countSuccess(A,ai.skill)}`,hit:true,dmg:dm.dmg}}
  let line=`${line0} → 빗나감 (${o.why})${o.jb.crit?" · 완벽 회피 (다음 행동 유리)":""}${o.jb.fumble?" · 회피 대실패 (다음 회피 불리)":""}${o.ja.fumble?" · 💀 공격 대실패":""}`;
  if(o.jb.crit)D.advNext=true;if(o.jb.fumble)D.disEva=true;if(o.jb.ok)line+=countSuccess(D,"회피");
  const melee=ai.type==="melee"||ai.type==="finesse";/* 잔상(민첩 15, 항상): 모든 반격 유리 + 원거리도 반격 가능 (skills.md 4장) */const zan=Combatant.of(D).hasZanzo();
  if(!opt.counter&&(melee||(zan&&ai.type==="ranged"))&&o.jb.ok&&canCounter(D)&&D.hp>0&&!helpless(D))return{line:line+` · 🔄 반격 기회! ${A.name}의 차례가 끝난다`,counter:true,cAdv:o.jb.crit||zan};
  return{line,fumble:o.ja.fumble}}
/** 반격에 쓸 무기 번호: 첫 근접 무기, 없으면 -1(맨손). 반격은 근접 공격이다 (rules_core 10장, 잔상도 "파고들어"). */
export function counterWeapon(e){if(!e||e.kind!=="pc")return 0;return e.weapons.findIndex(w=>w.type!=="ranged"&&w.type!=="spell")}
/** 공격 굴림의 규칙상 유리·불리 제안 (공포·무거운 무기·다룰 수 없는 갑옷). 완벽 회피 후 유리는 doAttack이 따로 더하므로 뺀다. GM이 끌 수 있게 UI에서 체크박스로 보인다. */
export function atkAdvSuggest(A,wi){const ai=atkInfo(A,wi);return autoAdv(A,{attack:true,heavy:ai.heavy}).filter(x=>x.l!=="완벽 회피 후 유리")}
/** 공격 대성공(c)·대실패(f) 사건 예시 3개 (rules_core 5장 "GM이 한 구절로 밝힌다") */
export function fxSuggest(k){const pool=[...(CRITFX.전투[k]||[])];const o=[];while(o.length<3&&pool.length)o.push(pool.splice(d(pool.length)-1,1)[0]);return o}
/** 공격 행동 1회 (추가 공격 포함). 굴린 눈을 기록해 운명 포인트 다시 굴림(fateReroll)에 쓴다. 출력: 로그 줄 배열 + res/A/D/chain/rolls/pre/args */
export function doAttack(aid,wi,did,opt={}){const pre=S?JSON.stringify(S):null;const {out,rec}=recordRolls(()=>attackAction(aid,wi,did,opt));
  if(out&&rec){out.rolls=rec;out.pre=pre;out.args=[aid,wi,did,opt];out.fated=opt._fated||[]}return out}
/** 운명 포인트로 굴림 하나(label: "명중k"·"회피k")를 다시 굴린다 (rules_core 8장). 굴림 주인이 PC이고 운명 포인트가 있어야 한다.
 *  공격 직전 상태로 되돌린 뒤 나머지 눈은 그대로 재생하고 그 굴림만 새로 굴린다 — 두 번째 결과로 확정. 출력: 새 결과(L) 또는 null */
export function fateReroll(L,label){if(!L||!L.rolls||!L.pre||(L.fated||[]).includes(label))return null;
  if(!L.rolls.some(x=>x.l===label))return null;
  const own=/^명중/.test(label)?L.A:/^회피/.test(label)?L.D:null;const P=own&&byId(own);if(!P||P.kind!=="pc"||!(P.fate>0))return null;
  const [aid,wi,did,opt]=L.args;setS(JSON.parse(L.pre));const P2=byId(own);P2.fate--;
  log(`🎲 ${P2.name} 운명 포인트 사용 → ${label} 다시 굴림 (남은 ${P2.fate})`,{k:"전투"});
  const out=replayRolls(L.rolls,label,()=>doAttack(aid,wi,did,{...opt,_fated:[...(L.fated||[]),label]}));
  if(out){out.fated=[...(L.fated||[]),label];/* 다음 다시 굴림은 이 결과 직전(=운명 포인트를 쓴 상태)에서 */}return out}
function attackAction(aid,wi,did,opt){const A=byId(aid),D=byId(did);if(!A||!D)return;const W=A.kind==="pc"&&wi!==-1?(A.weapons[wi]||A.weapons[0]):null;const ammo=W?ammoFor(W):null;let stk=null;
  if(ammo){stk=ammoStack(A,ammo);if(!stk||stk.q<=0){hooks.toast(`${A.name}: ${ammo}이(가) 없어 ${W.n}을(를) 쏠 수 없습니다. 다른 무기를 고르거나 ${ammo}을(를) 구하세요.`,4000);
    if(opt.counter&&S.combat&&S.combat.counter){S.combat.counter=null;log(`🔄 ${A.name}: ${ammo}이(가) 없어 반격하지 못했다`,{k:"전투"})}return}}
  snap();const C=S.combat;const ai=atkInfo(A,wi);
  if(A.kind==="pc"&&ai.type!=="ranged"&&ai.type!=="spell"&&opt.power){const ps=statSkills(A).find(x=>x.stat==="힘");if(ps&&ps.n!=="대지 가르기"){ai.parts.push({l:ps.n,v:-2,kind:"adj"});ai.bonusDie=ps.n==="강타"?"1D4":"1D8";ai.bonusLbl=ps.n}}
  const n=opt.counter?(C&&C.counter?C.counter.n:attacksOf(A)):attacksOf(A)+(opt.flurry?1:0);const L=[];const RS=[];let countered=null;
  if(opt.flurry)ai.parts.push({l:"연격",v:-3,kind:"adj"});
  let shot=0;for(let k=0;k<n;k++){if(D.hp<=0)break;if(stk){if(stk.q<=0){L.push(`🏹 ${A.name}: ${ammo}이(가) 떨어져 남은 공격을 못 한다`);break}stk.q--;shot++}const r=attackOnce(A,ai,D,{...opt,k:k+1,aAdv:(opt.aAdv||0)+(A.advNext?1:0)});A.advNext=false;L.push(r.line);RS.push(r);if(r.counter){countered=r;break}}
  if(stk){L.push(`🏹 ${A.name} ${ammo} −${shot} → 남은 ${ammo} ${stk.q}`);if(stk.q<=0)A.items.splice(A.items.indexOf(stk),1)}
  const head=n>1?`(${n}회 공격)`:"";logs(L.map((l,i)=>i===0&&head?head+" "+l:l),{k:"공격",who:A.name});
  if(C&&!opt.counter){C.acts=Math.max(0,C.acts-1);if(countered){C.acts=0;C.move=0;C.bonus=0;C.counter={by:D.id,vs:A.id,adv:countered.cAdv,n:attacksOf(D)}}}
  if(C&&opt.counter)C.counter=null;
  L.res=RS;L.A=A.id;L.D=D.id;L.counterAtk=!!opt.counter;
  /* 적 반격도 GM이 고른다 (rules_core 10장 "원하지 않으면 반격하지 않아도 된다"). 설정 autoFoeCounter=true면 즉시 실행 */
  if(countered&&D.kind==="foe"&&!opt.counter&&(!C||SETTINGS.autoFoeCounter)){const L2=attackAction(D.id,0,A.id,{noEvade:true,counter:true,aAdv:countered.cAdv?1:0});L.chain=L2}
  saveNow();hooks.render();return L}
export function endCombat(opt={}){const C=S.combat;if(!C)return;snap();const rounds=C.round;const defeated=S.foes.filter(f=>f.hp<=0||opt.allXp);
  const xp=defeated.reduce((a,f)=>a+(f.xp||0),0);const got=S.pcs.filter(p=>C.pcs.includes(p.id)&&!p.dead);
  const L=[`🏁 전투 종료 (${rounds}라운드)`];if(xp)L.push(`☠️ ${defeated.map(f=>`${f.name}(${f.tier} ${f.xp})`).join(", ")} = 경험치 ${xp}`);
  logs(L,{k:"전투",big:true});if(xp)giveXP(got,xp,opt.allXp?"전투 회피·설득":"처치");
  for(const p of S.pcs){p.conds=(p.conds||[]).filter(c=>c.n!=="고양");p.rage=false;p.advNext=false;p.disEva=false}
  S.combat=null;S.foes=S.foes.filter(f=>f.hp>0&&opt.keepAlive);advance(Math.ceil(rounds*6/60),"전투 시간");
  if(defeated.length&&!opt.noLoot)S.lootPrompt=S.dg?S.dg.grade:lvGrade(avgLv());commit()}
