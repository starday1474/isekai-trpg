// ui/check.js — UI: 판정 카드 (상태 CK는 이 모듈 안에서만 바뀜).
import {STATS} from "../data/base.js";
import {CRITFX, DIFF, ROMAN, SOCIAL} from "../data/rules.js";
import {allSkillKeys, autoAdv, autoMods, byId, countSuccess, findSkills, gradeOf, livePcs, lvName, skBaseStat, skLabel, statDesc} from "../engine/character.js";
import {formulaTxt, suggestDiff} from "../engine/check.js";
import {curActor} from "../engine/combat.js";
import {d, d20, fmtT, judge, opposed, showR, target, withL} from "../engine/dice.js";
import {dur} from "../engine/time.js";
import {sg} from "../engine/util.js";
import {log} from "../state/log.js";
import {S, UI, saveNow} from "../state/store.js";
import {rollPair} from "./dice-input.js";
import {$, esc, isGM, sel, toast} from "./dom.js";
import {closeModal, openModal} from "./modal.js";
import {render} from "./render.js";

/* ================= CHECK CARD ================= */
export let CK=null;
export function openCheck(o={}){const P=livePcs();const who=o.who||UI.selPc||(curActor()&&curActor().kind==="pc"?curActor().id:null)||(P[0]&&P[0].id);
  if(!who){toast("먼저 캐릭터를 만드세요.");return}
  const e=byId(who);let skill=o.skill||"",stat=o.stat||skBaseStat(e,skill)||"민첩";
  const dsug=o.diff!=null?o.diff:suggestDiff();
  CK={who,stat,skill,diff:dsug,diffSug:dsug,label:o.label||"",domain:o.domain||(S.combat?"전투":"탐색"),desc:0,adv:false,dis:false,coop:false,rep:o.rep||0,bless:0,custom:0,manual:"",
    opp:o.opp||null,mode:o.opp?"opp":(o.mode||"single"),ctx:o.ctx||{},onDone:o.onDone||null,result:null,q:"",gmSet:false,noDiff:!!o.opp,repLbl:o.repLbl||"평판",npc:o.npc||null,timeCost:o.timeCost||0};
  if(!o.skill&&!o.stat)bestPick();
  renderCheck()}
export function ckEnt(){return byId(CK.who)}
function ckParts(){const e=ckEnt();const L=[];const g=CK.skill?gradeOf(e,CK.skill):0;
  if(CK.skill)L.push({l:`${skLabel(e,CK.skill)} ${ROMAN[g]||"없음"}`,v:g,kind:"grade"});
  if(CK.mode!=="opp")L.push({l:DIFF.find(x=>x[1]===CK.diff)[0],v:CK.diff,kind:"adj"});
  for(const m of CKmods())if(m.on)L.push(m);
  if(CK.coop)L.push({l:"협력",v:2,kind:"adj"});if(CK.desc)L.push({l:"묘사",v:CK.desc,kind:"adj"});if(CK.rep)L.push({l:CK.repLbl,v:CK.rep,kind:"adj"});
  if(CK.bless)L.push({l:"가호·저주",v:CK.bless,kind:"adj"});if(CK.custom)L.push({l:"기타(지형·날씨·장비)",v:CK.custom,kind:"adj"});
  return L}
export let CKmodState={};
export function resetCKmods(){CKmodState={}}
function CKmods(){const e=ckEnt();return autoMods(e,CK.stat,CK.skill,CK.ctx).map((m,i)=>{const k=m.l+i;if(CKmodState[k]!=null)m.on=CKmodState[k];return m})}
function ckTarget(){const e=ckEnt();return target(e.kind==="pc"?e.stats[CK.stat]:(+e.atk||12),ckParts())}
export function bestPick(){const e=ckEnt();if(!e||e.kind!=="pc")return;const cands=CK.q?findSkills(CK.q):[];if(!cands.length)return;
  let best=null;for(const k of cands){const st=skBaseStat(e,k)||CK.stat;const v=e.stats[st]+gradeOf(e,k);if(!best||v>best.v)best={k,st,v}}if(best){CK.skill=best.k;CK.stat=best.st}}
