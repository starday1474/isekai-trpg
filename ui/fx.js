// ui/fx.js — UI: (선택) 굴림 연출 팝업 — 표시 전용, 값은 바꾸지 않음.
import {STATS} from "../data/base.js";
import {RACES} from "../data/origins.js";
import {sMod} from "../engine/util.js";
import {UI} from "../state/store.js";
import {ACT} from "./actions.js";
import {esc} from "./dom.js";
import {render, setRenderHook} from "./render.js";
import {setWizardHook} from "./wizard.js";
import {SETTINGS} from "../config/settings.js";

/* ================= GACHA ROLL POPUP (display only; never changes values) ================= */
const FX={on:true,busy:null};
const fxReduced=()=>{try{return matchMedia("(prefers-reduced-motion: reduce)").matches}catch(e){return false}};
const DSHAPE={4:"26,4 50,46 2,46",6:"6,6 46,6 46,46 6,46",8:"26,2 50,26 26,50 2,26",10:"26,2 50,22 40,50 12,50 2,22",12:"26,2 49,18 41,47 11,47 3,18",20:"26,2 48,14 48,38 26,50 4,38 4,14",100:"26,2 50,22 40,50 12,50 2,22"};
const TRANK={c:0,f:1,u:2,r:3,l:4};
const fxSg=n=>(n>=0?"+":"−")+Math.abs(n);
const fxStatT=v=>v===20?"l":v>=18?"u":v===1?"f":"c";
const fxRaceT=race=>{const i=RACES.indexOf(race);return i>=20?"l":i>=8?"r":"c"};
const FXSPEC=["오드아이","섞임","아주 "];
function fxRarity(k,W){ // {t:'c|u|r|l|f',label,stats,banner}
  if(k===1){const t=fxRaceT(W.r1.race);return{t,label:t==="l"?"고위 종족":t==="r"?"희귀 종족":"",banner:t==="l"?"전설 등장!":t==="r"?"희귀 종족!":""}}
  if(k===2){const raw=W.r2.raw,stats={};let n20=0,hi=0,n1=0;STATS.forEach(s=>{const t=fxStatT(raw[s]);if(t!=="c")stats[s]=t;if(t==="l")n20++;if(t==="u")hi++;if(t==="f")n1++});
    const t=n20>=2?"l":n20===1?"r":hi?"u":n1?"f":"c";const parts=[];if(n20)parts.push(`자연 20 ×${n20}`);if(hi)parts.push(`18 이상 ×${hi}`);if(n1)parts.push(`자연 1 ×${n1}`);
    return{t,label:parts.join(" · "),stats,banner:n20>=2?"천부의 재능!":n20?"자연 20!":""}}
  if(k===3){const L=W.r3.look;const sp=FXSPEC.filter(x=>L.includes(x)).length;return{t:sp>=2?"r":sp?"u":"c",label:sp>=2?"보기 드문 외모":sp?"특이한 외모":"",banner:sp>=2?"보기 드문 외모!":""}}
  if(k===5&&W.r5.hpLoss)return{t:"f",label:`추락 충격 HP −${W.r5.hpLoss}`,banner:""};
  return{t:"c",label:"",banner:""}}
function fxDice(k,W,R){ // [sides,value,label,tier]
  if(k===1){const r=W.r1;return[[6,r.g,"성별","c"],...(r.rr?[[100,r.rr===100?"00":r.rr,"종족",R.t]]:[]),[12,r.ar,"나이대","c"]]}
  if(k===2)return STATS.map(s=>[20,W.r2.raw[s],s,fxStatT(W.r2.raw[s])]);
  if(k===3)return[[6,"✦","외모",R.t],[12,"✦","특징",R.t],[6,"✦","분위기",R.t]];
  if(k===4){const r=W.r4;return[[12,r.or,"출신","c"],[12,r.cr,"클래스","c"]]}
  if(k===5)return[[12,W.r5.m,"전이",R.t]];return[]}
