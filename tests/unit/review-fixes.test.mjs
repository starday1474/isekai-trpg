// 리뷰(review.md B장) 지적 사항 회귀 테스트. 기대값은 knowledge/*.md 규칙 문서에서 끌어냈다.
import test from "node:test";
import assert from "node:assert/strict";
import {S} from "../../state/store.js";
import {doAttack, startCombat, soloResist, npcToFoe, makeFoe, fateReroll, counterWeapon, atkAdvSuggest, fxSuggest} from "../../engine/combat.js";
import {physRed, resistBase, armorOk, autoAdv} from "../../engine/character.js";
import {castSpell} from "../../engine/magic.js";
import {lvUp} from "../../engine/growth.js";
import {setRng, seeded} from "../../engine/dice.js";
import {NPCS} from "../../data/npcs.js";
import {CRITFX} from "../../data/rules.js";
import {SETTINGS} from "../../config/settings.js";
import {DSPEC} from "../../ui/dice-input.js";
import {fresh, faces, always, pc, foe} from "./helpers.mjs";

const D20 = v => ({v, s:20}), D8 = v => ({v, s:8}), D6 = v => ({v, s:6}), D4 = v => ({v, s:4});
function setup(pcs, foes) { fresh(); S.pcs.push(...pcs); S.foes.push(...foes); }
const res = L => L.res;
/** PC 차례로 전투를 시작한다 (PC가 훨씬 빠름). */
function pcFirst(A, F) { setup([A], [F]); always(10); startCombat([A.id], [F]); assert.equal(S.combat.order[0].id, A.id); }

/* ---------- H1: 적 반격도 GM이 고른다 (rules_core 10장 "원하지 않으면 반격하지 않아도 된다") ---------- */
test("H1 적 반격은 자동 실행되지 않고 반격 대기(C.counter)로 남는다", () => {
  const A = pc({stats:{속도:20}}), F = foe({speed:5, canCounter:true, eva:12}); pcFirst(A, F);
  faces(D20(5), D20(8));
  const L = doAttack(A.id, 0, F.id);
  assert.ok(res(L)[0].counter); assert.equal(L.chain, undefined, "자동 반격 없음");
  assert.deepEqual([S.combat.counter.by, S.combat.counter.vs], [F.id, A.id]); assert.equal(A.hp, 20);
  faces(D20(9), D6(2)); const L2 = doAttack(F.id, counterWeapon(F), A.id, {counter:true, noEvade:true});
  assert.ok(res(L2)[0].hit); assert.equal(S.combat.counter, null);
});
test("H1 설정 autoFoeCounter=true 이면 예전처럼 즉시 반격", () => {
  const A = pc({stats:{속도:20}}), F = foe({speed:5, canCounter:true, eva:12}); pcFirst(A, F);
  SETTINGS.autoFoeCounter = true;
  try { faces(D20(5), D20(8), D20(9), D6(2)); const L = doAttack(A.id, 0, F.id); assert.ok(L.chain && res(L.chain)[0].hit); assert.equal(S.combat.counter, null); }
  finally { SETTINGS.autoFoeCounter = false; }
});

