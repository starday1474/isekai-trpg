// ui/modals.js — UI: 공격·시전·물건·휴식·편집·메뉴 모달.
import {STATS} from "../data/base.js";
import {GUIDE} from "../data/classes.js";
import {NPCS} from "../data/npcs.js";
import {ARMOR, ATT, ATT_DIFF, GRADES, ROMAN, SKILLS, SPGRADE, WEAPONS} from "../data/rules.js";
import {ammoFor, ammoStack, atkInfo, byId, has, helpless, hpState, livePcs, lvName, rmCond, statSkills, topGrade} from "../engine/character.js";
import {atkAdvSuggest, curActor} from "../engine/combat.js";
import {diceTxt, fmtT, rollExpr, target} from "../engine/dice.js";
import {knownSpells} from "../engine/magic.js";
import {sMod, sg} from "../engine/util.js";
import {attFromRep} from "../engine/world.js";
import {log} from "../state/log.js";
import {S, UI, commit, snap} from "../state/store.js";
import {askYes} from "./actions.js";
import {openCheck} from "./check.js";
import {rollPair} from "./dice-input.js";
import {$, esc, isGM, sel} from "./dom.js";
import {M, closeModal, openModal} from "./modal.js";

/* ================= MODALS ================= */
export function atkModal(){const A=curActor();if(!A)return;const F=S.foes.filter(f=>f.hp>0&&(!f.hidden||isGM()));const tg=A.kind==="pc"?F:livePcs();
  /* 규칙상 유리·불리 제안 (공포·무거운 무기·다룰 수 없는 갑옷): 미리 체크, GM이 끌 수 있다 */const sug=atkAdvSuggest(A,0);const sv=Math.sign(sug.reduce((a,x)=>a+x.v,0));
  const heavyW=A.weapons.map((w,i)=>atkAdvSuggest(A,i).some(x=>x.l==="무거운 무기")?w.n:null).filter(Boolean);
  const strong=statSkills(A).find(x=>x.stat==="힘");const fl=A.stats.속도>=10&&A.stats.속도<15;
  openModal(`<div class="row sp"><h2>⚔️ ${esc(A.name)}의 공격</h2><button class="sm" data-act="closeModal">닫기</button></div>
   <div class="row"><label class="grow">무기${sel("amW",A.weapons.map((w,i)=>{const a=atkInfo(A,i);const am=ammoFor(w),as=am&&ammoStack(A,am);return[i,`${w.n} · 목표 ${fmtT(target(a.base,a.parts))} · ${a.die}${a.mod?sg(a.mod):""}${am?` · ${am} ${as?as.q:0}${as&&as.q>0?"":" (없음)"}`:""}`]}),0)}</label><label class="grow">대상${sel("amT",tg.map(t=>[t.id,`${t.name}${isGM()||t.kind==="pc"?` HP ${t.hp}`:" "+hpState(t)}${helpless(t)?" (회피 불가)":""}`]),tg.some(t=>t.id===UI.tgt)?UI.tgt:tg[0]&&tg[0].id)}</label></div>
   <div class="row"><label class="chk"><input type="checkbox" id="amAdv" ${sv>0?"checked":""}> 유리 (기습·높은 지대·엄호)</label><label class="chk"><input type="checkbox" id="amDis" ${sv<0?"checked":""}> 불리 (어둠·포위·낯선 무기)</label><label class="chk"><input type="checkbox" id="amNoEv"> 대상 회피 불가 (묶임·눈치 못 챈 기습)</label></div>
   ${sug.length||heavyW.length?`<p class="small warn">규칙 제안: ${esc([...sug.filter(x=>x.l!=="무거운 무기").map(x=>`${x.l} ${x.v>0?"유리":"불리"}`),...(heavyW.length?[`무거운 무기(${heavyW.join(", ")}) 불리`]:[])].join(", "))} — 미리 체크했습니다. 무기를 바꾸면 확인하세요.</p>`:""}
   <div class="row">${strong&&strong.n!=="대지 가르기"?`<label class="chk"><input type="checkbox" id="amPow"> ${strong.n} (목표 −2, 피해 +${strong.n==="강타"?"1D4":"1D8"})</label>`:""}${fl?`<label class="chk"><input type="checkbox" id="amFl"> 연격 (공격 +1회, 모두 −3)</label>`:""}</div>
   <label class="gm" style="width:140px">GM 상황 보정${sel("amMod",[-4,-3,-2,-1,0,1,2,3,4].map(v=>[v,sg(v)]),0)}</label>
   <div id="amOut"></div>${rollPair("atkGo","","공격 굴리기")}`)}
