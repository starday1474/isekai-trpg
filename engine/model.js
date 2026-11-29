// engine/model.js — 엔진: 전투 참가자 객체 모델 (PC·적 다형성).
// 목적: 저장 파일의 평범한 기록(JSON)을 그대로 두고, 그 위에 "행동하는 객체"를 씌운다.
//   기록은 state(S.pcs / S.foes)에 그대로 있으므로 저장 호환이 유지되고, 규칙 분기(e.kind==="pc" ...)는 하위 클래스로 모인다.
// 의존: config/rules(COMBAT, SPEED), character(파생 값 함수). 공개: Combatant, PcCombatant, FoeCombatant
// 사용: const c = Combatant.of(rec); c.speed(); c.canCounter(); c.attack(0) …
import {COMBAT, SPEED} from "../config/rules.js";
import {atkInfo, attacksOf, drOf, evaParts, hasSS, helpless, speedOf} from "./character.js";

/** 전투 참가자 공통 기반. rec = 저장 기록(같은 객체를 직접 고친다). */
export class Combatant {
  constructor(rec) { this.rec = rec; }
  /** 기록 → 알맞은 하위 클래스 (PC면 PcCombatant, 아니면 FoeCombatant) */
  static of(rec) { return rec.kind === "pc" ? new PcCombatant(rec) : new FoeCombatant(rec); }
  get id() { return this.rec.id; }
  get name() { return this.rec.name; }
  /** 편: "pc" | "foe" */
  get side() { return "foe"; }
  /** 행동 가능? (기절·빈사·HP 0이 아니면) */
  canAct() { return !helpless(this.rec) && !this.rec.dead; }
  /** 순서·추가 행동에 쓰는 속도 (rules_core.md 9장) */
  speed() { return speedOf(this.rec); }
  /** 질풍(추가 행동 기준 완화)이 있는지 */
  hasGale() { return false; }
  /** 동점에서 먼저(선수) */
  firstOnTie() { return false; }
  /** 회피에 성공하면 반격할 수 있는지 (rules_core.md 10장) */
  canCounter() { return false; }
  /** 잔상: 원거리 반격 + 반격 유리 */
  hasZanzo() { return false; }
  /** 공격 정보 (목표값 부품, 피해 주사위 등) */
  attack(wi = 0) { return atkInfo(this.rec, wi); }
  /** 공격 행동 1회의 공격 수 */
  attacks() { return attacksOf(this.rec); }
  evasion() { return evaParts(this.rec); }
  damageReduction() { return drOf(this.rec); }
}

/** 플레이어 캐릭터: 능력치 스킬(선수·질풍·잔상)과 반격 규칙이 적용된다. */
export class PcCombatant extends Combatant {
  get side() { return "pc"; }
  hasGale() { return this.rec.stats.속도 >= SPEED.galeStat; }
  firstOnTie() { const v = this.rec.stats.속도; return v >= SPEED.firstStat[0] && v < SPEED.firstStat[1]; }
  canCounter() { return !this.rec.dead; }
  hasZanzo() { return hasSS(this.rec, "잔상"); }
}

/** 적·인물: 등급표 수치. 반격은 상급 이상(기록의 canCounter)만. */
export class FoeCombatant extends Combatant {
  canCounter() { return !!this.rec.canCounter; }
  /** 등급 기준으로 반격 가능 여부를 정할 때 (makeFoe 등) */
  static tierCanCounter(tier) { return COMBAT.counterTiers.includes(tier); }
}