/* ---------- H2: 공격·회피 불리 자동 제안 (15장 공포, 10장 무거움, 10장 다룰 수 없는 갑옷) ---------- */
test("H2 공포 상태 PC의 공격은 불리 제안", () => {
  fresh(); const A = pc({conds:[{n:"공포", r:3}]}); S.pcs.push(A);
  assert.deepEqual(atkAdvSuggest(A, 0).map(x => x.l), ["공포"]);
});
test("H2 힘 12 미만이 무거운 무기를 들면 공격 불리 제안, 힘 12면 없음", () => {
  fresh(); const w = [{n:"그레이트소드", die:"2D6", type:"melee", grade:0}];
  const A = pc({stats:{힘:11}, weapons:w}), B = pc({stats:{힘:12}, weapons:w}); S.pcs.push(A, B);
  assert.deepEqual(atkAdvSuggest(A, 0).map(x => x.l), ["무거운 무기"]); assert.deepEqual(atkAdvSuggest(B, 0), []);
});
test("H2 다룰 수 없는 갑옷(판금 위저드)은 공격 불리 제안 (classes_levels 4-2)", () => {
  fresh(); const W = pc({cls:"위저드", armor:"판금"}); S.pcs.push(W);
  assert.deepEqual(atkAdvSuggest(W, 0).map(x => x.l), ["다룰 수 없는 갑옷"]);
  assert.equal(armorOk(pc({cls:"파이터", armor:"판금"})), true);
  assert.equal(armorOk(pc({cls:"바드", armor:"사슬 셔츠"})), false, "바드는 가벼운 갑옷만");
  assert.equal(armorOk(pc({cls:"클레릭", armor:"사슬 셔츠"})), true);
  assert.equal(armorOk(pc({cls:"클레릭", armor:"판금"})), false);
  assert.equal(armorOk(pc({cls:"몽크", armor:"가죽"})), false, "몽크는 갑옷 없음");
  assert.equal(armorOk(pc({cls:"위저드", armor:"없음", shield:true})), false, "위저드는 방패도 못 다룸");
});
test("H2 다룰 수 없는 갑옷이면 회피 굴림이 자동으로 불리 (2D20 높은 값)", () => {
  const F = foe({atk:12}), W = pc({cls:"위저드", armor:"판금"}); setup([W], [F]); // 회피 10+1−3 = 8
  faces(D20(2), D20(3), D20(15), D6(4)); // 공격 2 성공 / 회피 [3,15]→15 실패 → 명중
  assert.ok(res(doAttack(F.id, 0, W.id))[0].hit);
});
test("H2 완벽 회피 후 유리는 회피 제안에 넣지 않는다 (다음 '행동'에만)", () => {
  fresh(); const A = pc({advNext:true}); assert.deepEqual(autoAdv(A, {evade:true}), []);
});

/* ---------- H3: 다룰 수 없는 갑옷이면 주문을 쓸 수 없다 (rules_core 10장) ---------- */
test("H3 판금 위저드의 시전은 막히고 마나·굴림 없음, GM이 강행하면 시전", () => {
  fresh(); const W = pc({cls:"위저드", armor:"판금", spells:["마법 화살"], mana:5, manaMax:5}); const F = foe(); S.pcs.push(W); S.foes.push(F);
  setRng(() => { throw new Error("굴리면 안 됨"); });
  const r = castSpell(W.id, "마법 화살", [F.id]); assert.equal(r && r.blocked, "armor"); assert.equal(W.mana, 5);
  always(5, 20); castSpell(W.id, "마법 화살", [F.id], {force:true}); assert.equal(W.mana, 4);
});

/* ---------- H4: 클레릭 신의 응답 (classes_levels 184행) ---------- */
test("H4 클레릭 시전 대실패는 일반 실패(마나 절반)로 친다", () => {
  fresh(); const Cl = pc({cls:"클레릭", spells:["회복"], mana:5, manaMax:5}), Wz = pc({cls:"위저드", spells:["투명화"], mana:5, manaMax:5}); S.pcs.push(Cl, Wz);
  faces(D20(20)); castSpell(Cl.id, "회복", [Cl.id]); assert.equal(Cl.mana, 5 - 1, "2등급 마나 2의 절반");
  faces(D20(20)); castSpell(Wz.id, "투명화", [Wz.id]); assert.equal(Wz.mana, 5 - 2, "다른 클래스는 전부");
});

