// engine/dice.js — 엔진: 주사위, 수식 굴림, 목표값·판정·대항 판정, 직접 입력 주사위 큐 (DOM 없음).
import {STATS} from "../data/base.js";
import {sg} from "./util.js";
import {CHECK} from "../config/rules.js";

/* manual dice: MQ = {label:[values]} filled from the "직접 입력" window; d() under label DLBL takes the next value */
let MQ=null,DLBL="",MQHIT=0,REC=null,REPLAY=false;
/* 난수 원천. 기본은 crypto(편향 없는 정수). 테스트는 setRng(seeded(n))로 바꿔 결과를 재현한다. rng()는 [0,1) 실수를 돌려준다. */
let RNG=null;
/** 난수 원천을 바꾼다. 입력: ()=>[0,1) 함수 또는 null(기본 crypto 복귀). 출력: 이전 원천. */
export function setRng(f){const o=RNG;RNG=f||null;return o}
/** 시드 고정 난수(mulberry32). 같은 시드 → 같은 수열. 테스트·재현용. */
export function seeded(seed){let a=seed>>>0;return()=>{a=a+0x6D2B79F5>>>0;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}}
function rawDie(s){if(RNG)return Math.min(s,Math.floor(RNG()*s)+1);const a=new Uint32Array(1);const lim=Math.floor(0x100000000/s)*s;let x;do{crypto.getRandomValues(a);x=a[0]}while(x>=lim);return x%s+1}
/** s면체 주사위 1개. "직접 입력" 큐(MQ)에 현재 라벨 값이 있으면 그 값을 먼저 쓴다. */
export function d(s){s=Math.max(1,Math.floor(s));let v=null;if(MQ&&(DLBL||REPLAY)&&MQ[DLBL]&&MQ[DLBL].length){const q=MQ[DLBL].shift();if(q>=1&&q<=s){if(!REPLAY)MQHIT++;v=q}}if(v==null)v=rawDie(s);if(REC)REC.push({l:DLBL,v});return v}
/** f를 실행하며 굴린 눈을 모두 기록한다 ({l:라벨,v:눈}). 이미 기록 중이면 바깥 기록에 이어 붙인다. 출력: {out, rec} */
export function recordRolls(f){if(REC)return{out:f(),rec:null};REC=[];try{const out=f();return{out,rec:REC}}finally{REC=null}}
/** 기록(rec)을 다시 재생하며 f 실행. skip 라벨의 눈만 새로 굴린다 (운명 포인트 다시 굴림, rules_core 8장). 재생 값은 (실물)로 표시하지 않는다. */
export function replayRolls(rec,skip,f){const Q={};for(const x of rec||[])if(x.l!==skip)(Q[x.l]=Q[x.l]||[]).push(x.v);const om=MQ,or=REPLAY;MQ=Q;REPLAY=true;try{return f()}finally{MQ=om;REPLAY=or}}
export const pick=a=>a[d(a.length)-1];
export const range=(rows,n)=>rows.find(r=>n<=r[0])||rows[rows.length-1];
const d100=()=>d(100);
export const rs=()=>{let r;do{r=d(12)}while(r>8);return STATS[r-1]};
export function newId(){const a=new Uint32Array(2);crypto.getRandomValues(a);return a[0].toString(36)+a[1].toString(36)}
function parseExpr(e){e=String(e).replace(/\s/g,"").toUpperCase().replace(/−/g,"-");const parts=e.match(/[+-]?[^+-]+/g)||[];const dice=[];let flat=0;
  for(const p of parts){const m=p.match(/^([+-]?)(\d*)D(\d+)$/);if(m){dice.push({n:(+m[2]||1)*(m[1]==="-"?-1:1),s:+m[3]})}else if(/^[+-]?\d+$/.test(p))flat+=+p;else return null}return{dice,flat}}
export function rollExpr(e,mult=1,extraDice=0){const p=parseExpr(e);if(!p)return{rolls:[],sum:0,flat:0,expr:e};const rolls=[];let sum=p.flat;
  p.dice.forEach((g,gi)=>{const n=Math.abs(g.n)*mult+(gi===0?extraDice:0);for(let i=0;i<n;i++){const r=d(g.s);rolls.push(r);sum+=Math.sign(g.n)*r}});return{rolls,sum,flat:p.flat,expr:e}}
