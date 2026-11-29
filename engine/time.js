// engine/time.js — 엔진: 게임 시계 (일차·시각·시간대) (DOM 없음).
import {fmt2} from "./util.js";
import {S} from "../state/store.js";

/* ================= TIME ================= */
export const dayOf=t=>Math.floor(t/1440)+1;
export const hm=t=>`${fmt2(Math.floor(t%1440/60))}:${fmt2(t%60)}`;
export const todOf=t=>{const h=Math.floor(t%1440/60);return h<6?"새벽":h<12?"아침":h<18?"낮":h<21?"저녁":"밤"};
export const isNight=()=>{const h=Math.floor(S.t%1440/60);return h>=21||h<6};
export const clockTxt=()=>`${dayOf(S.t)}일차 ${hm(S.t)} ${todOf(S.t)}`;
export const dur=m=>{m=Math.max(0,Math.round(m));const dd=Math.floor(m/1440),h=Math.floor(m%1440/60),mi=m%60;return[dd?dd+"일":"",h?h+"시간":"",mi&&!dd?mi+"분":""].filter(Boolean).join(" ")||"0분"};
