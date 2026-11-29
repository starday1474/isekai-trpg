// engine/create.js — 엔진: 캐릭터 생성 마법사의 규칙 (굴림·능력치·완성) (DOM 없음).
import {STATS} from "../data/base.js";
import {CLS, CLSN, INVOC, SK20, STYLE} from "../data/classes.js";
import {A12, A6, AGE, BEAST, DRAG, ELEM, FEAT, FLOC, GODS, HEIGHT, ORIG, RACES, UNIQ} from "../data/origins.js";
import {ROMAN, WEAPONS} from "../data/rules.js";
import {R5, TOWERS7, TRANS, WAKE} from "../data/world.js";
import {pcount} from "./ai.js";
import {ensurePc, maxMana, normItems} from "./character.js";
import {d, dl, newId, range, rollExpr, rs, withL} from "./dice.js";
import {startingSpells} from "./magic.js";
import {sMod} from "./util.js";
import {hooks} from "../state/hooks.js";
import {log, logs} from "../state/log.js";
import {S, UI, commit, saveNow, snap} from "../state/store.js";

/* ================= CHARACTER CREATION WIZARD ================= */
export const WZSTEPS=["기본 정보","성별·종족·나이","능력치 8D20","외모","출신·클래스","이세계 전이","완성"];
export function wzNew(){const no=S.pcs.length+1;UI.wz={step:0,slot:no,player:S.started?"":`플레이어 ${no}`,name:"",world:"현대 한국",background:"",status:"평민",log:{}};UI.tab="create";hooks.render()}
const addMods=(st,s,src,log)=>{if(!s)return;for(const p of s.split(",")){const m=p.match(/^(.+?)([+-]\d+)$/);if(!m)continue;st[m[1]]+= +m[2];log.push(`${m[1]}${m[2]}(${src})`)}};
export function wzRoll(step,forced){const W=UI.wz;
  if(step===1){const g=dl("성별",6),rr=forced&&forced.race!=null?null:dl("종족",100),ar=dl("나이대",12);const race=forced&&forced.race!=null?RACES[forced.race]:range(RACES,rr),age=range(AGE,ar);
    let sub="",beast=null,godStats=null;if(race[3]==="beast"){const r=d(12);beast=BEAST[r-1];sub=`수인 종류 1D12[${r}] ${beast[0]} (${beast[1]})`}
    if(race[3]==="dragon"){const r=d(10),x=DRAG[r-1];sub=`용의 계열 1D10[${r}] ${x[0]} (${x[1]}, ${x[2]} 숨결)`}
    if(race[3]==="elem"){const r=d(6),x=ELEM[r-1];sub=`원소 1D6[${r}] ${x[0]} (소마법 ${x[1]})`}
    if(race[3]==="god"){let r;do{r=d(6)}while(r===6);godStats=[rs(),rs()];sub=`부모 신 1D6[${r}] ${GODS[r-1]} · 가호 능력치 ${godStats.join(", ")} +2`}
    const ageN=Math.round(race[4]+(race[5]-race[4])*(age[3]*0.25+0.25*d(100)/100));
    W.r1={g,sex:g<=3?"남성":"여성",rr,race,ar,age,ageN,sub,beast,godStats,humanStat:race[1]==="인간"?rs():null};
    W.log[1]=`성별 1D6[${g}] ${W.r1.sex} · 종족 ${rr?`1D100[${rr===100?"00":rr}]`:"(GM 지정)"} ${race[1]} · 나이대 1D12[${ar}] ${age[1]} (${ageN}세)${sub?" · "+sub:""}\n종족 특징: ${race[6]}`;W.r2=null}
  if(step===2){const raw={};STATS.forEach(s=>raw[s]=dl(s,20));W.r2={raw};W.log[2]=`8D20: ${STATS.map(s=>`${s}[${raw[s]}]`).join(" ")}`}
  if(step===3){const race=W.r1.race;const h2=withL("키",()=>rollExpr("2D6")).sum+(race[1]==="거인 혈통"?4:0);const ap=k=>A12[k][d(12)-1];const two=k=>{const a=[];while(a.length<2){const r=d(12);if(r<12)a.push(A12[k][r-1])}return a};
    const hairc=(()=>{const r=d(12);return r===12?two("머리색").join("·")+" 섞임":A12.머리색[r-1]})();const eyec=(()=>{const r=d(12);return r===12?"오드아이("+two("눈색").join("/")+")":A12.눈색[r-1]})();
    const m1=d(12),m2=d(12);const mood=m1===m2?`아주 ${A12.분위기[m1-1]}`:`${A12.분위기[m1-1]}, ${A12.분위기[m2-1]}`;
    const fc=d(6);let nf=fc<=2?1:fc<=5?2:3;let uniq="";if(race[1]==="인간")nf++;else if(UNIQ[race[1]])uniq=UNIQ[race[1]].split(",")[d(6)-1];
    const feats=[];for(let i=0;i<nf;i++){const k=d(12),l=d(12);feats.push([8,10,11,12].includes(k)?FEAT[k-1]:`${FLOC[l-1]}의 ${FEAT[k-1]}`)}
    W.r3={look:`키 ${range(HEIGHT,h2)[1]} · ${ap("체형")} 체형 · ${ap("피부")} ${race[1]==="수인"?"털":race[1]==="용인"?"비늘":"피부"}\n${A6.길이[d(6)-1]} 길이의 ${A6.결[d(6)-1]} ${hairc} 머리 · ${A6.눈매[d(6)-1]} ${eyec} 눈 · ${A6.얼굴형[d(6)-1]} 얼굴, ${ap("이목구비")}\n분위기: ${mood} · 특징 ${nf}개: ${feats.join(", ")}${uniq?` · 종족 고유: ${uniq}`:""}`};W.log[3]=W.r3.look}
  if(step===4){const or=forced&&forced.orig!=null?forced.orig+1:dl("출신",12),cr=forced&&forced.cls!=null?forced.cls+1:dl("클래스",12);const O=ORIG[or-1],cn=CLSN[cr-1],C=CLS[cn];const ex=[];
    const list=C.sk==="*"?SK20:C.sk.split(",");const chosen=[];while(chosen.length<C.n){const n=C.sk==="*"?SK20[d(20)-1]:list[d(list.length)-1];if(!chosen.includes(n))chosen.push(n)}ex.push(`클래스 스킬 ${C.n}개: ${chosen.join(", ")}`);
    let rnd=null;if(W.r1.race[3]==="human"){rnd=SK20[d(20)-1];ex.push(`종족 무작위 스킬 1D20: ${rnd}`)}
    let eq=C.eq,style="",master=null;if(cn==="파이터"){const r=d(6);eq=r<=3?"롱소드,손도끼|사슬 셔츠|1|손도끼 2개":"장궁,숏소드|가죽|0|화살 20개, 숏소드 2개";ex.push(`시작 장비 1D6[${r}]`);const s=d(4);style=STYLE[s-1];ex.push(`전투 스타일 1D4[${s}] ${style}`);const w=d(2);master=w===1?"근접 전투":"원거리 전투";ex.push(`무기의 달인 1D2[${w}] ${master}`)}
    let invoc="";if(cn==="워락"){const r=d(8);invoc=INVOC[r-1];ex.push(`비술 1D8[${r}] ${invoc}`)}
    W.r4={or,cr,O,cn,C,chosen,rnd,eq,style,master,invoc,specRolls:cn==="로그"?2:0};W.log[4]=`출신 1D12[${or}] ${O[0]} (스킬 ${O[1]}, 물품 ${O[2]}, 금화 ${O[3]})\n클래스 1D12[${cr}] ${cn} (히트 다이 D${C.hd}${C.cast?`, ${C.cast===2?"완전":"반"} 시전 ${C.ss}`:""}) · ${C.ab}\n${ex.join(" · ")}`}
  if(step===5){W.r5=transfer();W.log[5]=W.r5.txt}
  W.built=null;W.gmForced=W.gmForced||!!forced}
