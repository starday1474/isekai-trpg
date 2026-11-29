// engine/util.js — 엔진: 숫자 서식 도우미 (DOM 없음).
export const sg=n=>n>=0?"+"+n:"−"+Math.abs(n);
export const sMod=v=>Math.floor((v-10)/2);
export const fmt2=n=>String(n).padStart(2,"0");
