// ui/actions-combat.js — UI: 전투·플레이어 수 관련 ACT 동작, 적 턴 진행.
import {foeAfter, foeTgt, pcount} from "../engine/ai.js";
import {byId} from "../engine/character.js";
import {atkAdvSuggest, curActor, doAttack} from "../engine/combat.js";
import {wzNew} from "../engine/create.js";
import {log} from "../state/log.js";
import {S, UI, commit, saveNow, snap} from "../state/store.js";
import {ACT} from "./actions.js";
import {atkPopup} from "./combat-view.js";
import {DSPEC, manualDice} from "./dice-input.js";
import {$, isGM, toast} from "./dom.js";
import {render} from "./render.js";

function foeGo(mode){const C=S.combat;const A=curActor();if(!C||!A||A.kind!=="foe")return;const D=foeTgt();
  if(!D){toast("공격할 수 있는 대상이 없습니다.");return}
  const man="";
  const adv=atkAdvSuggest(A,0);if(adv.length)log(`   ⚖️ ${A.name} 공격 ${adv.map(x=>x.l).join(", ")} (규칙상 ${adv.reduce((a,x)=>a+x.v,0)>0?"유리":"불리"})`,{k:"전투"});
  const r=doAttack(A.id,0,D.id,{manD:man,noEvade:mode==="noev",aAdv:Math.sign(adv.reduce((a,x)=>a+x.v,0))});
  foeAfter();commit();if(r)atkPopup(r)}

/* side effects (listeners / ACT extensions) run from app.js in a fixed order */
export function installCombatActions(){
Object.assign(ACT,{
  pickN:d=>{UI.newN=+d.n;const v=$("newName")&&$("newName").value;render();if(v&&$("newName"))$("newName").value=v},
  addPlayer:()=>{snap();S.playerCount=pcount()+1;log(`➕ 플레이어 추가 → ${S.playerCount}명`,{k:"캠페인"});saveNow();wzNew()},
  toggleMore:()=>{UI.more=!UI.more;render()},
  tapCard:d=>{const C=S.combat;const a=curActor();if(!C||!a)return;const e=byId(d.id);if(!e)return;
    if(a.kind==="pc"&&e.kind==="foe"){UI.tgt=e.id;render();return}
    if(a.kind==="foe"&&e.kind==="pc"&&isGM()){C.ai={tgt:e.id};log(`🎯 GM: ${a.name}의 대상 → ${e.name}`,{k:"전투",gm:true});commit()}},
  foeGo:d=>foeGo(d.m)
});
ACT.manDice=d=>{const f=DSPEC[d.for],a=ACT[d.for];if(!f||!a)return;const sp=f(d);if(!sp)return;if(!sp.s.length){a(d);return}manualDice(sp.t,sp.s,()=>a(d))};
}
