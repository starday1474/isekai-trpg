# 구조 (ARCHITECTURE)

이 앱은 **사람 GM이 게임을 운영하도록 돕는 도구**다. 규칙 계산·주사위·기록은 앱이, 판단과 이야기는 GM이 맡는다.

## 1. 계층

```
config/  규칙 수치·기본 설정 (의존 없음)
  ↓
data/    규칙 표·클래스·종족·세계·인물 명부 (config만 참조)
  ↓
engine/  순수 규칙 로직 (DOM 없음). 상태(S)를 읽고 고치며, 화면은 hooks로만 부른다
  ↓
state/   현재 캠페인 S, 되돌리기, 저장, 기록(log), 이벤트 버스, hooks
  ↓
ui/      DOM 렌더링, 버튼(ACT) 처리, 입력 창
app.js   UI를 hooks에 연결하고 부팅
```

규칙:
- `engine/`과 `state/`는 `document`·`window`를 만지지 않는다. 화면 갱신은 `hooks.render()`·`hooks.toast()`.
- 숫자 규칙(목표값 한계, 속도 배수, 스킬 성장 횟수, 마나 비용…)은 `config/rules.js`에만 쓴다.
- 빌드(`node tools/build.js`)는 `app.js`부터 import를 따라 모든 모듈을 한 함수 범위에 넣는다. 그래서 **모듈 최상위 이름은 전체에서 유일**해야 하고, import는 `import {a, b} from "./x.js";` 형태만 쓴다.

## 2. 데이터 흐름 (버튼 한 번)

```
버튼 클릭 → ui/events.js → ACT[이름](dataset)        (ui/actions*.js)
         → engine 함수 (예: doAttack)                  규칙 계산, S 변경, log() 기록
         → state/log.js log() → bus.emit("log", 항목)  구독자에게 알림
         → commit() = saveNow() + hooks.render()        저장 + 다시 그리기
```

## 3. 객체 모델·확장 지점

```
Combatant (engine/model.js)          ← 저장 기록 rec 위에 씌우는 객체 (기록은 평범한 JSON 그대로 → 저장 호환)
 ├─ PcCombatant   선수·질풍·잔상, 언제나 반격 가능
 └─ FoeCombatant  등급표 수치, 상급 이상만 반격
   공통 메서드: speed() hasGale() firstOnTie() canCounter() hasZanzo() attack(wi) attacks() evasion() damageReduction()

Registry (engine/registry.js)        이름 → 처리기
 ├─ CONDITIONS   상태이상 {onRoundEnd(e, c)}      engine/conditions.js 에서 등록
 └─ SPELL_TYPES  주문 종류 {always?, resolve(ctx)} engine/magic.js 끝에서 등록

TARGETING (engine/ai.js)             적 대상 고르기 전략 {pick(P)}: lowestHp, random
EventBus (state/events.js)           on(type, fn) / emit(type, payload)
```

## 4. 설정 바꾸는 법

| 하고 싶은 것 | 고칠 곳 |
|---|---|
| 목표값 상한을 18로 | `config/rules.js` `CHECK.max` |
| 보정 한계 ±10 → ±8 | `CHECK.adjClamp` |
| 추가 행동 배수 | `SPEED.ratios`, 질풍은 `SPEED.galeRatios` |
| 스킬 등급 성장 횟수 | `SKILL.need` (시트 표시도 같이 바뀜) |
| 시전 실패 마나 | `MAGIC.failCost` (함수) |
| HP 낮은 PC를 노리는 적 등급 | `AI.smartTiers` |
| 되돌리기 단계·기록 줄 수·결과 연출 기본값 | `config/settings.js` |

바꾼 뒤 `node --test 'tests/unit/*.test.mjs'` → 규칙 문서와 다르게 바꿨다면 해당 테스트의 기대값도 문서에 맞춰 고친다.

## 5. 기능 추가하는 법

**새 상태이상** (예: 화상 — 라운드마다 1D4):
```js
// engine/conditions.js
CONDITIONS.register("화상", {onRoundEnd(e, c) { const r = d(4); e.hp = Math.max(0, e.hp - r); return [`화상 −${r}`]; }});
```
그리고 `data/rules.js`의 상태 목록(CONDS)에 설명을 추가하면 시트·선택 창에 나온다.

**새 주문 종류** (예: "흡수" — 피해만큼 시전자 회복):
```js
// engine/magic.js 끝
SPELL_TYPES.register("흡수", {resolve({A, targets, dmgRoll, L}) {
  for (const D of targets) { const dm = dmgRoll(); const res = applyDamage(D, dm.s, false); A.hp = Math.min(A.hpMax, A.hp + res.v); L.push(`   → ${D.name} 흡수 ${res.v}`); }
}});
```
주문 데이터(`data/rules.js` SPELLS)에 `"이름|흡수|2D6||설명"` 한 줄.

**새 적 AI**: `engine/ai.js`의 `TARGETING`에 `{pick(P)}`를 추가하고 `pickStrategy`에서 조건을 건다.

**로그에 반응하는 기능** (예: 효과음): `bus.on("log", e => { if (e.k === "공격") ... })` — ui 쪽에서 구독.

**새 버튼**: `ui/actions.js`의 `ACT`에 `이름: d => {...}`를 넣고, 렌더링에서 `data-act="이름"` 버튼을 그린다. 직접 입력 주사위가 필요하면 `ui/dice-input.js`의 `DSPEC`에 주사위 목록을 등록한다.

## 6. 테스트

| 명령 | 내용 |
|---|---|
| `node --test 'tests/unit/*.test.mjs'` | 엔진 단위 테스트 + 300 시드 전투 fuzz (브라우저 불필요, 1초 안팎) |
| `bash tests/run.sh` | 빌드된 번들을 헤드리스 Chrome에서 버튼으로 조작하는 흐름 테스트 |

- 주사위는 `setRng(seeded(n))`로 시드 고정, `faces(...)`(tests/unit/helpers.mjs)로 눈을 하나씩 정할 수 있다.
- 기대값은 코드가 아니라 `knowledge/*.md` 규칙 문서에서 계산해 적는다. 테스트 이름에 장 번호를 붙인다.
- CI(.github/workflows/ci.yml): 단위 테스트 → 빌드 → index.html 최신 여부 → 브라우저 테스트.

## 7. 아직 남은 구조 작업

- 캐릭터·소지품·시계·던전 등은 아직 평범한 기록 + 함수다. `Combatant`처럼 기록 위에 클래스를 씌우는 방식으로 `Inventory`(addItem/ammo), `GameClock`(time.js), `Dungeon`을 옮기면 된다. 저장 형식은 그대로 두고 `migrate()`(state/store.js)에서만 바꾼다.
- 엔진 함수가 S를 직접 고친다. 다음 단계는 "결과 객체 반환 → state가 적용·기록"으로 나누는 것 (doAttack이 첫 후보: 계산부 attackOnce는 이미 결과 객체를 돌려준다).
- 긴 한 줄 함수(wzRoll, castSpell 앞부분, dungeon.js)를 단계별 작은 함수로 나누기.
