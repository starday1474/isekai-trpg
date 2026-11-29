// config/rules.js — 설정: 규칙 수치를 한곳에 모은다.
// 목적: "규칙 하나를 바꾸면 값 하나만 고친다". 엔진(engine/)은 숫자를 직접 쓰지 않고 여기서 읽는다.
// 의존: 없음 (최하위 계층). 공개: CHECK, SPEED, COMBAT, MAGIC, SKILL, LOOT_ROUNDS
// 출처 표기: 각 값 옆 괄호는 규칙 문서의 장.

/** 판정 (rules_core.md 3·5장) */
export const CHECK = {
  min: 1,            // 목표값 최소 (1은 언제나 성공)
  max: 19,           // 목표값 최대 (20은 언제나 실패)
  adjClamp: 10,      // 난이도 + 상황 보정 합의 한계 ±10
  overflowMax: 5,    // 압도 최대
  crit: 1,           // 대성공 눈
  fumble: 20,        // 대실패 눈
  die: 20
};

/** 속도·추가 행동 (rules_core.md 9장, skills.md 4장 질풍·선수) */
export const SPEED = {
  ratios: [2, 3, 4],          // 상대편 최고 속도 대비 배수 → 추가 행동 +1/+2/+3
  galeRatios: [1.5, 2.5, 3.5],// 질풍(속도 15)일 때
  galeStat: 15,               // 질풍이 열리는 속도
  firstStat: [5, 10],         // 선수(동점이면 먼저): 속도 5 이상 10 미만
  maxExtra: 3
};

/** 전투 (rules_core.md 10·12장) */
export const COMBAT = {
  critDiceMult: 2,                 // 치명타: 피해 주사위 개수 2배 (추가 주사위 포함)
  minDamage: 1,
  counterTiers: ["상급", "정예", "전설"], // 반격할 수 있는 적 등급
  zanzoStat: 15,                   // 잔상(민첩 15)
  dyingRounds: 2,                  // 빈사 후 사망까지 라운드
  powerPenalty: -2,                // 강타·내려찍기 목표 −2
  flurryPenalty: -3                // 연격 두 공격 모두 −3
};

/** 마법 (rules_core.md 11장) */
export const MAGIC = {
  failCost: cost => Math.ceil(cost / 2),   // 실패: 마나 절반(올림)
  critCost: () => 0,                       // 대성공: 마나 없음
  fumbleCost: cost => cost,                // 대실패: 마나 전부 (클레릭은 신의 응답으로 failCost)
  critExtraDice: 1                         // 시전 대성공: 피해 주사위 +1. 공격 주문 대성공도 이것으로 (10장 치명타 아님, review.md M6)
};

/** 스킬 성장 (skills.md 1장): 다음 등급까지 필요한 성공 횟수, 최대 등급 */
export const SKILL = {need: [10, 10, 20, 30], maxGrade: 4, levelUpAt: [5, 9, 13, 17], levelUpCount: 2};

/** 적 AI: 낮은 HP를 노리는 "영리한" 등급 (engine/ai.js 전략이 읽음) */
export const AI = {smartTiers: ["상급", "정예", "전설"], smartBoss: true};
