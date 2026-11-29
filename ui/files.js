// ui/files.js — UI: 캠페인 파일 내보내기/가져오기.
import {newId} from "../engine/dice.js";
import {dayOf} from "../engine/time.js";
import {S, UI, migrate, saveNow, setS, setU, slots} from "../state/store.js";
import {toast} from "./dom.js";
import {render} from "./render.js";

export function exportJSON(){const blob=new Blob([JSON.stringify(S,null,1)],{type:"application/json"});const a=document.createElement("a");
  a.href=URL.createObjectURL(blob);a.download=`${S.name.replace(/[\\/:*?"<>|]/g,"_")}-${dayOf(S.t)}일차.json`;document.body.append(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500);toast("캠페인 파일을 내려받았습니다.")}
export function importJSON(file){const fr=new FileReader();fr.onload=()=>{try{const s=JSON.parse(fr.result);if(!s||!Array.isArray(s.pcs)||typeof s.t!=="number")throw 0;
    if(slots().some(x=>x.id===s.id)&&!(S&&S.id===s.id)){s.id=newId();s.name+=" (불러옴)"}
    setS(migrate(s));setU([]);saveNow();UI.tab="play";render();toast(`'${S.name}' 불러옴`)}catch(e){alert("캠페인 파일을 읽지 못했습니다.")}};fr.readAsText(file)}
