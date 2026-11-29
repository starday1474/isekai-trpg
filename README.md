# 이세계 TRPG 진행 도구

사람 GM(게임 마스터)을 위한 TRPG 진행 자동화 도구입니다.

- **오프라인 단일 HTML**: `index.html` 하나로 동작하며 서버나 설치가 필요 없습니다.
- **저장**: 진행 상황은 브라우저에 자동 저장되며, 내보내기/불러오기로 파일 백업 및 다른 기기 이동이 가능합니다.

바로 사용하기: https://starday1474.github.io/isekai-trpg/

## 코드 구조

소스는 역할별 ES 모듈로 나뉘어 있습니다. 각 모듈은 `export` 한 이름만 바깥에 보이고, 나머지는 모듈 안에 감춰집니다.

```
app.js              진입점: UI를 엔진 훅에 연결 → 리스너 설치 → 부팅
data/               규칙표·NPC·주문 같은 순수 데이터 (로직 없음)
engine/             규칙 로직: 주사위·판정(dice, check), 전투(combat, ai), 성장(growth, magic),
                    캐릭터(character, create), 세계·시간(world, time), 사건(incidents), 던전(dungeon)
                    → DOM을 전혀 건드리지 않습니다. 화면 갱신·알림은 state/hooks.js 로만 요청합니다.
state/              store.js(현재 캠페인 S, 되돌리기 U, 화면 상태 UI, 저장 슬롯·이전 버전 변환),
                    log.js(진행 기록), hooks.js(엔진 → UI 통로)
ui/                 화면 그리기와 버튼 동작(ACT), 모달, 판정 카드, 전투 화면, 굴림 연출
styles/app.css      스타일
dev.html            개발용 페이지 (모듈을 그대로 불러옴)
index.html          배포용 단일 파일 (자동 생성 — 직접 고치지 마세요)
tools/build.js      번들러 (의존성 없음)
tests/              헤드리스 Chrome 테스트 (tests/unit/: node 단위·fuzz 테스트)
config/             규칙 수치(rules.js)·기본 설정(settings.js)
```

규칙:
- `engine/`, `state/` 는 `ui/` 를 import 하지 않습니다. 화면이 필요하면 `hooks.render()`, `hooks.toast()` 등을 부릅니다.
- 다른 모듈의 상태 변수는 직접 대입하지 않습니다. 현재 캠페인 교체는 `setS()`/`setU()` 로만 합니다.
- 리스너 등록처럼 부수 효과가 있는 코드는 `install…()` 함수에 넣고 `app.js` 에서 순서대로 부릅니다.

## 빌드

`index.html` 은 모든 모듈과 CSS를 한 파일에 넣은 결과물이라 GitHub Pages에서도, 파일을 더블클릭해 오프라인으로 열어도 동작합니다
(Chrome은 `file://` 에서 ES 모듈을 불러오지 못하므로 이 번들이 필요합니다). 소스를 고친 뒤에는:

```
node tools/build.js      # index.html 다시 만들기 (Node.js만 필요)
node --test 'tests/unit/*.test.mjs'   # 엔진 단위·fuzz 테스트 (브라우저 불필요, 1초 이내)
bash tests/run.sh        # 테스트 (google-chrome 필요)
```

번들은 모든 코드를 하나의 함수 범위 `(function(){ ... })()` 안에 넣으므로 전역(window)에 아무것도 새지 않습니다.
그래서 모듈 사이 최상위 이름은 겹치면 안 되며, 빌드가 이를 검사합니다.

개발 중에는 `python3 -m http.server` 로 폴더를 띄운 뒤 `http://localhost:8000/dev.html` 을 열면 빌드 없이 모듈을 바로 확인할 수 있습니다.
