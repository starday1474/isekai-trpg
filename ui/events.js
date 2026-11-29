// ui/events.js — UI: 문서 전역 클릭·입력·키 이벤트 연결.
import {byId, skBaseStat} from "../engine/character.js";
import {attFromRep} from "../engine/world.js";
import {log} from "../state/log.js";
import {S, UI, commit, saveNow} from "../state/store.js";
import {ACT, CM, renderCM} from "./actions.js";
import {CK, CKmodState, bestPick, ckEnt, ckPreview, renderCheck, resetCKmods} from "./check.js";
import {$, toast} from "./dom.js";
import {importJSON} from "./files.js";
import {closeModal} from "./modal.js";
import {render} from "./render.js";


/* side effects (listeners / ACT extensions) run from app.js in a fixed order */
export function installEvents(){
document.addEventListener("keydown",ev=>{if(ev.key==="Enter"&&ev.target.id==="askIn")ACT.askOk()});
/* ================= EVENTS ================= */
document.addEventListener("click",ev=>{const b=ev.target.closest("[data-act]");if(!b||b.disabled)return;const f=ACT[b.dataset.act];if(f){ev.preventDefault();try{f(b.dataset,b)}catch(err){console.error(err);toast("오류: "+err.message)}}});
$("modal").addEventListener("click",ev=>{if(ev.target.id==="modal")closeModal()});
document.addEventListener("keydown",ev=>{if(ev.key==="Escape"&&!$("modal").hidden)closeModal()});
document.addEventListener("input",ev=>{const t=ev.target;
  if(t.dataset.wz!=null){UI.wz[t.dataset.wz]=t.value;if(t.dataset.wz==="name"&&UI.wz.built)UI.wz.built.name=t.value;return}
  if(t.id==="ckQ"){CK.q=t.value;clearTimeout(ACT.qt);ACT.qt=setTimeout(()=>{bestPick();renderCheck();const q=$("ckQ");if(q){q.focus();q.setSelectionRange(q.value.length,q.value.length)}},350);return}
  if(t.id==="npcQ"){UI.npcQ=t.value;clearTimeout(ACT.nt);ACT.nt=setTimeout(()=>{render();const q=$("npcQ");q.focus();q.setSelectionRange(q.value.length,q.value.length)},300);return}
  if(t.id==="logQ"){UI.logQ=t.value;clearTimeout(ACT.lt);ACT.lt=setTimeout(()=>{render();const q=$("logQ");q.focus();q.setSelectionRange(q.value.length,q.value.length)},300);return}
  if(t.dataset.note){byId(t.dataset.note).note=t.value;saveNow();return}if(t.dataset.gmnote){byId(t.dataset.gmnote).gmNote=t.value;saveNow();return}
  if(t.id==="gmNotes"){S.gmNotes=t.value;saveNow();return}if(t.dataset.npcsec){S.npc[t.dataset.npcsec]=Object.assign(S.npc[t.dataset.npcsec]||{},{secret:t.value});saveNow();return}
  if(t.dataset.cmg!=null&&t.type!=="checkbox"&&t.tagName!=="SELECT"){CM.groups[+t.dataset.cmg][t.dataset.f]=t.value;return}
  if(t.id==="ckManual"){CK.manual=t.value}});
document.addEventListener("change",ev=>{const t=ev.target;
  if(t.id==="fileIn"){if(t.files[0])importJSON(t.files[0]);t.value="";return}
  if(t.id==="ckWho"){CK.who=t.value;resetCKmods();renderCheck();return}if(t.id==="ckStat"){CK.stat=t.value;renderCheck();return}if(t.id==="ckSkill"){CK.skill=t.value;CK.stat=skBaseStat(ckEnt(),t.value)||CK.stat;resetCKmods();renderCheck();return}
  if(t.dataset.mod){CKmodState[t.dataset.mod]=t.checked;CK.gmSet=true;ckPreview();return}
  if(t.id==="ckCoop"){CK.coop=t.checked;ckPreview();return}if(t.id==="ckRep"){CK.rep=+t.value;ckPreview();return}if(t.id==="ckBless"){CK.bless=+t.value;ckPreview();return}if(t.id==="ckCustom"){CK.custom=+t.value;CK.gmSet=true;ckPreview();return}
  if(t.id==="ckOpp"){const[m,id]=t.value.split(":");CK.opp={mode:m,id,t:12,adv:0};renderCheck();return}if(t.id==="ckOppT"){CK.opp.t=+t.value;ckPreview();return}if(t.id==="ckOppSk"){CK.opp.skill=t.value;ckPreview();return}if(t.id==="ckOppAdv"){CK.opp.adv=+t.value;return}
  if(t.dataset.cmg!=null){const g=CM.groups[+t.dataset.cmg];g[t.dataset.f]=t.type==="checkbox"?t.checked:t.value;if(t.dataset.f==="boss"&&t.checked)g.n=1;renderCM();return}
  if(t.id==="portal"){S.portal=t.checked;log(`[GM] 진영 통로 ${t.checked?"열림":"닫힘"}`,{gm:true});commit();return}
  if(t.id&&t.id.startsWith("att_")){const id=t.id.slice(4);S.npc[id]=Object.assign(S.npc[id]||{},{att:t.value});saveNow();return}
  if(t.id&&t.id.startsWith("rep_")){const id=t.id.slice(4);S.npc[id]=Object.assign(S.npc[id]||{},{rep:+t.value,att:attFromRep(+t.value)});saveNow();render();return}});
document.addEventListener("change",ev=>{if(ev.target.id==="foeTgtSel"&&S&&S.combat){S.combat.ai={tgt:ev.target.value};commit()}});
}
