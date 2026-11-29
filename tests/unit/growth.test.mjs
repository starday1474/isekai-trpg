// 성장·마나·소지품 (skills.md 1장, classes_levels.md 2·3장, rules_core.md 11장).
import test from "node:test";
import assert from "node:assert/strict";
import {S} from "../../state/store.js";
import {giveXP, lvUp} from "../../engine/growth.js";
import {countSuccess, maxMana, topGrade, addItem, normItems, clsMod} from "../../engine/character.js";
import {castSpell} from "../../engine/magic.js";
import {setRng, seeded} from "../../engine/dice.js";
import {fresh, faces, always, pc} from "./helpers.mjs";

test("스킬 등급: 없음→I 10번, I→II 10번, II→III 20번, III→IV 30번, IV에서 멈춤", () => {
  fresh(); const e = pc({skills:[{n:"은신", g:0, c:0}]}); const s = e.skills.find(x => x.n === "은신");
  const need = [10, 10, 20, 30];
  for (let g = 0; g < 4; g++) { for (let i = 0; i < need[g] - 1; i++) countSuccess(e, "은신"); assert.equal(s.g, g); countSuccess(e, "은신"); assert.equal(s.g, g + 1); assert.equal(s.c, 0); }
  countSuccess(e, "은신"); assert.equal(s.g, 4); assert.equal(s.c, 0);
});
test("경험치: 누적 300이면 2레벨 대기, 레벨 업 HP = 히트 다이 + 체력 보정(최소 1)", () => {
  fresh(); const e = pc({stats:{체력:14}}); S.pcs.push(e);
  giveXP([e], 299); assert.ok(!e.pendingLv); giveXP([e], 1); assert.ok(e.pendingLv);
  faces({v:6, s:10}); lvUp(e); assert.equal(e.lv, 2); assert.equal(e.hpMax, 20 + 6 + 2); assert.equal(e.hdLeft, 2);
  assert.ok(!e.pendingLv);
  const w = pc({stats:{체력:3}}); S.pcs.push(w); faces({v:1, s:10}); lvUp(w); assert.equal(w.hpMax, 21, "1 − 4 → 최소 1");
  setRng(null);
});
test("한 번에 여러 레벨 분량 XP면 올린 뒤에도 대기가 남는다", () => {
  fresh(); const e = pc(); S.pcs.push(e); giveXP([e], 1000); setRng(seeded(3)); lvUp(e); assert.ok(e.pendingLv, "900 이상 → 3레벨 가능"); lvUp(e); assert.ok(!e.pendingLv);
});
test("5레벨: 등급 I 이상 스킬 2개(서로 다름) +1", () => {
  fresh(); const e = pc({lv:4, skills:[{n:"회피", g:1, c:0}, {n:"근접 전투", g:1, c:0}, {n:"은신", g:0, c:0}]}); S.pcs.push(e);
  setRng(seeded(9)); lvUp(e); assert.equal(e.lv, 5);
  assert.deepEqual(e.skills.filter(s => ["회피", "근접 전투", "은신"].includes(s.n)).map(s => s.g), [2, 2, 0]);
});
test("클래스 보정: 1~4 +1, 5~8 +2, … 17~20 +5", () => {
  const T = {1:1, 4:1, 5:2, 8:2, 9:3, 13:4, 16:4, 17:5, 20:5}; for (const [l, v] of Object.entries(T)) assert.equal(clsMod(+l), v);
});
test("최대 마나: 완전 시전 레벨×2 + 주문 스탯 보정, 반 시전 레벨 + 보정, 최소 1", () => {
  fresh();
  assert.equal(maxMana(pc({cls:"위저드", lv:3, stats:{지능:16}})), 9);
  assert.equal(maxMana(pc({cls:"위저드", lv:1, stats:{지능:4}})), 1);
  assert.equal(maxMana(pc({cls:"팔라딘", lv:5, stats:{매력:14}})), 7);
  assert.equal(maxMana(pc({cls:"파이터", lv:5})), 0);
});
test("시전 최고 등급: 완전 1·3·5·7·9레벨에 1~5, 반 1·5·9·13·17레벨에 1~5", () => {
  const F = {1:1, 2:1, 3:2, 5:3, 7:4, 9:5, 20:5}, H = {1:1, 4:1, 5:2, 9:3, 13:4, 17:5};
  for (const [l, g] of Object.entries(F)) assert.equal(topGrade(pc({cls:"위저드", lv:+l})), g, "완전 " + l);
  for (const [l, g] of Object.entries(H)) assert.equal(topGrade(pc({cls:"팔라딘", lv:+l})), g, "반 " + l);
});
function caster() { fresh(); const e = pc({cls:"위저드", lv:5, stats:{지능:16}, mana:10, manaMax:13, skills:[{n:"주문 시전", g:1, c:0}], spells:["투명화", "비행"]}); S.pcs.push(e); return e; }
test("시전: 성공은 마나 전부, 실패는 절반(올림), 대성공은 0, 대실패는 전부 (11장)", () => {
  let e = caster(); faces(5); castSpell(e.id, "비행", [e.id]); assert.equal(e.mana, 10 - 4);
  e = caster(); faces(19); castSpell(e.id, "비행", [e.id]); assert.equal(e.mana, 10 - 2);
  e = caster(); faces(19); castSpell(e.id, "투명화", [e.id]); assert.equal(e.mana, 10 - 1, "2의 절반 1");
  e = caster(); faces(1); castSpell(e.id, "비행", [e.id]); assert.equal(e.mana, 10);
  e = caster(); faces(20); castSpell(e.id, "비행", [e.id]); assert.equal(e.mana, 10 - 4);
  setRng(null);
});
test("시전 목표값 = 주문 스탯 + 주문 시전 등급 + 등급 보정(3등급 −4)", () => {
  const e = caster(); faces(13); castSpell(e.id, "비행", [e.id]); // 16 + 1 − 4 = 13 → 성공
  assert.equal(e.mana, 6); const e2 = caster(); faces(14); castSpell(e2.id, "비행", [e2.id]); assert.equal(e2.mana, 8);
  setRng(null);
});
test("마나가 모자라면 시전하지 않는다", () => {
  const e = caster(); e.mana = 3; always(5); castSpell(e.id, "비행", [e.id]); assert.equal(e.mana, 3); setRng(null);
});
test("소지품: 같은 이름은 합치고 '화살 20개'는 수량으로 읽는다, 마법 물품은 따로", () => {
  const L = normItems(["화살 20개", {n:"화살", q:5}, "밧줄", "밧줄", "횃불 x3"]);
  assert.deepEqual(L.map(x => [x.n, x.q]), [["화살", 25], ["밧줄", 2], ["횃불", 3]]);
  addItem(L, {n:"빛나는 검", magic:true}); addItem(L, {n:"빛나는 검", magic:true}); assert.equal(L.filter(x => x.n === "빛나는 검").length, 2);
});