export const diceTxt=r=>`${r.expr}[${r.rolls.join(",")}]${r.flat?sg(r.flat):""}=${r.sum}`;
/* d20 with adv(+1)/dis(-1); manual value overrides */
/* run f with a manual-dice queue Q (filled by the "직접 입력" window) */
export function withManual(Q,run){MQ=Q;MQHIT=0;try{run()}finally{MQ=null}}
export const dl=(l,s)=>{const o=DLBL;DLBL=l;try{return d(s)}finally{DLBL=o}};
export function withL(l,f){const o=DLBL;DLBL=l;try{return f()}finally{DLBL=o}}
export function d20(adv,manual){const mv=parseInt(manual,10);if(mv>=1&&mv<=20)return{r:mv,raw:[mv],manual:true};const h0=MQHIT;
  if(!adv){const r=d(20);return{r,raw:[r],manual:MQHIT>h0}}const a=d(20),b=d(20);return{r:adv>0?Math.min(a,b):Math.max(a,b),raw:[a,b],adv,manual:MQHIT>h0}}
export const diceSpec=(expr,k,l)=>{const p=parseExpr(expr||"");const o=[];if(p)p.dice.forEach(g=>{for(let i=0;i<Math.abs(g.n);i++)o.push({k,l:`${l} 1D${g.s}${Math.abs(g.n)>1?` #${i+1}`:""}`,s:g.s})});return o};
export const showR=x=>x.raw.length>1?`[${x.raw.join(",")}→${x.r}]`:`[${x.r}]`+(x.manual?"(실물)":"");
/** 목표값 계산 (rules_core.md 3장).
 * 입력: base=기반 스탯, parts=[{l,v,kind:'grade'|'adj'}] (grade=스킬·장비 등급, adj=난이도·상황 보정)
 * 출력: {t:굴릴 목표값(1~19), ov:압도(0~5), raw:자르기 전 값, adj, clamped:±10에서 잘렸는지} */
export function target(base,parts){
  let adj=0,gr=0;for(const p of parts){if(p.kind==="adj")adj+=p.v;else gr+=p.v}
  const L=CHECK.adjClamp;const clamped=Math.max(-L,Math.min(L,adj));const raw=base+gr+clamped;
  return{t:Math.max(CHECK.min,Math.min(CHECK.max,raw)),ov:Math.max(0,Math.min(CHECK.overflowMax,raw-CHECK.max)),raw,adj,clamped:clamped!==adj}}
export const fmtT=x=>x.ov?`19(압도 ${x.ov})`:`${x.t}`;
/** 한 번의 판정 결과 (rules_core.md 5장). 입력: 눈 r, 목표값 t. 출력: {ok,crit?,fumble?,label,cls,ic} */
export function judge(r,t){if(r===CHECK.crit)return{ok:true,crit:true,label:"대성공",cls:"r-crit",ic:"🌟"};if(r===CHECK.fumble)return{ok:false,fumble:true,label:"대실패",cls:"r-fum",ic:"💀"};return r<=t?{ok:true,label:"성공",cls:"r-ok",ic:"✅"}:{ok:false,label:"실패",cls:"r-bad",ic:"❌"}}
/** 대항 판정 (rules_core.md 6장). a=공격·행동 쪽, b=지키는 쪽 {r,t}. 압도는 호출하는 쪽이 t에서 미리 뺀다.
 * 출력: {win:"a"|"b", why, ja, jb} — 동점·둘 다 실패는 지키는 쪽(b). */
export function opposed(a,b){const ja=judge(a.r,a.t),jb=judge(b.r,b.t);
  if(ja.ok&&!jb.ok)return{win:"a",why:"한쪽만 성공",ja,jb};if(!ja.ok&&jb.ok)return{win:"b",why:"한쪽만 성공",ja,jb};
  if(!ja.ok&&!jb.ok)return{win:"b",why:"둘 다 실패, 지키는 쪽",ja,jb};
  if(ja.crit&&!jb.crit)return{win:"a",why:"대성공",ja,jb};if(jb.crit&&!ja.crit)return{win:"b",why:"대성공",ja,jb};
  if(a.r>b.r)return{win:"a",why:"높은 눈",ja,jb};if(b.r>a.r)return{win:"b",why:"높은 눈",ja,jb};return{win:"b",why:"동점, 지키는 쪽",ja,jb}}
export const d4=()=>d(4),d6=()=>d(6);