function oppT(){const o=CK.opp;if(!o)return null;if(o.mode==="fixed")return{T:target(+o.t||12,[]),name:o.name||"상대",txt:`목표 ${o.t}`};
  const x=byId(o.id);if(!x)return null;if(x.kind==="foe"){const b=o.kind==="resist"?+x.eva:(o.t?+o.t:+x.atk);return{T:target(b,[]),name:x.name,ent:x,txt:`${x.name} 등급 목표 ${b}`}}
  const st=o.stat||skBaseStat(x,o.skill)||"지혜";const P=o.skill?[{l:skLabel(x,o.skill),v:gradeOf(x,o.skill),kind:"grade"}]:[];autoMods(x,st,o.skill,{}).forEach(m=>m.on&&P.push(m));
  const T=target(x.stats[st],P);return{T,name:x.name,ent:x,txt:formulaTxt(x.stats[st],st,P,T),skill:o.skill}}
export function renderCheck(){const e=ckEnt();if(!e){closeModal();return}const pc=e.kind==="pc";const gm=isGM();
  const whoOpts=[...livePcs().map(p=>[p.id,p.name]),...S.foes.filter(f=>f.hp>0).map(f=>[f.id,"👹 "+f.name])];
  const sks=allSkillKeys(e).map(x=>[x.k,`${x.l}${pc&&gradeOf(e,x.k)?" "+ROMAN[gradeOf(e,x.k)]:""}`]);
  const T=pc?ckTarget():null;const dis=gm?"":"disabled";
  let h=`<div class="row sp"><h2>${CK.mode==="opp"?"대항 판정":"판정"}${CK.label?" · "+esc(CK.label):""}</h2><button class="sm" data-act="closeModal">닫기</button></div>`;
  if(CK.result){h+=resultHtml();openModal(h);return}
  h+=`<div class="row end"><label class="grow">누가${sel("ckWho",whoOpts,CK.who)}</label><label class="grow">하려는 일 (스킬 찾기)<input id="ckQ" value="${esc(CK.q)}" placeholder="예: 자물쇠, 숨기, 설득"></label></div>`;
  const found=findSkills(CK.q);if(found.length)h+=`<div class="row">${found.map(k=>`<button class="sm" data-act="ckSkill" data-k="${esc(k)}" aria-pressed="${CK.skill===k}">${esc(k)} ${pc?e.stats[skBaseStat(e,k)||CK.stat]+gradeOf(e,k):""}</button>`).join("")}</div>`;
  if(pc){h+=`<div class="row end"><label class="grow">능력치${sel("ckStat",STATS.map(s=>[s,`${s} ${e.stats[s]} · ${lvName(e.stats[s])}`]),CK.stat)}</label><label class="grow">스킬${sel("ckSkill",[["","스킬 없음 (능력치만)"],...sks],CK.skill)}</label></div>`;
    const g=statDesc(CK.stat,e.stats[CK.stat]);if(g&&g.cur)h+=`<p class="muted small">📏 ${CK.stat} ${e.stats[CK.stat]} <b>${esc(g.cur[2])}</b>: ${esc(g.cur[3])}</p>`}
  else h+=`<p class="muted">적·이름 없는 인물은 등급 목표값 하나로 판정합니다 (공격 목표 ${e.atk}).</p>`;
  h+=`<div class="gmbox gm"><div class="row"><button data-act="ckAuto" class="gmb">굴리지 않고 성공</button><button data-act="ckImpossible" class="gmb">불가 → 영웅적</button></div><p class="muted small">당연히 되는 일은 굴리지 않고, 실패해도 시간만 드는 일은 시간을 흐르게 하고 성공시킵니다.</p></div>`;
  if(CK.mode!=="opp")h+=`<div><h3>난이도 ${gm?"":"(GM이 정함)"}</h3><div class="seg">${DIFF.map(([n,v])=>`<button class="sm" data-act="ckDiff" data-v="${v}" aria-pressed="${CK.diff===v}" ${dis}>${n} ${v?sg(v):"0"}${v===CK.diffSug?" ·추천":""}</button>`).join("")}</div></div>`;
  else h+=oppEditor();
  const mods=pc?CKmods():[];
  h+=`<div><h3>상황 보정</h3><div class="row">${mods.map((m,i)=>`<label class="chk"><input type="checkbox" data-mod="${esc(m.l+i)}" ${m.on?"checked":""} ${dis}> ${esc(m.l)} ${sg(m.v)}</label>`).join("")||'<span class="muted small">저절로 붙은 보정 없음</span>'}</div>
   <label class="chk" style="margin-top:6px"><input type="checkbox" id="ckCoop" ${CK.coop?"checked":""} ${dis}> 협력(거들기) +2</label><div class="g4">
   <label>${esc(CK.repLbl)}${sel("ckRep",[-3,-2,-1,0,1,2,3].map(v=>[v,sg(v)]),CK.rep,dis)}</label>
   <label>가호·저주${sel("ckBless",[-3,-2,-1,0,1,2,3].map(v=>[v,sg(v)]),CK.bless,dis)}</label>
   <label>기타${sel("ckCustom",[-6,-4,-3,-2,-1,0,1,2,3,4].map(v=>[v,sg(v)]),CK.custom,dis)}</label></div></div>
   <div class="row"><div><h3>묘사 보정</h3><div class="seg">${[0,1,2].map(v=>`<button class="sm" data-act="ckDesc" data-v="${v}" aria-pressed="${CK.desc===v}" ${dis}>${v?"+"+v:"0"}</button>`).join("")}</div></div>
   <div><h3>유리·불리</h3><div class="seg"><button class="sm" data-act="ckAdv" aria-pressed="${CK.adv}">유리</button><button class="sm" data-act="ckDis" aria-pressed="${CK.dis}">불리</button></div></div></div>`;
  const aa=autoAdv(e,{...CK.ctx,stat:CK.stat});if(aa.length)h+=`<p class="muted small">규칙 제안: ${aa.map(x=>`${x.l} ${x.v>0?"유리":"불리"}`).join(", ")}</p>`;
  h+=`<div id="ckPrev"></div>`;
  h+=rollPair("ckRoll","","판정 굴리기");
  openModal(h,ckPreview);ckPreview()}
