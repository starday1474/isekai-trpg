// 속성(fuzz) 테스트: 여러 시드로 파티를 만들고 전투를 끝까지 돌린다.
// 확인: 예외 없음, HP는 언제나 유한한 정수, 차례가 멈추지 않음, 전투가 반드시 끝남.
import test from "node:test";
import assert from "node:assert/strict";
import {S, UI} from "../../state/store.js";
import {setRng, seeded} from "../../engine/dice.js";
import {wzNew, wzRoll, wzFinish} from "../../engine/create.js";
import {makeFoe, startCombat, doAttack, curActor, nextTurn, endCombat} from "../../engine/combat.js";
import {foeAfter, foeTgt, foeTargets} from "../../engine/ai.js";
import {byId, helpless} from "../../engine/character.js";
import {fresh} from "./helpers.mjs";

const TIERS = ["하급", "중급", "상급", "정예"];
function party(n) { for (let i = 0; i < n; i++) { wzNew(); for (const k of [1, 2, 3, 4, 5]) wzRoll(k); UI.wz.name = "PC" + i; wzFinish(); } }
function hpOk(e) { assert.ok(Number.isInteger(e.hp) && e.hp >= 0 && e.hp <= e.hpMax + 0, `${e.name} HP ${e.hp}/${e.hpMax}`); }

/** UI 버튼 대신 GM이 하는 일을 그대로 흉내낸다: PC는 살아 있는 적을 치고, 적 차례는 foeGo, 반격은 받아친다. */
function runCombat(seed) {
  const pcs = S.pcs.filter(p => !p.dead).map(p => p.id);
  const foes = Array.from({length:1 + (seed % 3)}, (_, i) => makeFoe(TIERS[(seed + i) % TIERS.length], "적" + i, {boss:seed % 7 === 0 && i === 0}));
  startCombat(pcs, foes); let steps = 0, sameTurn = 0, last = "";
  while (S.combat) {
    assert.ok(++steps < 3000, "전투가 끝나지 않음");
    for (const e of [...S.pcs, ...S.foes]) hpOk(e);
    const C = S.combat, a = curActor(); const key = C.round + ":" + C.cur + ":" + C.acts + ":" + !!C.counter;
    sameTurn = key === last ? sameTurn + 1 : 0; last = key; assert.ok(sameTurn < 5, "차례가 멈춤 " + key);
    if (!S.foes.some(f => f.hp > 0) || !foeTargets().length || C.round > 200) { endCombat(); break; }
    if (C.counter) { const by = byId(C.counter.by); const wi = by.kind === "pc" ? Math.max(0, by.weapons.findIndex(w => w.type !== "ranged" && w.type !== "spell")) : 0; doAttack(by.id, wi, C.counter.vs, {noEvade:true, counter:true, aAdv:C.counter.adv ? 1 : 0}); foeAfter(); continue; }
    if (a.kind === "foe") { const D = foeTgt(); if (D) doAttack(a.id, 0, D.id); foeAfter(); continue; }
    const f = S.foes.find(x => x.hp > 0);
    if (!helpless(a) && C.acts > 0 && f) { const r = doAttack(a.id, 0, f.id); if (!r) C.acts = 0; } else nextTurn();
  }
}

test("300개 시드: 파티 생성 → 전투 3번 끝까지, 예외·NaN·멈춤 없음", () => {
  for (let seed = 1; seed <= 300; seed++) {
    fresh(seed); setRng(seeded(seed)); S.playerCount = 1 + seed % 4;
    try {
      party(S.playerCount); assert.equal(S.pcs.length, S.playerCount);
      for (const p of S.pcs) { hpOk(p); assert.ok(p.hp > 0); }
      for (let k = 0; k < 3 && S.pcs.some(p => !p.dead); k++) { runCombat(seed + k); for (const p of S.pcs) if (!p.dead && p.hp <= 0) p.hp = 1; }
      assert.equal(S.combat, null);
    } catch (e) { e.message = `시드 ${seed}: ` + e.message; throw e; }
  }
  setRng(null);
});