function fxCards(k,W,R){ // {k:label,v:main,s:sub,t:tier}
  if(k===1){const r=W.r1,race=r.race;const a=[{k:"성별",v:r.sex,s:`1D6 [${r.g}]`,t:"c"},{k:"종족",v:race[1],s:[race[2],race[6]].filter(Boolean).join(" · "),t:R.t},{k:"나이",v:`${r.age[1]} · ${r.ageN}세`,s:r.age[2]||"보정 없음",t:"c"}];
    if(r.sub)a.push({k:"혈통",v:r.sub.replace(/^.*?\]\s*/,""),s:r.sub.match(/^[^\d]*/)[0].trim(),t:R.t});if(r.humanStat)a.push({k:"인간 보너스",v:`${r.humanStat} +1`,s:"무작위 능력치",t:"c"});return a}
  if(k===2)return STATS.map(s=>{const v=W.r2.raw[s];return{k:s,v,s:fxSg(sMod(v)),t:fxStatT(v),stat:1}});
  if(k===3){const lab=p=>/^키 /.test(p)?["키",p.slice(2)]:/^분위기: /.test(p)?["분위기",p.slice(5)]:/^특징 \d+개: /.test(p)?["특징",p.replace(/^특징 \d+개: /,"")]:/^종족 고유: /.test(p)?["종족 고유",p.slice(7)]:/ 체형$/.test(p)?["체형",p.replace(/ 체형$/,"")]:/ (피부|털|비늘)$/.test(p)?[p.match(/(피부|털|비늘)$/)[1],p.replace(/ (피부|털|비늘)$/,"")]:/ 머리$/.test(p)?["머리",p.replace(/ 머리$/,"")]:/ 눈$/.test(p)?["눈",p.replace(/ 눈$/,"")]:/얼굴/.test(p)?["얼굴",p]:["",p];
    return W.r3.look.split(/\n| · /).filter(Boolean).map(p=>{const[l,v]=lab(p);return{k:l,v,s:"",t:FXSPEC.some(x=>p.includes(x))?"u":"c"}})}
  if(k===4){const r=W.r4,C=r.C,O=r.O;const a=[{k:"출신",v:O[0],s:`스킬 ${O[1]} · ${O[2]} · 금화 ${O[3]}`,t:"c"},{k:"클래스",v:r.cn,s:`히트 다이 D${C.hd}${C.cast?` · ${C.cast===2?"완전":"반"} 시전 ${C.ss}`:""} · ${C.ab}`,t:"c"},{k:"클래스 스킬",v:r.chosen.join(", "),s:"",t:"c"}];
    if(r.rnd)a.push({k:"종족 스킬",v:r.rnd,s:"무작위",t:"c"});if(r.style)a.push({k:"전투 스타일",v:r.style,s:"",t:"c"});if(r.master)a.push({k:"무기의 달인",v:r.master,s:"",t:"c"});if(r.invoc)a.push({k:"비술",v:r.invoc,s:"",t:"c"});return a}
  if(k===5){const r=W.r5;const a=[{k:"전이 방식",v:r.how,s:`1D12 [${r.m}]`,t:"c"},{k:"시작 지역",v:r.region,s:"",t:"c"},{k:"깨어나는 곳",v:r.wake,s:"",t:"c"}];if(r.hpLoss)a.push({k:"추락 충격",v:`HP −${r.hpLoss}`,s:"",t:"f"});return a}
  return[]}