function oppEditor(){const o=CK.opp||{mode:"foe"};const foes=S.foes.filter(f=>f.hp>0),pcs=livePcs().filter(p=>p.id!==CK.who);
  const items=[...foes.map(f=>["foe:"+f.id,"👹 "+f.name]),...pcs.map(p=>["pc:"+p.id,p.name]),["fixed:","고정 목표값 (이름 없는 NPC 등)"]];
  const cur=o.mode==="fixed"?"fixed:":(o.mode+":"+(o.id||""));
  let h=`<div class="sub"><h3>상대 (지키는 쪽) · 대항 판정에는 난이도를 붙이지 않음</h3><div class="row end"><label class="grow">상대${sel("ckOpp",items,cur)}</label>`;
  if(o.mode==="fixed")h+=`<label style="width:110px">목표값<input id="ckOppT" inputmode="numeric" value="${esc(o.t||12)}"></label>`;
  if(o.mode==="pc"){const x=byId(o.id);h+=`<label class="grow">상대 스킬${sel("ckOppSk",[["","능력치만"],...allSkillKeys(x).map(k=>[k.k,k.l])],o.skill||"")}</label>`}
  h+=`<label style="width:110px">상대 유리·불리${sel("ckOppAdv",[[0,"없음"],[1,"유리"],[-1,"불리"]],o.adv||0)}</label></div></div>`;return h}
export function ckPreview(){const box=$("ckPrev");if(!box)return;const e=ckEnt();if(e.kind!=="pc"){box.innerHTML="";return}const T=ckTarget();let h=`<div class="formula">목표 ${formulaTxt(e.stats[CK.stat],CK.stat,ckParts(),T)}</div>`;
  if(T.clamped)h+=`<p class="warn">⚠ 난이도와 상황 보정의 합이 ±10을 넘어 잘렸습니다.</p>`;
  const O=oppT();if(CK.mode==="opp"&&O){const tA=Math.max(1,T.t-O.T.ov),tB=Math.max(1,O.T.t-T.ov);h+=`<div class="formula">상대 ${esc(O.txt)} → ${fmtT(O.T)}${T.ov||O.T.ov?` · 압도 적용: 나 ${tA} / 상대 ${tB}`:""}</div>`}
  const p=Math.max(0,Math.min(19,T.t))/20;h+=`<p class="muted small">성공 확률 약 ${Math.round((CK.adv&&!CK.dis?1-(1-p)**2:CK.dis&&!CK.adv?p*p:p)*100)}%</p>`;box.innerHTML=h}
