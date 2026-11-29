// state/store.js — 상태: 현재 캠페인(S), 되돌리기(U), 화면 상태(UI), 저장 슬롯·불러오기·이전 버전 변환. S/U 교체는 setS/setU로만.
import {FACTIONS} from "../data/rules.js";
import {ensurePc, normItems} from "../engine/character.js";
import {newId} from "../engine/dice.js";
import {dayOf} from "../engine/time.js";
import {hooks} from "./hooks.js";
import {SETTINGS} from "../config/settings.js";

/* ================= STATE / SAVE ================= */
export const IDX="isekai-trpg:slots",SK=id=>"isekai-trpg:slot:"+id,CUR="isekai-trpg:current";
export function lsGet(k,f){try{const v=localStorage.getItem(k);return v?JSON.parse(v):f}catch(e){return f}}
export function lsSet(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}}
export let S=null;
            // current campaign
export let U=[];
/* the only way other modules replace the current campaign / undo stack */
export function setS(v){S=v;return v}
export function setU(v){U=v;return v}
              // undo stack (json strings)
export let UI={tab:"play",logQ:"",npcQ:"",selPc:null,wz:null,gmUnlocked:false};
export function blankCampaign(name){return{v:1,id:newId(),name:name||"새 캠페인",ruleset:"핵심 규칙서 v3.3",created:Date.now(),updated:Date.now(),
  settings:{pin:"",gmHint:SETTINGS.gmHint,playerView:SETTINGS.defaultPlayerView},started:false,t:8*60,scene:1,turnIdx:0,
  region:"중앙 평원",place:"교역 도시",portal:false,gold:0,stash:[],
  pcs:[],foes:[],combat:null,ev:null,evHist:[],pending:[],objs:[],clues:[],used:{},known:{},cleared:[],towers:{},dg:null,
  lastLongDay:0,card:null,seal:0,npc:{},fac:Object.fromEntries(FACTIONS.map(f=>[f,0])),gmNotes:"",log:[],foeQueue:[],sceneRounds:0}}
export function slots(){return lsGet(IDX,[])}
export function saveNow(){if(!S)return;S.updated=Date.now();const ok=lsSet(SK(S.id),S);
  const L=slots().filter(x=>x.id!==S.id);L.unshift({id:S.id,name:S.name,updated:S.updated,pcs:S.pcs.map(p=>p.name).join(", "),day:dayOf(S.t)});lsSet(IDX,L);lsSet(CUR,S.id);
  hooks.saved(ok)}
export function loadSlot(id){const s=lsGet(SK(id),null);if(!s)return false;S=migrate(s);U=[];lsSet(CUR,id);return true}
export function deleteSlot(id){try{localStorage.removeItem(SK(id))}catch(e){}lsSet(IDX,slots().filter(x=>x.id!==id));if(S&&S.id===id)S=null}
export function migrate(s){const b=blankCampaign(s.name);for(const k in b)if(s[k]===undefined)s[k]=b[k];s.settings=Object.assign(b.settings,s.settings||{});s.pcs.forEach(ensurePc);s.stash=normItems(s.stash);return s}
export function snap(){if(!S)return;U.push(JSON.stringify(S));if(U.length>SETTINGS.undoDepth)U.shift()}
export function commit(){saveNow();hooks.render()}
