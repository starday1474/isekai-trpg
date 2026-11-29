// engine/conditions.js — 엔진: 상태이상의 라운드 끝 효과 (rules_core.md 15장, 12장 빈사).
// 목적: 상태이상마다 처리기 객체를 CONDITIONS 레지스트리에 등록한다. 새 상태이상 = 여기 register 한 줄.
// 의존: registry(CONDITIONS), character(rmCond), combat(soloResist), dice(d). 공개: 없음(등록만)
// 처리기 계약: onRoundEnd(e, c) → 로그 조각 문자열 배열. e=대상, c=그 상태 기록 {n, r?(남은 라운드)}
import {rmCond} from "./character.js";
import {soloResist} from "./combat.js";
import {d} from "./dice.js";
import {CONDITIONS} from "./registry.js";

/** 등록 완료 표시 (combat.js가 이 모듈을 먼저 불러오게 하는 용도) */
export const CONDITIONS_READY = true;
CONDITIONS
  /** 출혈: 매 라운드 HP −1, 처치 전까지 */
  .register("출혈", {onRoundEnd(e) { if (e.hp <= 0) return []; e.hp = Math.max(0, e.hp - 1); return ["출혈 −1"]; }})
  /** 중독: 매 라운드 −1D6, 몸 저항(보통 −2) 성공 또는 3라운드 뒤 풀림 */
  .register("중독", {onRoundEnd(e, c) { const r = d(6); e.hp = Math.max(0, e.hp - r); c.r--; const s = soloResist(e, "신체", -2);
    const p = [`중독 −${r} · 몸 저항 ${s.txt}`]; if (s.ok || c.r <= 0) { rmCond(e, "중독"); p.push("중독 풀림"); } return p; }})
  /** 공포: 매 라운드 정신 저항 성공 또는 지속 끝에 풀림 */
  .register("공포", {onRoundEnd(e, c) { c.r--; const s = soloResist(e, "정신", 0); const p = [`공포 저항 ${s.txt}`];
    if (s.ok || c.r <= 0) { rmCond(e, "공포"); p.push("공포 풀림"); } return p; }})
  /** 기절: 1라운드 */
  .register("기절", {onRoundEnd(e, c) { c.r--; if (c.r <= 0) { rmCond(e, "기절"); return ["기절에서 깸"]; } return []; }})
  /** 빈사: 남은 라운드가 0이 되면 PC는 사망(새 1레벨 캐릭터), 적은 숨이 끊어짐 */
  .register("빈사", {onRoundEnd(e, c) { c.r--; if (c.r > 0) return [`빈사 남은 ${c.r}라운드`]; rmCond(e, "빈사");
    if (e.kind === "pc") { e.dead = true; return ["💀 사망 — 새 1레벨 캐릭터를 만드세요 (운명 포인트 3)"]; } return ["숨이 끊어짐"]; }});
