// tests/unit/helpers.mjs — 순수 엔진 단위 테스트 공용 도우미 (브라우저 없이 node로 실행).
// 목적: 빈 캠페인 준비, 시드 고정 난수, 정해진 눈을 순서대로 내는 난수, 시험용 PC/적 생성.
import {setS, blankCampaign} from "../../state/store.js";
import {setRng, seeded} from "../../engine/dice.js";
import {ensurePc} from "../../engine/character.js";

export const STATS0 = {힘:10,민첩:10,체력:10,지능:10,지혜:10,매력:10,속도:10,행운:10};

/** 새 빈 캠페인을 S로 만든다. */
export function fresh(seed = 1) { setRng(seeded(seed)); return setS(blankCampaign("테스트")); }

/** 주어진 눈(face, 1~s)을 순서대로 내는 난수. 다 쓰면 예외 → 테스트가 예상보다 많이 굴리면 바로 드러난다. */
export function faces(...seq) {
  // d(s)는 floor(rng*s)+1 이므로 (v-0.5)/s 를 돌려주면 정확히 v가 나온다. 면 수를 모르므로 d()쪽 s를 알아야 한다 →
  // 대신 {v,s} 쌍 또는 숫자(d20 가정)를 받는다.
  const q = seq.map(x => typeof x === "number" ? {v:x, s:20} : x);
  setRng(() => { if (!q.length) throw new Error("faces: 준비한 눈이 모자람"); const {v, s} = q.shift(); return (v - 0.5) / s; });
  return q;
}
/** 고정 값 v/s 만 계속 낸다 (예: always(10,20)). */
export function always(v, s = 20) { setRng(() => (v - 0.5) / s); }

let n = 0;
/** 시험용 PC. o로 덮어쓴다. */
export function pc(o = {}) {
  const e = {id:"pc" + (++n), kind:"pc", name:"PC" + n, player:"P", lv:1, xp:0, cls:"파이터", hd:10, race:"인간",
    stats:{...STATS0, ...(o.stats || {})}, skills:[{n:"회피", g:1, c:0}, {n:"근접 전투", g:1, c:0}],
    weapons:[{n:"롱소드", die:"1D8", type:"melee", grade:0}], armor:"없음", hp:20, hpMax:20, hdLeft:1, mana:0, manaMax:0,
    conds:[], items:[], ...o, stats:{...STATS0, ...(o.stats || {})}};
  ensurePc(e); return e;
}
/** 시험용 적 (등급표 대신 수치를 직접 준다). */
export function foe(o = {}) {
  return {id:"foe" + (++n), kind:"foe", name:"적" + n, tier:"하급", hp:30, hpMax:30, atk:12, eva:10, dmg:"1D6", dr:0, speed:10,
    attacks:1, canCounter:false, boss:false, acts:1, traits:"", hidden:false, conds:[], xp:25, ...o};
}
