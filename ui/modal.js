// ui/modal.js — UI: 공용 모달 창.
import {$} from "./dom.js";

/* ================= MODAL ================= */
export let M={update:null,onClose:null};
export function openModal(html,update){$("mbody").innerHTML=html;$("modal").hidden=false;M.update=update||null;const f=$("mbody").querySelector("input:not([type=checkbox]),select,textarea");}
export function closeModal(){$("modal").hidden=true;$("mbody").innerHTML="";const c=M.onClose;M={update:null,onClose:null};if(c)c()}
