// ui/dom.js — UI: DOM 도우미 ($, esc, toast, isGM, 입력 위젯).
/* ================= CORE ================= */
export const $=id=>document.getElementById(id);
export const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
export function toast(t,ms=2600){const x=$("toast");x.textContent=t;x.hidden=false;clearTimeout(toast.h);toast.h=setTimeout(()=>x.hidden=true,ms)}
export const isGM=()=>document.body.classList.contains("gm");
const opt=(v,l,sel)=>`<option value="${esc(v)}"${sel?" selected":""}>${esc(l)}</option>`;
export const sel=(id,items,cur,attrs="")=>`<select id="${id}" ${attrs}>${items.map(([v,l])=>opt(v,l,String(v)===String(cur))).join("")}</select>`;
/* ================= ACTIONS ================= */
export const num=(id,f=0)=>{const x=$(id);const v=x?parseInt(x.value,10):NaN;return isNaN(v)?f:v};
