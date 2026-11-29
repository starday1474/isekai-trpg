// config/settings.js — 설정: 화면·진행 옵션의 기본값 (규칙과 무관한 것).
// 목적: 기본값을 한곳에서 바꾼다. 의존: 없음. 공개: SETTINGS
export const SETTINGS = {
  undoDepth: 30,       // 되돌리기 최대 단계 (state/store.js snap)
  logLimit: 3000,      // 진행 기록 최대 줄 (state/log.js)
  defaultPlayerView: false, // 새 캠페인에서 플레이어 화면으로 시작할지
  gmHint: true,        // GM 도움말 표시
  autoFoeCounter: false, // 적 반격을 GM 확인 없이 바로 굴릴지 (기본: '반격 굴리기 / 반격 안 함'을 묻는다, rules_core 10장)
  gachaFx: false       // 결과 연출(가챠 팝업) 기본 꺼짐 — 도구는 GM용이므로
};