/* ---------- H5: 운명 포인트로 공격·회피 굴림 다시 (rules_core 8장) ---------- */
test("H5 PC 명중 굴림을 운명 포인트로 다시: 다른 굴림은 그대로, 두 번째 결과 확정", () => {
  const A = pc({stats:{힘:10}}), F = foe({eva:10}); setup([A], [F]);
  faces(D20(15), D20(15)); const L = doAttack(A.id, 0, F.id); assert.ok(!res(L)[0].hit);
  faces(D20(5), D8(4)); const L2 = fateReroll(L, "명중1"); // 회피 15는 그대로 → 실패, 명중
  assert.ok(res(L2)[0].hit); const A2 = S.pcs[0]; assert.equal(A2.fate, 2); assert.equal(S.foes[0].hp, 30 - 4);
  assert.equal(fateReroll(L2, "명중1"), null, "같은 굴림은 한 번만");
});
test("H5 PC 회피 굴림 다시 (적 공격), 적의 굴림은 PC가 다시 굴릴 수 없다", () => {
  const F = foe({atk:12}), P = pc(); setup([P], [F]);
  faces(D20(5), D20(18), D6(3)); const L = doAttack(F.id, 0, P.id); assert.ok(res(L)[0].hit);
  assert.equal(fateReroll(L, "명중1"), null, "적의 굴림");
  faces(D20(3)); const L2 = fateReroll(L, "회피1"); // 공격 5 vs 회피 3: 둘 다 성공, 높은 눈 5 → 여전히 명중? → 회피 8로
  assert.ok(L2); assert.equal(S.pcs[0].fate, 2);
});
test("H5 회피 다시 굴려 이기면 피해가 사라진다", () => {
  const F = foe({atk:12}), P = pc(); setup([P], [F]);
  faces(D20(5), D20(18), D6(3)); const L = doAttack(F.id, 0, P.id); assert.equal(P.hp, 20 - 1);
  faces(D20(8)); const L2 = fateReroll(L, "회피1"); assert.ok(!res(L2)[0].hit); assert.equal(S.pcs[0].hp, 20);
});
test("H5 운명 포인트가 없으면 다시 굴릴 수 없다", () => {
  const A = pc({fate:0}), F = foe(); setup([A], [F]); faces(D20(15), D20(15));
  assert.equal(fateReroll(doAttack(A.id, 0, F.id), "명중1"), null);
});

/* ---------- M1: 근접 무기 없는 PC의 반격은 맨손 (10장 반격 = 근접 공격) ---------- */
test("M1 활만 든 PC(화살 없음)도 맨손으로 반격하고 반격 대기가 풀린다", () => {
  const F = foe({atk:12, eva:5}), P = pc({weapons:[{n:"단궁", die:"1D6", type:"ranged", grade:0}]}); setup([P], [F]);
  always(10); startCombat([P.id], [F]); // 속도 같음 → 순서 무관, 반격만 본다
  faces(D20(5), D20(8)); const L = doAttack(F.id, 0, P.id); assert.ok(res(L)[0].counter);
  assert.equal(counterWeapon(P), -1);
  faces(D20(3)); const L2 = doAttack(P.id, counterWeapon(P), F.id, {counter:true, noEvade:true});
  assert.ok(L2 && res(L2)[0].hit); assert.match(L2[0], /맨손/); assert.equal(S.combat.counter, null);
  assert.equal(F.hp, 30 - 1, "맨손 피해 1 + 힘 보정 0");
});

/* ---------- M2: 반격 = 공격 행동 1회 (추가 공격이 있으면 그 횟수만큼) — 규칙대로 유지 ---------- */
test("M2 공격 2회 적의 반격은 2회 공격 (rules_core 10장 '추가 공격이 있으면 그 횟수만큼')", () => {
  const A = pc({stats:{속도:20}}), F = foe({speed:5, canCounter:true, eva:12, attacks:2}); pcFirst(A, F);
  faces(D20(5), D20(8)); doAttack(A.id, 0, F.id); assert.equal(S.combat.counter.n, 2);
  faces(D20(9), D6(2), D20(9), D6(2)); assert.equal(res(doAttack(F.id, 0, A.id, {counter:true, noEvade:true})).length, 2);
});

