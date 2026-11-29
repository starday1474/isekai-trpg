// app.js — 앱 진입점: UI를 엔진 훅에 연결하고, 리스너를 정해진 순서로 설치한 뒤 부팅합니다.
import {CUR, UI, loadSlot, lsGet, saveNow} from "./state/store.js";
import {render} from "./ui/render.js";

import {installHooks} from "./state/hooks.js";
import {$, toast, isGM} from "./ui/dom.js";
import {installAskKeys} from "./ui/actions.js";
import {installEvents} from "./ui/events.js";
import {installFx} from "./ui/fx.js";
import {installCombatActions} from "./ui/actions-combat.js";

installHooks({render, toast, isGM,
  saved(ok){const st=$("saveSt");if(st)st.textContent=ok?"자동 저장됨":"⚠ 저장 실패 — 내보내기로 백업하세요"}});
installAskKeys();
installEvents();
installFx();
installCombatActions();

/* ================= BOOT ================= */
(function boot(){const th=lsGet("isekai-trpg:theme",null);if(th)document.documentElement.dataset.theme=th;const cur=lsGet(CUR,null);if(cur&&loadSlot(cur))UI.tab="play";render();
  window.addEventListener("beforeunload",()=>saveNow())})();