function transfer(){const m=dl("전이 방식",12),rg=dl("지역",6),w=dl("깨어난 곳",12);let region=rg<=5?R5[rg-1]:null;let sub="";
  if(rg===6){const s=d(6);region=s<=4?"세계수 · 뿌리 둘레":s===5?"천계":"마계 · 변경";sub=` (다른 진영 경계 1D6[${s}])`}
  let wake=WAKE[w-1],extra="",hpLoss=0;if([2,3,8,10].includes(m))sub=" (전이 방식이 장소를 정함)";
  if(m===2){region="중앙 평원";wake="왕도 소환의 방, 붉은 마탑주와 궁정 사람들 앞"}
  if(m===3){let t;do{t=d(8)}while(t===8);const tw=TOWERS7[t-1];region=tw.match(/\((.+)\)/)[1].replace(" 경계","").replace("왕도","중앙 평원");wake=`${tw} 실험실 (1D8[${t}])`}
  if(m===4){let r;do{r=d(6)}while(r===6);extra=` · 부른 신 ${GODS[r-1]}`;wake=`${GODS[r-1]}의 신전이나 성지 근처`}
  if(m===5)extra=" · 원래 세계의 기계 파편이 함께 떨어져 있음";if(m===6)extra=" · 균열 흔적을 조사하러 마탑이나 교단이 옴";
  if(m===8){region="동부 황무지";wake="마왕군 잔당의 의식장"}if(m===9){hpLoss=d(4);extra=` · 추락 충격 HP −${hpLoss}`}
  if(m===10){region="세계수 · 뿌리 둘레";wake="세계수 뿌리 둘레, 수호단 정찰대 앞"}if(m===11)wake="시작 지역의 분쟁지나 전투 한복판";if(m===12)extra=" · 배경 이야기에 맞는 방식과 장소";
  return{m,region,wake,hpLoss,how:TRANS[m-1],txt:`전이 방식 1D12[${m}] ${TRANS[m-1]} · 시작 지역 1D6[${rg}] ${region}${sub}\n깨어나는 곳 1D12[${w}] ${wake}${extra}`}}