export function castModal(id){const A=byId(id);const K=knownSpells(A);const C=S.combat;const all=[...livePcs(),...S.foes.filter(f=>f.hp>0&&(!f.hidden||isGM()))];
  openModal(`<div class="row sp"><h2>✨ ${esc(A.name)}의 주문</h2><button class="sm" data-act="closeModal">닫기</button></div><p class="muted small">마나 ${A.mana}/${A.manaMax} · 최고 ${topGrade(A)}등급 · 실패하면 마나 절반, 대성공이면 마나 없음</p>
   <label>주문${sel("csS",K.map(s=>[s.name,`${s.name} · ${s.grade?s.grade+"등급 마나 "+SPGRADE[s.grade][0]:"소마법"} · ${s.type}${s.dice?" "+s.dice:""} — ${s.desc}`]),K[0]&&K[0].name)}</label>
   <div><h3>대상 (여럿 고를 수 있음)</h3><div class="row">${all.map(t=>`<label class="chk"><input type="checkbox" data-cst="${t.id}" ${t.kind!=="pc"&&C?"":""}> ${esc(t.name)}</label>`).join("")}</div></div>
   <div class="row"><label class="chk"><input type="checkbox" id="csAdv"> 유리</label><label class="chk"><input type="checkbox" id="csDis"> 불리</label><label style="width:110px" class="gm">GM 보정${sel("csMod",[-4,-2,-1,0,1,2,4].map(v=>[v,sg(v)]),0)}</label></div>
   ${rollPair("castGo",`data-id="${id}"`,"시전 굴리기")}`)}
export function itemModal(id){const A=byId(id);const T=[...livePcs()];openModal(`<div class="row sp"><h2>🎒 ${esc(A.name)}의 아이템</h2><button class="sm" data-act="closeModal">닫기</button></div>
   ${A.items.length?`<label>대상${sel("itT",T.map(t=>[t.id,t.name]),A.id)}</label><ul class="log">${A.items.map((it,i)=>`<li class="row sp"><span>${esc(it.n)}${it.q>1?" ×"+it.q:""}</span><button class="sm" data-act="useItem" data-id="${A.id}" data-i="${i}">쓰기</button></li>`).join("")}</ul>`:'<p class="muted">가진 물건이 없습니다. 일행 짐에서 나눠 받으세요.</p>'}`)}
export function useItem(id,i){const A=byId(id);const it=A.items[i];if(!it)return;const tid=$("itT")?$("itT").value:id;const T=byId(tid)||A;snap();let txt=`🎒 ${A.name}: ${it.n}`;let used=true;
  if(/치유 물약/.test(it.n)){const r=rollExpr("2D4+2");const b=T.hp;T.hp=Math.min(T.hpMax,Math.max(T.hp,0)+r.sum);if(has(T,"빈사")){rmCond(T,"빈사");T.hp=Math.max(1,T.hp)}txt+=` → ${T.name} 회복 ${diceTxt(r)} · HP ${b}→${T.hp}`}
  else if(/해독제/.test(it.n)){txt+=rmCond(T,"중독")?` → ${T.name} 중독이 풀렸다`:" (중독 아님)"}
  else if(/성수/.test(it.n)){const r=rollExpr("2D6");txt+=` → 언데드·마족에게 던지면 ${diceTxt(r)} 피해`}
  else if(/두루마리/.test(it.n)){txt+=" → 1등급 주문 하나를 판정 없이 시전 (GM이 정함)"}
  else if(/횃불/.test(it.n)){txt+=" → 어둠을 밝힌다"}else{txt+=" 사용 (효과는 GM이 정함)";used=false;M.after=()=>askYes(`${it.n}을(를) 소모품으로 없앨까요?`,()=>{it.q=(it.q||1)-1;if(it.q<=0)A.items.splice(A.items.indexOf(it),1);commit()})}
  if(used){it.q=(it.q||1)-1;if(it.q<=0)A.items.splice(i,1)}if(S.combat&&curActor()&&curActor().id===A.id)S.combat.acts=Math.max(0,S.combat.acts-1);log(txt,{k:"아이템",who:A.name});const af=M.after;closeModal();commit();if(af)af()}
