// engine/magic.js — 엔진: 주문 데이터, 시전, 습득 (DOM 없음).
import {SPELLS, SPFAM, SPGRADE, START_SPELLS} from "../data/rules.js";
import {addCond, armorOk, autoMods, byId, castBase, casterType, countSuccess, evaParts, has, helpless, resistBase, rmCond, topGrade} from "./character.js";
import {formulaTxt} from "./check.js";
import {applyDamage} from "./combat.js";
import {d, d20, diceTxt, fmtT, judge, opposed, rollExpr, showR, target, withL} from "./dice.js";
import {sMod} from "./util.js";
import {realmOf} from "./world.js";
import {hooks} from "../state/hooks.js";
import {logs} from "../state/log.js";
import {S, saveNow, snap} from "../state/store.js";
import {MAGIC} from "../config/rules.js";
import {SPELL_TYPES} from "./registry.js";

/* ================= SPELLS ================= */
export function spellData(name){for(const fam in SPELLS)for(const g in SPELLS[fam])for(const s of SPELLS[fam][g]){const p=s.split("|");if(p[0]===name)return{name:p[0],type:p[1],dice:p[2],cond:p[3],desc:p[4],grade:+g,fam}}return null}
export function cantripDice(dice,lv){const n=lv>=17?4:lv>=11?3:lv>=5?2:1;return dice.replace(/^1D/,n+"D")}
export function knownSpells(e){return[...e.cantrips,...e.spells].map(spellData).filter(Boolean)}
/** 주문 시전. opt: {adv, man, mod, force}. 다룰 수 없는 갑옷이면 시전하지 않고 {blocked:"armor"}를 돌려준다 (rules_core 10장) — GM이 확인하면 force:true로 강행. */
export function castSpell(cid,name,tids,opt={}){const A=byId(cid);const sp=spellData(name);if(!A||!sp)return;const C=S.combat;const L=[];
  const cost=SPGRADE[sp.grade][0];if(A.mana<cost){hooks.toast("마나가 모자랍니다.");return}
  if(!armorOk(A)&&!opt.force)return{blocked:"armor",msg:`${A.name}은(는) 다룰 수 없는 갑옷(${A.armor}${A.shield?"·방패":""})을 입어 주문을 쓸 수 없습니다 (rules_core 10장).`};
  snap();if(!armorOk(A))L.push(`   ⚠️ [GM 강행] 다룰 수 없는 갑옷을 입고 시전`);
  const cb=castBase(A);const ctx={divine:sp.fam==="신성",nature:sp.fam==="자연"};const P=[...cb.parts,{l:`${sp.grade}등급`,v:SPGRADE[sp.grade][1],kind:"adj"},...autoMods(A,cb.stat,"주문 시전",ctx).filter(m=>m.on)];
  if(opt.mod)P.push({l:"보정",v:opt.mod,kind:"adj"});const T=target(cb.base,P);const ft=formulaTxt(cb.base,cb.stat,P,T);
  const targets=tids.map(byId).filter(Boolean);let dice=sp.dice||"";if(sp.grade===0&&dice)dice=cantripDice(dice,A.lv);dice=dice.replace("+M",(sMod(A.stats[cb.stat])>=0?"+":"")+sMod(A.stats[cb.stat]));
  const freeCast=sp.grade===0&&sp.type!=="공격";let x=null,j={ok:true};
  if(!freeCast&&sp.type!=="공격"&&sp.type!=="범위"&&sp.type!=="상태"){x=withL("시전",()=>d20(opt.adv,opt.man));j=judge(x.r,T.t)}
  if(sp.type==="공격"||sp.type==="범위"||sp.type==="상태"){x=withL("시전",()=>d20(opt.adv,opt.man));j=judge(x.r,T.t)}
  L.push(`✨ ${A.name} ${sp.name} (${sp.grade?sp.grade+"등급":"소마법"}·${sp.type}) ${x?`${showR(x)}/${fmtT(T)} ${j.ic} ${j.label}`:"판정 없음"}\n   ${ft}`);
  let manaUse=cost;if(x){if(j.crit)manaUse=MAGIC.critCost(cost);else if(!j.ok&&!j.fumble)manaUse=MAGIC.failCost(cost)}/* rules_core 11장 */
  /* 공격 주문의 대성공도 '시전 대성공'(11장)으로 친다: 마나 0 + 피해 주사위 MAGIC.critExtraDice개. 회피와의 대항은 그대로(대성공이 이김). review.md M6 해석 */const extra=j.crit&&sp.dice?MAGIC.critExtraDice:0;
  const dmgRoll=()=>{const r=withL("효과",()=>rollExpr(dice,1,extra));let s=r.sum;let fire="";if(realmOf(S.region)==="마계"&&/화염|불|작열/.test(sp.name)){const f=d(6);s+=f;fire=` +화염 1D6[${f}]`}return{r,s,txt:diceTxt(r)+fire}};
  const st=SPELL_TYPES.get(sp.type)||SPELL_TYPES.get("지원");
  if(st.always||j.ok)st.resolve({A,sp,T,x,j,targets,dice,extra,dmgRoll,L});/* 주문 종류별 효과는 아래 SPELL_TYPES 등록 참고 */
  if(j.crit&&x)L.push("   🌟 시전 대성공: 마나를 쓰지 않음, 피해 주사위 1개 추가 (또는 GM이 지속 2배로)");
  if(j.fumble&&A.cls==="클레릭"){manaUse=MAGIC.failCost(cost);L.push("   💀 시전 대실패 → 🙏 신의 응답: 일반 실패로 (마나 절반)")}/* classes_levels.md 클레릭 1레벨 */
  else if(j.fumble){manaUse=MAGIC.fumbleCost(cost);L.push("   💀 시전 대실패: 마나를 모두 씀");if(sp.grade===5&&sp.dice){const r=rollExpr(sp.dice);const v=Math.floor(r.sum/2);A.hp=Math.max(0,A.hp-v);L.push(`   반동 피해 ${v} → HP ${A.hp}/${A.hpMax}`)}}
  A.mana-=manaUse;if(cost)L.push(`   🔷 마나 −${manaUse} → ${A.mana}/${A.manaMax}`);if(j.ok&&x)L[0]+=countSuccess(A,"주문 시전");
  logs(L,{k:"시전",who:A.name});if(C){C.acts=Math.max(0,C.acts-1)}saveNow();hooks.render()}
