// engine/dice.js — 엔진: 주사위, 수식 굴림, 목표값·판정·대항 판정, 직접 입력 주사위 큐 (DOM 없음).
import {STATS} from "../data/base.js";
import {sg} from "./util.js";

/* manual dice: MQ = {label:[values]} filled from the "직접 입력" window; d() under label DLBL takes the next value */
let MQ=null,DLBL="",MQHIT=0;
export function d(s){s=Math.max(1,Math.floor(s));if(MQ&&DLBL&&MQ[DLBL]&&MQ[DLBL].length){const v=MQ[DLBL].shift();if(v>=1&&v<=s){MQHIT++;return v}}const a=new Uint32Array(1);const lim=Math.floor(0x100000000/s)*s;let x;do{crypto.getRandomValues(a);x=a[0]}while(x>=lim);return x%s+1}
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
export function target(base,parts){/* parts: [{l,v,kind:'grade'|'adj'}] adj summed & clamped ±10 */
  let adj=0,gr=0;for(const p of parts){if(p.kind==="adj")adj+=p.v;else gr+=p.v}
  const clamped=Math.max(-10,Math.min(10,adj));const raw=base+gr+clamped;
  return{t:Math.max(1,Math.min(19,raw)),ov:Math.max(0,Math.min(5,raw-19)),raw,adj,clamped:clamped!==adj}}
export const fmtT=x=>x.ov?`19(압도 ${x.ov})`:`${x.t}`;
export function judge(r,t){if(r===1)return{ok:true,crit:true,label:"대성공",cls:"r-crit",ic:"🌟"};if(r===20)return{ok:false,fumble:true,label:"대실패",cls:"r-fum",ic:"💀"};return r<=t?{ok:true,label:"성공",cls:"r-ok",ic:"✅"}:{ok:false,label:"실패",cls:"r-bad",ic:"❌"}}
export function opposed(a,b){const ja=judge(a.r,a.t),jb=judge(b.r,b.t);
  if(ja.ok&&!jb.ok)return{win:"a",why:"한쪽만 성공",ja,jb};if(!ja.ok&&jb.ok)return{win:"b",why:"한쪽만 성공",ja,jb};
  if(!ja.ok&&!jb.ok)return{win:"b",why:"둘 다 실패, 지키는 쪽",ja,jb};
  if(ja.crit&&!jb.crit)return{win:"a",why:"대성공",ja,jb};if(jb.crit&&!ja.crit)return{win:"b",why:"대성공",ja,jb};
  if(a.r>b.r)return{win:"a",why:"높은 눈",ja,jb};if(b.r>a.r)return{win:"b",why:"높은 눈",ja,jb};return{win:"b",why:"동점, 지키는 쪽",ja,jb}}
export const d4=()=>d(4),d6=()=>d(6);