export function restShortModal(){openModal(`<div class="row sp"><h2>🏕️ 짧은 휴식 (1시간)</h2><button class="sm" data-act="closeModal">닫기</button></div><p class="muted small">쓸 히트 다이 개수를 고르세요. 회복 = 굴린 합 + 개수 × 체력 보정 (최소 1). 마나는 1D6 (워락·위저드는 클래스 능력).</p>
  ${livePcs().map(p=>`<div class="row sp"><span>${esc(p.name)} HP ${p.hp}/${p.hpMax} · 다이 ${p.hdLeft}×D${p.hd}</span>${sel("",Array.from({length:p.hdLeft+1},(_,i)=>[i,i+"개"]),Math.min(p.hdLeft,Math.ceil(Math.max(0,p.hpMax-p.hp)/(p.hd/2+1+Math.max(0,sMod(p.stats.체력))))),`data-hd="${p.id}"`)}</div>`).join("")}<button class="pri big" data-act="srGo">휴식</button>`)}
export function statInfo(id,s){const e=byId(id);const v=e.stats[s];const g=GUIDE[s]||[];const i=g.findIndex(x=>v>=x[0]&&v<=x[1]);
  openModal(`<div class="row sp"><h2>${s} ${v} · ${lvName(v)}</h2><button class="sm" data-act="closeModal">닫기</button></div><p class="muted small">능력치 보정 ${sg(sMod(v))} (피해·HP·회복·마나 계산용). 판정에는 능력치 값을 그대로 씁니다.</p>
   ${g[i-1]?`<div class="sub"><b>쉽게 되는 일 (한 단계 아래 수준)</b><span class="small">${esc(g[i-1][3])}</span></div>`:""}${g[i]?`<div class="sub"><b>지금 수준: ${esc(g[i][2])}</b><span class="small">${esc(g[i][3])}</span><span class="muted small">이 수준의 일은 대개 굴리지 않고 됩니다. 그보다 어려운 일은 판정합니다.</span></div>`:""}${g[i+1]?`<div class="sub"><b>판정이 필요한 일 (한 단계 위)</b><span class="small">${esc(g[i+1][3])}</span></div>`:""}${g[i+3]?`<div class="sub"><b>할 수 없는 일 (영웅적 판정으로만)</b><span class="small">${esc(g[i+3][3])}</span></div>`:""}`)}