export function learnSpell(e,n=1){const fam=SPFAM[e.cls];if(!fam)return"";const top=topGrade(e);const pool=[];for(let g=1;g<=top;g++)for(const s of SPELLS[fam][g]){const nm=s.split("|")[0];if(!e.spells.includes(nm))pool.push(nm)}
  if(!pool.length)return"새로 배울 주문 없음";const six=[];const p=[...pool];while(six.length<6&&p.length)six.push(p.splice(d(p.length)-1,1)[0]);const got=[];const rolls=[];
  for(let k=0;k<n&&six.length;k++){let r;do{r=d(six.length)}while(rolls.includes(r)&&rolls.length<six.length);rolls.push(r);got.push(six[r-1])}
  e.spells.push(...got.filter(g=>!e.spells.includes(g)));return`새 주문: 후보 ${six.join(", ")} 중 1D6[${rolls.join(",")}] → ${got.join(", ")}`}
export function startingSpells(e){const fam=SPFAM[e.cls];if(!fam)return"";const L=[];
  if(casterType(e)===2){const c=SPELLS[fam][0].map(s=>s.split("|")[0]);const got=[];while(got.length<3){const r=d(6);if(!got.includes(c[r-1]))got.push(c[r-1])}e.cantrips=got;L.push(`소마법: ${got.join(", ")}`)}
  const n=START_SPELLS[e.cls]||0;const c1=SPELLS[fam][1].map(s=>s.split("|")[0]);const got=[];while(got.length<Math.min(n,6)){const r=d(6);if(!got.includes(c1[r-1]))got.push(c1[r-1])}e.spells=got;L.push(`1등급 주문 ${n}개: ${got.join(", ")}`);
  if(e.cls==="워락"&&!e.cantrips.includes("섬뜩한 화살")){e.cantrips.unshift("섬뜩한 화살")}return L.join(" · ")}
SPELLS.비전[0].push("섬뜩한 화살|공격|1D10||워락의 계약 화살");

/* ===== 주문 종류 처리기 (전략 패턴, rules_core.md 11장) =====
 * 계약: resolve(ctx) — ctx={A:시전자, sp:주문 데이터, T:시전 목표값, x:시전 굴림, j:판정, targets, dice, extra, dmgRoll(), L:로그 배열}
 * always:true 면 시전 판정 실패여도 호출된다(공격 주문은 굴림 자체로 회피와 대항). 새 종류 = SPELL_TYPES.register("이름",{resolve}) */