const FXTITLE={1:"성별 · 종족 · 나이",2:"능력치 8D20",3:"외모",4:"출신 · 클래스",5:"이세계 전이"};
function fxTarget(k){const p=document.querySelector("main .panel");if(!p)return null;return k===2?p.querySelector(".stats"):p.querySelector(".result")}
function fxApply(k){const W=UI.wz;if(!W||!W["r"+k])return;const R=fxRarity(k,W);const el=fxTarget(k);if(!el)return R;
  if(el.dataset.fx)return R;el.dataset.fx=1;
  if(k===2){const cells=el.querySelectorAll(".stat");STATS.forEach((s,i)=>{const t=R.stats[s];if(t&&cells[i])cells[i].classList.add("rar-"+t)})}
  if(R.t!=="c"){if(k!==2)el.classList.add("rar","rar-"+R.t);if(R.label)el.insertAdjacentHTML("beforebegin",`<span class="rbadge ${R.t}">${esc(R.label)}</span>`)}
  return R}
const gdie=([s,v,l,t],i)=>`<div class="gd" data-t="${t}" style="--i:${i}"><div class="gdc"><svg viewBox="0 0 52 52" aria-hidden="true"><polygon points="${DSHAPE[s]||DSHAPE[20]}"/></svg><b>?</b></div><i>${esc(l)} <small>D${s}</small></i></div>`;
const gcard=(c,i)=>`<div class="gslot${c.stat?" st":""}"><div class="gc t-${c.t}" style="--i:${i}">${c.k?`<span class="gk">${esc(c.k)}</span>`:""}<span class="gv">${esc(c.v)}</span>${c.s!==""&&c.s!=null?`<span class="gs">${esc(c.s)}</span>`:""}</div></div>`;
function fxClose(){const m=document.getElementById("gfx");if(!m)return;if(FX.busy)FX.busy(true);m.remove();document.documentElement.classList.remove("gfx-lock");FX.busy=null;const b=document.querySelector('main [data-act="wzNext"]');if(b)try{b.focus({preventScroll:true})}catch(e){}}
function fxPlay(k){const W=UI.wz;if(!W||!W["r"+k]||!FX.on)return;fxClose();
  const R=fxRarity(k,W),dice=fxDice(k,W,R),cards=fxCards(k,W,R),still=fxReduced();
  const m=document.createElement("div");m.id="gfx";m.className="gfx t-"+R.t+(still?" still":"");m.setAttribute("role","dialog");m.setAttribute("aria-modal","true");m.setAttribute("aria-label",FXTITLE[k]+" 굴림 결과");
  m.innerHTML=`<div class="gbg"></div><div class="gbox" tabindex="-1"><div class="ghead"><span class="gtt">${FXTITLE[k]}</span><span class="grb rbadge ${R.t}"${R.label?"":" hidden"}>${esc(R.label||"")}</span></div>
  <div class="gstage${R.banner?" hasban":""}"><div class="gpillar"></div><div class="gring"></div><div class="gdice${dice.length>4?" many":""}">${dice.map(gdie).join("")}</div>${R.banner?`<div class="gban">${esc(R.banner)}</div>`:""}<div class="gpart"></div></div>
  <div class="gcards${k===2?" stats4":k===1||k===4||k===5?" wide":""}">${cards.map(gcard).join("")}</div>
  <div class="gfoot"><span class="ghint" aria-live="polite">화면을 누르면 건너뜁니다</span><button class="pri big gok" type="button" hidden>확인</button></div></div>`;
  document.body.append(m);document.documentElement.classList.add("gfx-lock");
  const ds=[...m.querySelectorAll(".gd")],cs=[...m.querySelectorAll(".gc")],ok=m.querySelector(".gok"),hint=m.querySelector(".ghint");
  const timers=[];let iv=0,ended=false;const at=(ms,f)=>timers.push(setTimeout(f,ms));
  const showVal=(d,i)=>{d.querySelector("b").textContent=dice[i][1];d.classList.remove("roll");d.classList.add("land")};
  const glow=()=>{m.classList.remove("charge");m.classList.add("reveal");ds.forEach(d=>d.classList.add("lit"));m.querySelector(".grb").classList.add("in")};
  const particles=()=>{if(R.t!=="l"&&R.t!=="r")return;const P=m.querySelector(".gpart");const n=R.t==="l"?36:16;
    for(let i=0;i<n;i++){const p=document.createElement("span");const a=Math.random()*6.283,r=90+Math.random()*(R.t==="l"?220:120);p.style.setProperty("--dx",Math.cos(a)*r+"px");p.style.setProperty("--dy",Math.sin(a)*r+"px");p.style.animationDelay=(Math.random()*.15)+"s";P.append(p)}};
  const finish=()=>{if(ended)return;ended=true;clearInterval(iv);timers.forEach(clearTimeout);ds.forEach(showVal);glow();m.classList.add("done");cs.forEach(c=>c.classList.add("in"));ok.hidden=false;hint.textContent="결과가 모두 나왔습니다";try{ok.focus({preventScroll:true})}catch(e){}};
  FX.busy=finish;
  ok.addEventListener("click",e=>{e.stopPropagation();fxClose()});
  m.addEventListener("click",e=>{e.stopPropagation();if(!ended){m.classList.add("skipped");finish()}});
  m.addEventListener("keydown",e=>{if(e.key==="Escape"||e.key===" "&&!ended){e.preventDefault();e.stopPropagation();if(ended)fxClose();else{m.classList.add("skipped");finish()}}});
  if(still){finish();return}
  try{m.querySelector(".gbox").focus()}catch(e){}
  ds.forEach(d=>d.classList.add("roll"));
  iv=setInterval(()=>ds.forEach((d,i)=>{if(d.classList.contains("roll")){const s=dice[i][0];d.querySelector("b").textContent=dice[i][1]==="✦"?"✦✧"[Math.random()*2|0]:s===100?String(Math.floor(Math.random()*100)).padStart(2,"0"):1+Math.floor(Math.random()*s)}}),70);
  const many=dice.length>4,base=many?900:1050,step=many?95:260;let t=base;
  ds.forEach((d,i)=>{at(base+i*step,()=>showVal(d,i))});t=base+(ds.length-1)*step+380;
  const charge=TRANK[R.t]>=3?(R.t==="l"?1300:850):TRANK[R.t]===2?380:0;
  if(charge){at(t,()=>m.classList.add("charge"));t+=charge}
  at(t,()=>{glow();particles()});t+=R.t==="l"?900:R.t==="r"?600:350;
  const cstep=cards.length>6?90:140;cs.forEach((c,i)=>at(t+i*cstep,()=>c.classList.add("in")));t+=cs.length*cstep+520;
  at(t,finish)}

