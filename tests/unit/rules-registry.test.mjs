// 레지스트리로 옮긴 규칙: 상태이상 라운드 끝 효과(15장·12장), 주문 종류 처리기(11장).
import test from "node:test";
import assert from "node:assert/strict";
import {S} from "../../state/store.js";
import {startCombat, nextTurn} from "../../engine/combat.js";
import {castSpell} from "../../engine/magic.js";
import {CONDITIONS, SPELL_TYPES} from "../../engine/registry.js";
import {addCond, has} from "../../engine/character.js";
import {setRng} from "../../engine/dice.js";
import {fresh, faces, always, pc, foe} from "./helpers.mjs";

test("기본 상태이상과 주문 종류가 등록돼 있다", () => {
  for (const n of ["출혈", "중독", "공포", "기절", "빈사"]) assert.ok(CONDITIONS.has(n), n);
  for (const n of ["공격", "범위", "자동", "상태", "치유", "지원"]) assert.ok(SPELL_TYPES.has(n), n);
});
function roundEnd() { const C = S.combat; for (let i = 0; i < C.order.length; i++) nextTurn(); }
test("출혈: 라운드 끝마다 HP −1", () => {
  fresh(); const P = pc(), F = foe({speed:1}); S.pcs.push(P); always(10); startCombat([P.id], [F]); addCond(P, "출혈");
  roundEnd(); assert.equal(P.hp, 19); roundEnd(); assert.equal(P.hp, 18);
});
test("빈사 2라운드 안에 치유가 없으면 PC 사망", () => {
  fresh(); const P = pc(), Q = pc(), F = foe({speed:1}); S.pcs.push(P, Q); always(10); startCombat([P.id, Q.id], [F]);
  P.hp = 0; addCond(P, "빈사"); roundEnd(); assert.ok(!P.dead && has(P, "빈사")); roundEnd(); assert.ok(P.dead);
});
test("자동 주문(마법 화살 3D4+3): 성공하면 대상마다 자동 명중", () => {
  fresh(); const A = pc({cls:"위저드", stats:{지능:16}, mana:5, manaMax:5, skills:[{n:"주문 시전", g:1, c:0}], spells:["마법 화살"]}); const F = foe(); S.pcs.push(A); S.foes.push(F);
  faces(5, {v:2, s:4}, {v:2, s:4}, {v:2, s:4}); castSpell(A.id, "마법 화살", [F.id]); assert.equal(F.hp, 30 - 9); assert.equal(A.mana, 4);
});
test("범위 주문: 회피가 이기면 피해 절반 (화염구 8D6)", () => {
  fresh(); const A = pc({cls:"위저드", lv:5, stats:{지능:18}, mana:10, manaMax:13, skills:[{n:"주문 시전", g:1, c:0}], spells:["화염구"]});
  const F1 = foe({eva:10, hp:99, hpMax:99}), F2 = foe({eva:10, hp:99, hpMax:99}); S.pcs.push(A); S.foes.push(F1, F2);
  faces(5, ...Array(8).fill({v:3, s:6}), 15, 9); // 시전 5/15, 피해 24, F1 회피 실패 → 24, F2 회피 9 성공·높은 눈 → 12
  castSpell(A.id, "화염구", [F1.id, F2.id]); assert.equal(F1.hp, 99 - 24); assert.equal(F2.hp, 99 - 12); setRng(null);
});
