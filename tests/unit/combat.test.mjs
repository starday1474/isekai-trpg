// 전투 규칙 (rules_core.md 9·10장, skills.md 4장). 눈은 faces()로 정확히 정해 굴린다.
import test from "node:test";
import assert from "node:assert/strict";
import {S} from "../../state/store.js";
import {doAttack, startCombat, nextTurn, applyDamage} from "../../engine/combat.js";
import {setRng} from "../../engine/dice.js";
import {fresh, faces, always, pc, foe} from "./helpers.mjs";
import {SETTINGS} from "../../config/settings.js";

const D20 = v => ({v, s:20}), D8 = v => ({v, s:8}), D6 = v => ({v, s:6}), D4 = v => ({v, s:4});
function setup(pcs, foes) { fresh(); S.pcs.push(...pcs); S.foes.push(...foes); }
const res = L => L.res;

test("명중 피해 = 무기 주사위 + 힘 보정 − 피해 감소", () => {
  const A = pc({stats:{힘:16}}), F = foe({eva:10, dr:1}); setup([A], [F]);
  faces(D20(5), D20(15), D8(4)); // 공격 5/12 성공, 회피 15/10 실패
  const L = doAttack(A.id, 0, F.id); assert.ok(res(L)[0].hit);
  assert.equal(res(L)[0].dmg, 4 + 3 - 1); assert.equal(F.hp, 30 - 6);
});
test("피해는 최소 1", () => {
  const A = pc({stats:{힘:4}}), F = foe({eva:1, dr:5}); setup([A], [F]);
  faces(D20(2), D20(15), D8(1)); assert.equal(res(doAttack(A.id, 0, F.id))[0].dmg, 1);
});
test("공격 대성공: 회피 없이 명중, 피해 주사위 2배 (보정은 1번), 중상표", () => {
  const A = pc({stats:{힘:16}}), F = foe({dr:1}); setup([A], [F]);
  faces(D20(1), D8(5), D8(6), D6(5)); // 회피 굴림이 없다면 다음 눈은 바로 피해
  const r = res(doAttack(A.id, 0, F.id))[0]; assert.ok(r.crit); assert.equal(r.dmg, 11 + 3 - 1);
});
test("강타 치명타는 추가 주사위(1D4)도 2배 (10장 '추가 주사위 포함')", () => {
  const A = pc({stats:{힘:7}}), F = foe({dr:0}); setup([A], [F]); // 힘 5~9 → 강타(+1D4), 보정 −2
  faces(D20(1), D8(3), D8(3), D4(4), D4(4), D6(5));
  const r = res(doAttack(A.id, 0, F.id, {power:true}))[0]; assert.equal(r.dmg, 6 + 8 - 2);
});
test("PC는 체력 5 이상이면 받는 물리 피해 감소(단단한 몸 −1)", () => {
  const D = pc({stats:{체력:6}}); setup([D], []); assert.equal(applyDamage(D, 5).v, 4);
  assert.equal(applyDamage(D, 5, false).v, 5);
});
test("공격 대실패(20)는 빗나감", () => {
  const A = pc(), F = foe(); setup([A], [F]); faces(D20(20), D20(15));
  const r = res(doAttack(A.id, 0, F.id))[0]; assert.ok(!r.hit); assert.ok(r.fumble);
});
test("둘 다 같은 눈으로 성공 → 지키는 쪽 (빗나감)", () => {
  const A = pc(), F = foe({eva:10}); setup([A], [F]); faces(D20(6), D20(6));
  assert.ok(!res(doAttack(A.id, 0, F.id))[0].hit);
});
test("공격 쪽 압도가 회피 목표값을 낮춘다", () => {
  const F = foe({atk:23}), D = pc({stats:{민첩:12}}); setup([D], [F]); // 회피 13 − 압도 4 = 9
  faces(D20(15), D20(10), {v:3, s:6}); const r = res(doAttack(F.id, 0, D.id))[0]; assert.ok(r.hit);
});
test("회피 쪽 압도도 공격 목표값을 낮춘다 (압도는 대항의 양쪽에 적용)", () => {
  const F = foe({atk:12}), D = pc({stats:{민첩:20}, skills:[{n:"회피", g:4, c:0}]}); setup([D], [F]); // 회피 24 → 압도 5, 공격 12→7
  faces(D20(9), D20(20)); // 공격 9 > 7 실패, 회피 대실패 → 둘 다 실패 → 지키는 쪽
  assert.ok(!res(doAttack(F.id, 0, D.id))[0].hit);
});
test("근접 공격을 피하면 반격: 공격자 차례가 끝나고 상급 적은 반격 (autoFoeCounter 설정 시 즉시)", t => {
  SETTINGS.autoFoeCounter = true; t.after(() => { SETTINGS.autoFoeCounter = false; });
  const A = pc({stats:{속도:20}}), F = foe({speed:5, canCounter:true, eva:12}); setup([A], [F]);
  always(10); startCombat([A.id], [F]); assert.equal(S.combat.order[0].id, A.id);
  assert.equal(S.combat.acts, 1 + 3, "속도 4배 → 추가 행동 +3");
  faces(D20(5), D20(8), D20(9), {v:2, s:6}); // 공격 5 성공, 회피 8 성공·높은 눈 → 반격, 반격 공격(회피 없음) 9/12 명중
  const L = doAttack(A.id, 0, F.id); assert.ok(res(L)[0].counter);
  assert.equal(S.combat.acts, 0); assert.equal(S.combat.move, 0); assert.equal(S.combat.bonus, 0);
  assert.ok(L.chain && L.chain.res[0].hit, "적 반격 자동 실행");
  assert.equal(S.combat.counter, null); assert.equal(A.hp, 20 - 1, "피해 2 − 강철 몸 2 → 최소 1");
});
test("하급·중급 적은 반격하지 못한다", () => {
  const A = pc(), F = foe({canCounter:false, eva:12}); setup([A], [F]); faces(D20(5), D20(8));
  assert.ok(!res(doAttack(A.id, 0, F.id))[0].counter);
});
test("PC가 적의 근접 공격을 피하면 반격 기회가 PC에게 생긴다 (회피 대성공이면 유리)", () => {
  const P = pc({stats:{속도:5}}), F = foe({speed:10}); setup([P], [F]); always(10); startCombat([P.id], [F]);
  assert.equal(S.combat.order[0].id, F.id);
  faces(D20(5), D20(1)); const r = res(doAttack(F.id, 0, P.id))[0]; assert.ok(r.counter);
  assert.deepEqual([S.combat.counter.by, S.combat.counter.adv], [P.id, true]); assert.equal(S.combat.acts, 0);
});
test("원거리 공격은 반격 불가, 단 잔상(민첩 15)은 원거리도 반격하고 반격이 유리", () => {
  const bow = [{n:"장궁", die:"1D8", type:"ranged", grade:0}];
  const A = pc({weapons:bow, items:[{n:"화살", q:5}], skills:[{n:"원거리 전투", g:0, c:0}]});
  const D14 = pc({stats:{민첩:14}}), D15 = pc({stats:{민첩:15}}); setup([A, D14, D15], []);
  faces(D20(5), D20(9)); assert.ok(!res(doAttack(A.id, 0, D14.id))[0].counter);
  faces(D20(5), D20(9)); const r = res(doAttack(A.id, 0, D15.id))[0]; assert.ok(r.counter); assert.equal(r.cAdv, true);
});
test("잔상은 근접 반격도 유리하게 한다", () => {
  const A = pc(), D = pc({stats:{민첩:15}}); setup([A, D], []); faces(D20(5), D20(9));
  assert.equal(res(doAttack(A.id, 0, D.id))[0].cAdv, true);
});
test("완벽 회피의 '다음 행동 유리'는 다음 회피에 쓰이지 않고 다음 공격에 쓰인다", () => {
  const A = pc(), D = pc(); setup([A, D], []);
  faces(D20(5), D20(1)); doAttack(A.id, 0, D.id); assert.ok(D.advNext);
  faces(D20(15), D20(9)); doAttack(A.id, 0, D.id); // 회피는 1D20 하나만 굴린다 (유리였다면 눈 2개)
  assert.ok(D.advNext, "회피에 소모되지 않음");
});
test("추가 행동: 2·3·4배 → +1/+2/+3, 질풍(속도 15)은 1.5/2.5/3.5배, 최대 +3", () => {
  const cases = [[14, 7, 1], [14, 8, 0], [12, 4, 2], [30, 5, 3], [15, 10, 1], [15, 6, 2], [15, 4, 3], [16, 5, 2], [9, 10, 0]];
  for (const [ps, fs, ex] of cases) {
    const P = pc({stats:{속도:ps}}), F = foe({speed:fs}); setup([P], [F]); always(10); startCombat([P.id], [F]);
    const C = S.combat; if (C.order[0].id !== P.id) { nextTurn(); }
    assert.equal(S.combat.ex, ex, `속도 ${ps} vs ${fs}`);
  }
});
test("적에게도 추가 행동이 똑같이 적용된다 (9장 예: 속도 16 vs 5 → +2)", () => {
  const P = pc({stats:{속도:5}}), F = foe({speed:16}); setup([P], [F]); always(10); startCombat([P.id], [F]);
  assert.equal(S.combat.order[0].id, F.id); assert.equal(S.combat.ex, 2);
});
test("순서: 속도 높은 순, 동점은 1D20 낮은 눈이 먼저", () => {
  const P1 = pc({stats:{속도:12}}), P2 = pc({stats:{속도:12}}), F = foe({speed:11}); setup([P1, P2], [F]);
  faces(D20(14), D20(3), D20(9), D20(9), D20(9)); startCombat([P1.id, P2.id], [F]);
  assert.deepEqual(S.combat.order.map(o => o.id), [P2.id, P1.id, F.id]);
});
test("탄약: 쏠 때마다 1개, 없으면 쏠 수 없다", () => {
  const A = pc({weapons:[{n:"장궁", die:"1D8", type:"ranged", grade:0}], items:["화살 2개"]}), F = foe({eva:1}); setup([A], [F]);
  assert.equal(A.items[0].q, 2);
  always(15, 20); doAttack(A.id, 0, F.id); assert.equal(A.items[0].q, 1);
  doAttack(A.id, 0, F.id); assert.equal(A.items.length, 0, "다 쓴 묶음은 지운다");
  const hp = F.hp; assert.equal(doAttack(A.id, 0, F.id), undefined); assert.equal(F.hp, hp);
  setRng(null);
});