export function editPc(id){const e=byId(id);const gm=isGM();openModal(`<div class="row sp"><h2>${esc(e.name)} 수정</h2><button class="sm" data-act="closeModal">닫기</button></div>
  <div class="row"><label class="grow">이름<input id="ep_name" value="${esc(e.name)}"></label><label class="grow">플레이어<input id="ep_player" value="${esc(e.player)}"></label></div><label>배경<textarea id="ep_background" rows="3">${esc(e.background||"")}</textarea></label>
  <div class="gm" style="display:grid;gap:8px"><h3>GM 수정 (기록에 남음)</h3><div class="stats">${STATS.map(s=>`<label>${s}<input id="ep_s_${s}" inputmode="numeric" value="${e.stats[s]}"></label>`).join("")}</div>
   <div class="row"><label style="width:90px">HP 최대<input id="ep_hpMax" value="${e.hpMax}"></label><label style="width:90px">운명<input id="ep_fate" value="${e.fate}"></label><label style="width:90px">금화<input id="ep_gold" value="${e.gold}"></label><label style="width:110px">경험치<input id="ep_xp" value="${e.xp}"></label></div>
   <div class="row"><label class="grow">방어구${sel("ep_armor",Object.keys(ARMOR).map(a=>[a,a]),e.armor)}</label><label class="grow">방어구 등급${sel("ep_armorGrade",GRADES.map((g,i)=>[i,g]),e.armorGrade||0)}</label><label class="chk"><input type="checkbox" id="ep_shield" ${e.shield?"checked":""}> 방패</label></div>
   <label>무기 추가${sel("ep_wadd",[["","—"],...Object.keys(WEAPONS).map(w=>[w,`${w} ${WEAPONS[w][0]}`])],"")}</label>
   <div class="row">${e.weapons.map((w,i)=>`<span class="tag">${esc(w.n)} ${sel("",GRADES.map((g,k)=>[k,g]),w.grade||0,`data-wg="${i}"`)} <button class="sm" data-act="wDel" data-id="${e.id}" data-i="${i}">×</button></span>`).join("")}</div>
   <label>소지품 추가<input id="ep_item" placeholder="예: 밧줄"></label>
   <div class="row">${sel("ep_sk",Object.keys(SKILLS).map(k=>[k,k]),"")}${sel("ep_skg",[0,1,2,3,4].map(g=>[g,ROMAN[g]||"없음"]),1)}<button class="sm" data-act="skSet" data-id="${e.id}">스킬 등급 지정</button></div>
   <div class="row"><button class="sm" data-act="pcDel" data-id="${e.id}">캐릭터 삭제</button>${e.dead?`<button class="sm" data-act="revive" data-id="${e.id}">사망 취소 (실수 정정)</button>`:""}</div></div>
  <button class="pri" data-act="epSave" data-id="${e.id}">저장</button>`)}
export function menuModal(){openModal(`<div class="row sp"><h2>캠페인 · 저장</h2><button class="sm" data-act="closeModal">닫기</button></div><p class="muted small">게임은 이 브라우저에 자동 저장됩니다. 다른 기기로 옮기거나 백업하려면 파일로 내보내세요.</p>
  <label>캠페인 이름<input id="campName" value="${esc(S.name)}"></label>
  <div class="row"><button class="pri" data-act="export">💾 캠페인 파일로 내보내기</button><button data-act="import">📂 파일 불러오기</button></div>
  <div class="row"><button data-act="toTitle">다른 캠페인 · 새 캠페인</button><button data-act="theme">밝게/어둡게</button></div>
  <div class="gmbox gm"><label class="chk"><input type="checkbox" id="pvOn" ${S.settings.playerView?"checked":""}> (선택) 플레이어에게 보여 줄 화면 전환 기능 사용 — 끄면 항상 GM 화면</label><label>GM 비밀번호 (플레이어 화면 사용 시에만, 비우면 없음)<input id="pinSet" type="password" value="${esc(S.settings.pin)}" placeholder="숫자 4자리 등"></label><label class="chk"><input type="checkbox" id="gmHint" ${S.settings.gmHint?"checked":""}> 플레이어 화면에 "GM이 무언가를 굴렸다" 표시</label><button class="sm" data-act="pinSave">설정 저장</button></div>
  <p class="muted small">${esc(S.ruleset)} · 캐릭터 ${S.pcs.length}명 · 기록 ${S.log.length}줄</p>`)}
export function socialCheck(pid,npcId){const n=npcId?NPCS.find(x=>x.id===npcId):null;const st=n?(S.npc[n.id]||{}):{};const att=n?(st.att||attFromRep(st.rep||0)):"무관심";
  openCheck({who:pid,skill:"설득",diff:ATT_DIFF[att],label:n?`${n.이름}에게 사교 (태도 ${att})`:"사교",domain:"사교",rep:st.rep||0,repLbl:"평판",npc:n?n.id:"_",
   onDone:(r)=>{if(n&&r.fumble){const i=Math.min(3,ATT.indexOf(att)+1);S.npc[n.id]=Object.assign(S.npc[n.id]||{},{att:ATT[i]});log(`😠 ${n.이름}의 태도가 ${ATT[i]}(으)로 나빠졌다`,{k:"사교"})}}})}
