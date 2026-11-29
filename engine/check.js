// engine/check.js — 엔진: 판정 카드용 순수 도우미 (기본 난이도, 공식 문자열) (DOM 없음).
import {GR} from "../data/classes.js";
import {fmtT} from "./dice.js";
import {S} from "../state/store.js";

export function suggestDiff(){if(S.dg)return GR[S.dg.grade].diff;return-2}
export function formulaTxt(base,label,parts,T){return`${label} ${base}`+parts.map(p=>` ${p.v>=0?"+":"−"} ${p.l} ${Math.abs(p.v)}`).join("")+` = ${fmtT(T)}`+(T.clamped?" (보정 합 ±10에서 잘림)":"")+(T.raw<1?" (1로 맞춤)":"")}