export function ckGmSet(){CK.gmSet=CK.diff!==CK.diffSug}
export function ckRoll(isFate){const e=ckEnt();const pc=e.kind==="pc";const T=pc?ckTarget():target(+e.atk||12,[]);const adv=(CK.adv?1:0)-(CK.dis?1:0);
  const O=CK.mode==="opp"?oppT():null;const name=CK.label||skLabel(e,CK.skill)||CK.stat;let line,res;
  if(O){const tA=Math.max(1,T.t-O.T.ov),tB=Math.max(1,O.T.t-T.ov);const a=withL("판정",()=>d20(adv,isFate?"":CK.manual)),b=withL("상대",()=>d20(+(CK.opp.adv||0)));const o=opposed({r:a.r,t:tA},{r:b.r,t:tB});
    const winE=o.win==="a"?e:O.ent;const note=o.win==="a"?countSuccess(e,CK.skill):(O.ent?countSuccess(O.ent,O.skill):"");
    res={a,b,o,tA,tB,win:o.win,ok:o.win==="a",crit:o.ja.crit,fumble:o.ja.fumble,O};
    line=`⚖️ ${e.name} ${name} ${showR(a)}/${tA} ${o.ja.ic} vs ${O.name} ${showR(b)}/${tB} ${o.jb.ic} → ${o.win==="a"?e.name:O.name} 승 (${o.why})${note}`}
  else{const x=withL("판정",()=>d20(adv,isFate?"":CK.manual));const j=judge(x.r,T.t);const note=j.ok?countSuccess(e,CK.skill):"";res={x,j,T,ok:j.ok,crit:j.crit,fumble:j.fumble};
    line=`🎲 ${e.name} ${name} ${showR(x)} / 목표 ${fmtT(T)} → ${j.ic} ${j.label}${note}`}
  const ft=pc?formulaTxt(e.stats[CK.stat],CK.stat,ckParts(),T):"";
  line+=`${CK.gmSet?" · GM 지정":""}${isFate?` · 🎲 운명 포인트 사용 (남은 ${e.fate})`:""}`;
  res.line=line;res.formula=ft;CK.result=res;log(line+(ft?`\n   ${ft}`:""),{k:"판정",who:e.name});
  if(CK.onDone)CK.onDone(res,CK);saveNow();renderCheck();render()}
function resultHtml(){const r=CK.result;const e=ckEnt();const pc=e.kind==="pc";let h=`<div class="result flash">`;
  const dice=r.o?`<div><span class="die">${r.a.r}</span> vs <span class="die">${r.b.r}</span></div>`:`<div>${r.x.raw.map(v=>`<span class="die ${r.x.raw.length>1&&v!==r.x.r?"dim":""}">${v}</span>`).join("")}</div>`;
  const cls=r.crit?"r-crit":r.fumble?"r-fum":r.ok?"r-ok":"r-bad";
  h+=dice+`<div class="${cls}" style="font-size:1.15rem">${r.o?(r.ok?"이겼다":"졌다")+" · "+esc(r.o.why):(r.j.ic+" "+r.j.label)}</div><div class="small">${esc(r.line)}</div>${r.formula?`<div class="formula">${esc(r.formula)}</div>`:""}</div>`;
  if(r.crit||r.fumble){const D=CRITFX[CK.domain]||CRITFX.탐색;const L=r.crit?D.c:D.f;const three=[];const pool=[...L];while(three.length<3&&pool.length)three.push(pool.splice(d(pool.length)-1,1)[0]);
    h+=`<div class="gmbox gm"><b>${r.crit?"대성공 효과":"대실패 사건"} 추천 (${CK.domain})</b><div class="row">${three.map(t=>`<button class="sm" data-act="ckFx" data-t="${esc(t)}">${esc(t)}</button>`).join("")}<button class="sm" data-act="ckFxRoll" data-k="${r.crit?"c":"f"}">1D6 굴리기</button></div>
    <div class="row"><input id="ckFxTxt" class="grow" placeholder="직접 적기"><button class="sm" data-act="ckFx">기록</button></div><div class="seg">${Object.keys(CRITFX).map(k=>`<button class="sm" data-act="ckDomain" data-k="${k}" aria-pressed="${CK.domain===k}">${k}</button>`).join("")}</div></div>`}
  if(CK.npc){const k=r.crit?"대성공":r.fumble?"대실패":r.ok?"성공":"실패";h+=`<div class="gmbox gm"><b>NPC 반응 추천</b><div class="row">${SOCIAL[k].map(t=>`<button class="sm" data-act="ckFx" data-t="${esc(t)}">${esc(t)}</button>`).join("")}</div></div>`}
  h+=`<div class="row">${pc&&e.fate>0&&!CK.fated?`<button data-act="ckFate">🎲 운명 포인트로 다시 굴림 (${e.fate})</button>`:""}${CK.timeCost?`<button class="gmb gm" data-act="ckTime">시간 ${dur(CK.timeCost)} 흐르게</button>`:""}<button class="pri grow" data-act="closeModal">확인</button></div>`;
  return h}