export function wzStats(){const W=UI.wz;const st={...W.r2.raw};const ml=[];const race=W.r1.race;addMods(st,race[2],race[1],ml);
  if(W.r1.humanStat){st[W.r1.humanStat]+=1;ml.push(`${W.r1.humanStat}+1(인간)`)}if(W.r1.beast)addMods(st,W.r1.beast[1],W.r1.beast[0],ml);
  if(W.r1.godStats)W.r1.godStats.forEach(s=>{st[s]+=2;ml.push(`${s}+2(반신)`)});addMods(st,W.r1.age[2],W.r1.age[1],ml);STATS.forEach(s=>{if(st[s]<1)st[s]=1});return{st,ml}}
export function wzBuild(){const W=UI.wz;const{st}=wzStats();const R=W.r4;const C=R.C;const race=W.r1.race;
  const skills=[];const addSk=n=>{const s=skills.find(x=>x.n===n);if(s)s.g=Math.min(2,s.g+1);else skills.push({n,g:1,c:0})};
  addSk("회피");R.O[1].split(",").forEach(addSk);C.cb.forEach(addSk);R.chosen.forEach(addSk);if(C.cast)addSk("주문 시전");if(R.rnd)addSk(R.rnd);
  if(R.master){const s=skills.find(x=>x.n===R.master);s.g=Math.min(4,s.g+1)}
  const specs=[];for(let k=0;k<R.specRolls;k++){const own=skills.filter(s=>s.g>=1&&s.g<4);const s=own[d(own.length)-1];s.g++;specs.push(`${s.n} ${ROMAN[s.g]}`)}
  const [wpn,arm,shield,items]=R.eq.split("|");
  const weapons=wpn.split(",").map(n=>n==="맨손(무술)"?{n:"맨손(무술)",die:"1D6",type:"finesse",grade:0}:{n,die:WEAPONS[n][0],type:WEAPONS[n][1],grade:0});
  const hpMax=st.체력+C.hd;
  let evaBonus=0;if(R.style.startsWith("방어")&&arm!=="없음")evaBonus+=1;if(R.cn==="바바리안"&&arm==="없음")evaBonus+=Math.max(0,sMod(st.체력));if(R.cn==="몽크")evaBonus+=Math.max(0,sMod(st.지혜));
  const e={id:newId(),kind:"pc",player:W.player||"",name:W.name||`이름 미정`,sex:W.r1.sex,age:W.r1.ageN,ageBand:W.r1.age[1],race:race[1]+(W.r1.beast?`(${W.r1.beast[0]})`:""),raceSub:W.r1.sub,raceTrait:race[6],
    world:W.world,background:W.background,status:W.status,look:W.r3.look,origin:R.O[0],originItems:R.O[2],cls:R.cn,sub:null,lv:1,xp:0,stats:st,hp:hpMax,hpMax,hd:C.hd,hdLeft:1,mana:0,manaMax:0,fate:3,
    skills,weapons,armor:arm,armorGrade:0,shield:shield==="1",evaBonus,style:R.style,invoc:R.invoc,items:normItems(items.split(",").concat(R.O[2].split(",")).map(s=>s.trim()).filter(Boolean)),gold:R.O[3],conds:[],rep:{},spells:[],cantrips:[],note:"",gmNote:"",transfer:W.r5,created:Date.now()};
  ensurePc(e);e.manaMax=maxMana(e);e.mana=e.manaMax;let spl="";if(C.cast)spl=startingSpells(e);
  if(C.cast)e.weapons.push({n:"주문 공격",die:e.cls==="워락"?"1D10":"1D8",type:"spell",stat:C.ss,grade:0});
  if(W.r5.hpLoss)e.hp=Math.max(1,e.hp-W.r5.hpLoss);e.creationTxt=[W.log[1],W.log[2],W.log[4],specs.length?`전문화: ${specs.join(", ")}`:"",spl,W.log[5]].filter(Boolean).join("\n");return e}
export function wzFinish(){const W=UI.wz;if(!W.name.trim()){hooks.toast("이름을 정해 주세요.");return}snap();const e=W.built||wzBuild();e.name=W.name.trim();S.pcs.push(e);
  logs([{t:`🧬 새 캐릭터: ${e.name} (${e.player?e.player+" · ":""}${e.race} ${e.cls}) · HP ${e.hp}/${e.hpMax}${e.manaMax?` · 마나 ${e.manaMax}`:""} · 운명 포인트 3${W.gmForced?" · GM 지정 항목 있음":""}`,big:true},e.creationTxt],{k:"생성"});
  if(S.started&&S.pcs.length>1)log(`🌀 ${e.name}의 합류는 GM이 이야기에 맞는 때에 정합니다.`,{k:"생성"});
  UI.wz=null;UI.selPc=e.id;UI.tab=S.started?"chars":"play";
  if(!S.started&&S.pcs.length<pcount()){saveNow();hooks.toast(`✔ ${e.name} 완성! 이제 플레이어 ${S.pcs.length+1}/${pcount()} 차례`);wzNew();return}commit()}