/** 대상 회피와 대항할 때 쓰는 회피 목표값 (시전 쪽 압도를 뺀다) */
const evaVs=(D,T)=>{const ep=evaParts(D);const dT=target(ep.base,ep.parts);return{dT,tB:Math.max(1,dT.t-T.ov)}};
SPELL_TYPES
  /** 공격: 대상마다 회피와 대항, 이기면 피해. 무력한 대상은 회피 없음 */
  .register("공격",{always:true,resolve({A,T,x,j,targets,dmgRoll,L}){for(const D of targets){if(helpless(D)){if(j.ok){const dm=dmgRoll();const res=applyDamage(D,dm.s,false);L.push(`   → ${D.name} (회피 없음) 피해 ${dm.txt} = ${res.v} · HP ${D.hp}/${D.hpMax}${res.note}`)}continue}
      const{dT,tB}=evaVs(D,T);const b=d20(0);const o=opposed({r:x.r,t:T.t},{r:b.r,t:tB});
      if(o.win==="a"){const dm=dmgRoll();const res=applyDamage(D,dm.s,false);L.push(`   → vs ${D.name} 회피 ${showR(b)}/${dT.t} ${o.jb.ic} · 명중 · 피해 ${dm.txt} = ${res.v} · HP ${D.hp}/${D.hpMax}${res.note}`)}
      else L.push(`   → vs ${D.name} 회피 ${showR(b)}/${dT.t} ${o.jb.ic} · 빗나감 (${o.why})`)}}})
  /** 범위: 피해 한 번 굴림, 대상마다 회피 대항 — 회피가 이기면 절반 */
  .register("범위",{resolve({T,x,targets,dmgRoll,L}){const dm=dmgRoll();L.push(`   피해 ${dm.txt}`);for(const D of targets){const{dT,tB}=evaVs(D,T);const b=d20(0);const o=opposed({r:x.r,t:T.t},{r:b.r,t:tB});
      const v=o.win==="a"?dm.s:Math.floor(dm.s/2);const res=applyDamage(D,v,false);L.push(`   → ${D.name} 회피 ${showR(b)}/${dT.t} ${o.jb.ic} ${o.win==="a"?"전부":"절반"} ${res.v} · HP ${D.hp}/${D.hpMax}${res.note}`)}}})
  /** 자동: 대상마다 자동 명중 (마법 화살 등) */
  .register("자동",{resolve({targets,dmgRoll,L}){for(const D of targets){const dm=dmgRoll();const res=applyDamage(D,dm.s,false);L.push(`   → ${D.name} 자동 명중 ${dm.txt} = ${res.v} · HP ${D.hp}/${D.hpMax}${res.note}`)}}})
  /** 상태: 시전 굴림 vs 대상 저항(6장) — 이기면 상태이상 */
  .register("상태",{resolve({A,sp,T,x,targets,L}){const kind=/신체/.test(sp.desc)?"신체":/붙잡기/.test(sp.desc)?"붙잡기":"정신";for(const D of targets){const R=resistBase(D,kind);const rT=target(R.base,R.parts);const b=d20(0);const o=opposed({r:x.r,t:T.t},{r:b.r,t:Math.max(1,rT.t-T.ov)});
      if(o.win==="a"){L.push(`   → ${D.name} ${kind} 저항 ${showR(b)}/${rT.t} ${o.jb.ic} · 걸림${sp.cond?" · "+addCond(D,sp.cond,sp.cond==="매혹"?A.id:0):" · "+sp.desc}`)}else L.push(`   → ${D.name} ${kind} 저항 ${showR(b)}/${rT.t} ${o.jb.ic} · 버텨 냄`)}}})
  /** 치유: 회복 굴림, 빈사에서 깨움, 2등급 이상은 골절 치료 */
  .register("치유",{resolve({sp,dice,extra,targets,L}){for(const D of targets){const r=withL("효과",()=>rollExpr(dice,1,extra));const b=D.hp;D.hp=Math.min(D.hpMax,D.hp+Math.max(1,r.sum));let n="";if(has(D,"빈사")){rmCond(D,"빈사");if(D.hp<1)D.hp=1;n=" · 빈사에서 깨어남"}if(sp.grade>=2&&rmCond(D,"골절"))n+=" · 골절 치료";L.push(`   → ${D.name} 회복 ${diceTxt(r)} · HP ${b}→${D.hp}/${D.hpMax}${n}`)}}})
  /** 지원(그 밖의 모든 종류): 설명대로 효과, 상태 부여·해제 */
  .register("지원",{resolve({sp,targets,L}){for(const D of targets){let n="";if(sp.cond)n=addCond(D,sp.cond);if(/저주 하나를 푼다/.test(sp.desc)&&rmCond(D,"저주"))n="저주 해제";if(/중독/.test(sp.desc)&&sp.name==="회복"){rmCond(D,"중독")||rmCond(D,"골절");n="중독·골절 하나 해제"}if(/HP 1로|안정/.test(sp.desc)&&has(D,"빈사")){rmCond(D,"빈사");D.hp=Math.max(1,D.hp);n="빈사에서 HP 1로"}L.push(`   → ${D.name}: ${sp.desc}${n?" · "+n:""}`)}if(!targets.length)L.push(`   효과: ${sp.desc}`)}});
