// 판정 핵심 규칙 (rules_core.md 3·5·6·7장). 기대값은 규칙 문서에서 직접 계산한 것이다.
import test from "node:test";
import assert from "node:assert/strict";
import {target, judge, opposed, d20, rollExpr, d, setRng, seeded, fmtT} from "../../engine/dice.js";
import {sMod} from "../../engine/util.js";
import {faces} from "./helpers.mjs";

const G = v => ({l:"등급", v, kind:"grade"}), A = v => ({l:"보정", v, kind:"adj"});

test("목표값 = 스탯 + 등급 + 난이도 + 상황 보정 (3장)", () => {
  assert.equal(target(10, [G(2), A(-4), A(1)]).t, 9);
  assert.equal(target(14, [G(4)]).t, 18);
});
test("난이도+상황 보정 합은 ±10에서 잘린다 (등급은 별도)", () => {
  const x = target(15, [A(-8), A(-6)]); assert.equal(x.t, 5); assert.equal(x.clamped, true);
  assert.equal(target(5, [A(8), A(6)]).t, 15);
  assert.equal(target(5, [G(4), A(12)]).t, 19);
});
test("목표값은 1~19로 맞춘다", () => {
  assert.equal(target(3, [A(-8)]).t, 1);
  assert.equal(target(19, [G(1)]).t, 19);
});
test("압도: 19를 넘은 만큼, 최대 5 (3장 예: 23 → 19, 압도 4)", () => {
  const x = target(19, [G(4)]); assert.equal(x.t, 19); assert.equal(x.ov, 4); assert.equal(fmtT(x), "19(압도 4)");
  assert.equal(target(19, [G(4), A(10)]).ov, 5);
  assert.equal(target(18, []).ov, 0);
});
test("1은 언제나 대성공, 20은 언제나 대실패 (5장)", () => {
  assert.ok(judge(1, 1).ok && judge(1, 1).crit);
  assert.ok(!judge(20, 19).ok && judge(20, 19).fumble);
  assert.ok(judge(12, 12).ok); assert.ok(!judge(13, 12).ok);
});
test("대항: 한쪽만 성공하면 그쪽 (6장)", () => {
  assert.equal(opposed({r:5, t:10}, {r:15, t:10}).win, "a");
  assert.equal(opposed({r:15, t:10}, {r:5, t:10}).win, "b");
});
test("대항: 둘 다 성공 → 대성공 우선, 다음은 높은 눈, 같으면 지키는 쪽", () => {
  assert.equal(opposed({r:1, t:10}, {r:9, t:10}).win, "a");
  assert.equal(opposed({r:9, t:10}, {r:1, t:10}).win, "b");
  assert.equal(opposed({r:9, t:10}, {r:4, t:10}).win, "a");
  assert.equal(opposed({r:4, t:10}, {r:9, t:10}).win, "b");
  assert.equal(opposed({r:7, t:10}, {r:7, t:10}).win, "b");
  assert.equal(opposed({r:1, t:10}, {r:1, t:10}).win, "b");
});
test("대항: 둘 다 실패 → 지키는 쪽", () => {
  assert.equal(opposed({r:15, t:10}, {r:16, t:10}).win, "b");
  assert.equal(opposed({r:20, t:10}, {r:20, t:10}).win, "b");
});
test("유리 = 2D20 중 낮은 값, 불리 = 높은 값 (7장)", () => {
  faces(15, 4); assert.equal(d20(1).r, 4);
  faces(15, 4); assert.equal(d20(-1).r, 15);
  faces(15); assert.equal(d20(0).r, 15);
  setRng(null);
});
test("직접 입력 값(1~20)은 굴림을 대신한다", () => {
  const x = d20(0, "20"); assert.equal(x.r, 20); assert.ok(x.manual);
  assert.notEqual(d20(0, "25").manual, true);
});
test("스탯 보정 (스탯−10)÷2 내림 (2장 표)", () => {
  const T = {1:-5, 2:-4, 3:-4, 4:-3, 5:-3, 6:-2, 7:-2, 8:-1, 9:-1, 10:0, 11:0, 12:1, 13:1, 14:2, 15:2, 16:3, 17:3, 18:4, 19:4, 20:5, 22:6};
  for (const [s, m] of Object.entries(T)) assert.equal(sMod(+s), m, "스탯 " + s);
});
test("수식 굴림: 주사위 + 고정값, 배수는 주사위 개수에만", () => {
  faces({v:3, s:6}, {v:5, s:6}); assert.equal(rollExpr("2D6+3").sum, 11);
  faces({v:1, s:6}, {v:2, s:6}, {v:3, s:6}, {v:4, s:6}); const r = rollExpr("2D6+3", 2); assert.equal(r.rolls.length, 4); assert.equal(r.sum, 13);
  setRng(null);
});
test("시드 난수는 재현되고, 모든 눈이 범위 안에 고르게 나온다", () => {
  setRng(seeded(42)); const a = Array.from({length:50}, () => d(20));
  setRng(seeded(42)); const b = Array.from({length:50}, () => d(20)); assert.deepEqual(a, b);
  const cnt = Array(7).fill(0); for (let i = 0; i < 6000; i++) { const v = d(6); assert.ok(v >= 1 && v <= 6); cnt[v]++; }
  for (let v = 1; v <= 6; v++) assert.ok(cnt[v] > 800 && cnt[v] < 1200, "눈 " + v + " " + cnt[v]);
  setRng(null); for (let i = 0; i < 200; i++) { const v = d(20); assert.ok(v >= 1 && v <= 20); }
});