/* ---------- M3: 적 저항은 종류별 (6장 저항 표) ---------- */
test("M3 인물 명부 적은 스탯 + 스킬 등급으로 저항한다", () => {
  fresh(); const n = NPCS.find(x => x.id === "H-003"); const f = npcToFoe(n); // 힘17 민첩11 체력17 지혜12, 운동 II
  assert.equal(resistBase(f, "정신").base, 12); assert.equal(resistBase(f, "신체").base, 17);
  assert.equal(resistBase(f, "붙잡기").base, 19); assert.equal(resistBase(f, "회피").base, f.eva);
});
test("M3 등급표 적은 회피 목표값을 기본으로 쓰되 GM이 res로 덮어쓴다, soloResist도 따른다", () => {
  fresh(); const f = makeFoe("상급", "트롤"); assert.equal(resistBase(f, "정신").base, f.eva);
  f.res = {정신:5}; assert.equal(resistBase(f, "정신").base, 5);
  faces(D20(8)); assert.equal(soloResist(f, "정신", 0).ok, false, "8 > 5");
});

/* ---------- M4: 체력 15 → 강철 몸이 불굴로 '대체' (skills.md 4장) ---------- */
test("M4 체력 15 이상이면 강철 몸이 불굴로 바뀌어 물리 피해 감소가 없다", () => {
  assert.equal(physRed(pc({stats:{체력:14}})), 2); assert.equal(physRed(pc({stats:{체력:15}})), 0);
  assert.equal(physRed(pc({stats:{체력:5}})), 1);
});

/* ---------- M5: 적 공격 굴림도 실물 입력 ---------- */
test("M5 적 공격 직접 입력 창에 '명중' 1D20 칸이 있고, 입력값이 쓰인다", () => {
  const F = foe({atk:12, attacks:2, speed:20}), P = pc(); setup([P], [F]); always(10); startCombat([P.id], [F]);
  const sp = DSPEC.foeGo(); assert.ok(sp.s.some(x => x.k === "명중1")); assert.ok(sp.s.some(x => x.k === "명중2"));
});

/* ---------- M6: 공격 주문 대성공 = 시전 대성공 (11장, 주문 전용 규칙이 우선) ---------- */
test("M6 공격 주문 대성공: 마나 0, 피해 주사위 +1, 회피와의 대항은 굴린다(대성공이 이김)", () => {
  fresh(); const W = pc({cls:"위저드", spells:["산성 화살"], mana:5, manaMax:5}), F = foe({eva:10, hp:60, hpMax:60}); S.pcs.push(W); S.foes.push(F);
  faces(D20(1), D20(5), D4(1), D4(1), D4(1), D4(1), D4(1)); castSpell(W.id, "산성 화살", [F.id]); // 4D4 + 1개
  assert.equal(W.mana, 5); assert.equal(F.hp, 60 - 5);
});

/* ---------- L1: 전문화는 같은 스킬을 두 번 고르지 않는다 (classes_levels 4-2 "겹치면 그 주사위만 다시") ---------- */
test("L1 바드 2레벨 전문화 2개는 서로 다른 스킬", () => {
  for (let seed = 1; seed <= 20; seed++) {
    fresh(seed); const B = pc({cls:"바드", hd:8}); S.pcs.push(B); B.xp = 300; setRng(seeded(seed)); lvUp(B);
    const g = n => B.skills.find(s => s.n === n).g;
    assert.equal(g("회피") + g("근접 전투"), 4, "seed " + seed);
  }
});

/* ---------- L2·L3 ---------- */
test("L2 전투 시작 기록에 속도 변화 안내가 있다", () => {
  const A = pc(), F = foe(); setup([A], [F]); always(10); startCombat([A.id], [F]);
  assert.ok(S.log.some(l => /다음 전투부터/.test(l.txt)));
});
test("L3 공격 대실패 사건 예시 3개 (rules_core 5장)", () => {
  fresh(); const L = fxSuggest("f"); assert.equal(L.length, 3); assert.equal(new Set(L).size, 3);
  assert.ok(L.every(t => CRITFX.전투.f.includes(t)));
});
