// engine/registry.js — 엔진: 확장 지점(레지스트리).
// 목적: 새 상태이상·주문 종류·사건 종류·클래스 규칙을 "등록"만으로 추가한다 (개방-폐쇄 원칙).
// 의존: 없음. 공개: Registry 클래스, CONDITIONS, SPELL_TYPES (각 모듈이 기본 항목을 등록한다)

/** 이름 → 처리기 객체 표. 같은 이름을 다시 등록하면 덮어쓴다(설정·모드로 규칙 교체 가능). */
export class Registry {
  /** @param {string} kind 표 이름 (오류 메시지용) */
  constructor(kind) { this.kind = kind; this.map = new Map(); }
  /** 처리기 등록. 출력: this (연쇄 호출용) */
  register(name, handler) { this.map.set(name, handler); return this; }
  /** 이름으로 찾기. 없으면 null */
  get(name) { return this.map.get(name) || null; }
  has(name) { return this.map.has(name); }
  /** 등록된 이름 목록 */
  names() { return [...this.map.keys()]; }
}

/** 상태이상 처리기: {onRoundEnd?(e, cond, ctx) → 로그 조각 배열} (rules_core.md 15장). engine/conditions.js가 채운다. */
export const CONDITIONS = new Registry("상태이상");
/** 주문 종류 처리기: {resolve(ctx)} — engine/magic.js가 공격·범위·자동·상태·치유·지원을 등록한다. */
export const SPELL_TYPES = new Registry("주문 종류");
