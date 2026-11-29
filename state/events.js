// state/events.js — 상태: 이벤트 버스 (발행-구독).
// 목적: 엔진·상태가 "무슨 일이 있었다"를 알리면, UI·확장 기능이 구독해서 반응한다. 엔진은 구독자를 모른다.
// 의존: 없음. 공개: EventBus 클래스, bus(앱 전체 하나)
// 현재 발행되는 이벤트: "log" (state/log.js, 인자: 기록 항목)
export class EventBus {
  constructor() { this.subs = new Map(); }
  /** 구독. 출력: 구독 해제 함수 */
  on(type, fn) { if (!this.subs.has(type)) this.subs.set(type, new Set()); this.subs.get(type).add(fn); return () => this.subs.get(type).delete(fn); }
  /** 발행. 구독자 오류는 다른 구독자·엔진에 번지지 않게 삼킨다. */
  emit(type, payload) { for (const fn of this.subs.get(type) || []) { try { fn(payload); } catch (e) { console.warn("event " + type, e); } } }
}
export const bus = new EventBus();