/* side effects (listeners / ACT extensions) run from app.js in a fixed order */
export function installFx(){
FX.on=SETTINGS.gachaFx;try{const v=localStorage.getItem("trpg.fx");if(v)FX.on=v==="on"}catch(e){}
{const _orig=ACT.wzRoll;ACT.wzRoll=(d,b)=>{fxClose();FX.pending=1;try{_orig(d,b)}finally{FX.pending=0}fxPlay(+d.k)};
 ACT.fxToggle=()=>{FX.on=!FX.on;try{localStorage.setItem("trpg.fx",FX.on?"on":"off")}catch(e){}render()};
 setWizardHook(_rw=>{const h=_rw();const s=UI.wz&&UI.wz.step;if(!(s>=1&&s<=5))return h;
   return h.replace(/<\/section>$/,`<div class="row"><button class="sm fxopt" data-act="fxToggle" aria-pressed="${FX.on}">🎲 (선택) 굴림 연출 팝업: ${FX.on?"켜짐":"꺼짐"}</button></div></section>`)});
 setRenderHook((_r,args)=>{if(!FX.pending&&document.getElementById("gfx"))fxClose();const out=_r.apply(undefined,args);if(UI.wz&&UI.tab==="create"){const s=UI.wz.step;if(s>=1&&s<=5&&UI.wz["r"+s])fxApply(s)}return out})}
}
