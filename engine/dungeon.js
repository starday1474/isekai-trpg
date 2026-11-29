// engine/dungeon.js — 엔진: 함정, 전리품, 던전·탑 진행 (DOM 없음).
import {GR, lvGrade, up1} from "../data/classes.js";
import {GRADES, WEAPONS} from "../data/rules.js";
import {CONS, DUN, FLOOR, ROOM, TOW} from "../data/world.js";
import {addItem, casterType, hasSS, livePcs} from "./character.js";
import {applyDamage, makeFoe} from "./combat.js";
import {d, diceTxt, dl, pick, range, rollExpr} from "./dice.js";
import {giveXP} from "./growth.js";
import {dayOf} from "./time.js";
import {sMod, sg} from "./util.js";
import {advance, bestPc, quick} from "./world.js";
import {hooks} from "../state/hooks.js";
import {log, logs} from "../state/log.js";
import {S, commit, snap} from "../state/store.js";

export function trap(grade){const G=GR[grade];const P=livePcs().filter(e=>e.hp>0);if(!P.length)return;const L=[];
  const finds=P.map(e=>quick(e,"지혜","지각",G.diff,{trapFind:1}));const found=finds.some(f=>f.ok);L.push(`🪤 함정! (${grade}, 난이도 ${G.diff}, 피해 ${G.trap}) 발견 판정: ${finds.map(f=>f.txt).join(" · ")}`);let victim;
  if(found){const b=bestPc("민첩","손재주");const dis=quick(b,"민첩","손재주",G.diff);L.push(`   찾았다! 해체: ${dis.txt}`);if(dis.ok){L.push("   → 해체 성공");logs(L,{k:"함정"});return}victim=b}else{victim=pick(P);L.push("   아무도 눈치채지 못했다")}
  const ev=quick(victim,"민첩","회피",G.diff);const r=rollExpr(G.trap);const dm=ev.ok?Math.floor(r.sum/2):r.sum;const res=applyDamage(victim,dm,false);
  L.push(`   발동 → ${victim.name} 회피 ${ev.txt} · 피해 ${diceTxt(r)}${ev.ok?" 절반":""} = ${res.v} → HP ${victim.hp}/${victim.hpMax}${res.note}`);logs(L,{k:"함정"})}
export function loot(grade,times=1){const G=GR[grade];const L=[];const P=livePcs();const lucky=P.length?P.reduce((a,b)=>b.stats.행운>a.stats.행운?b:a):null;let lm=lucky?sMod(lucky.stats.행운):0;if(lucky&&hasSS(lucky,"행운의 감각"))lm+=5;
  const caster=P.some(p=>casterType(p));
  for(let k=0;k<times;k++){const r=dl("전리품",100);const v=r+lm;let txt,item=null;
    if(v<=30){const g=rollExpr("3D6");const n=g.sum*G.gold;S.gold+=n;txt=`금화 ${n} (3D6[${g.rolls.join(",")}]×${G.gold}) → 공동 금화 ${S.gold}`}
    else if(v<=55){const n=d(4);const it=[];for(let i=0;i<n;i++){const c=CONS[d(6)-1];it.push(c);addItem(S.stash,c)}txt=`소모품 1D4[${n}]: ${it.join(", ")}`}
    else{const q=v<=75?0:v<=88?1:v<=96?2:3;
      if(q===2&&caster&&d(2)===2){item={n:`주문서 한 쪽 (${grade})`,q:1};txt="주문서 한 쪽 (GM이 쓸 수 있는 주문 하나를 정함)"}
      else{const t=d(6);const kind=t<=2?"무기":t<=4?"방어구":t===5?"장신구":"도구";let nm=kind;if(kind==="무기")nm=pick(Object.keys(WEAPONS).filter(w=>w!=="맨손"));if(kind==="방어구")nm=pick(["가죽","사슬 셔츠","판금","방패"]);
        item={n:`${GRADES[q]} ${nm}`,q:1,grade:q,base:nm,kind,magic:q===3,gmFx:q===3?"(GM이 고유 효과와 저주 여부를 정해 기록)":""};txt=`${GRADES[q]} ${nm} (종류 1D6[${t}] ${kind})${q===3?" · 마법 물품 — 감정 전까지 효과는 GM 전용":""}`}
      addItem(S.stash,item)}
    L.push(`💰 전리품 1D100[${r}]${lm?sg(lm)+`(${lucky.name} 행운)`:""}=${v}: ${txt}`)}logs(L,{k:"전리품"})}
function towerGrade(T,floor){const segs=Math.ceil(T[2]/10),seg=Math.ceil(Math.max(1,floor)/10);const lv=segs>1?Math.round(T[3]+(T[4]-T[3])*(seg-1)/(segs-1)):T[3];return{lv,g:lvGrade(lv)}}
export function enterDungeon(v){const i=+v.slice(1);snap();if(v[0]==="d"){const N=DUN[i];if(S.cleared.includes(v)){hooks.toast("이미 공략된 던전입니다.");return}const g=N[2];const s=rollExpr(GR[g].size);
    S.dg={kind:"d",i,grade:g,room:0,total:s.sum,rooms:[]};if(S.known[i]==null)S.known[i]=dayOf(S.t);
    log(`🏚️ 던전 입장: ${N[0]} (${N[1]} · ${g} · 권장 Lv ${N[3]})\n   크기 ${diceTxt(s)}개 방 · 주된 적: ${N[4]}`,{k:"던전",big:true});log(`[GM] 보스 ${N[5]} · 고유 보물 ${N[6]} · 고유 사건 ${N[7]}`,{k:"던전",gm:true})}
  else{const T=TOW[i];const start=S.towers[i]||0;S.dg={kind:"t",i,floor:start,grade:towerGrade(T,start+1).g,rooms:[],best:start};
    log(`🗼 탑 입장: ${T[0]} (${T[2]}층, Lv ${T[3]}~${T[4]}) · ${start?`귀환문 ${start}층에서 시작`:"1층부터"}\n   ${T[5]}`,{k:"던전",big:true})}
  S.place=v[0]==="d"?DUN[i][0]:TOW[i][0];commit()}
export function nextRoom(){const D=S.dg;if(!D)return;snap();const L=[];const N=livePcs().length||1;let pend=null;
  if(D.kind==="d"){D.room++;const Dn=DUN[D.i];
    if(D.room>=D.total){pend={type:"boss",n:d(4)};L.push(`👑 방 ${D.room}/${D.total} — 보스방! 부하 1D4[${pend.n}]`);log(`[GM] 보스: ${Dn[5]}`,{k:"던전",gm:true})}
    else{const r=d(12);const R=range(ROOM,r);pend={type:R[1]};let txt=`🚪 방 ${D.room}/${D.total} 1D12[${r}]: ${R[1]}`;
      if(R[1]==="전투"){pend.n=Math.max(1,d(4)+N-1);txt+=` — ${Dn[4]} ${pend.n}체`}
      else if(R[1]==="정예")txt+=` — ${up1(D.grade)} 적 하나`;
      else if(R[1]==="보물방"){const t=d(6);txt+=` (1D6[${t}]${t===1?" 함정 동반":""})`;pend.trap=t===1;pend.loot=1}
      else if(R[1]==="빈 방"){const t=d(6);txt+=` — ${R[2]}`;pend.ambush=t<=2;log(`[GM] 빈 방에서 쉬면 1D6[${t}] ${t<=2?"습격":"안전"}`,{k:"던전",gm:true})}
      else if(R[1]==="갈림길"){if(d(2)===1){const a=d(4);D.total+=a;txt+=` — 방 1D4[${a}]개가 더해짐 → 총 ${D.total}`}else{D.total=D.room+1;txt+=" — 보스방으로 가는 지름길"}}
      else if(R[1]==="던전 고유 사건")txt+=` — ${Dn[7]}`;else if(R[1]==="함정")pend.trap=true;else if(R[1]==="수수께끼·장치")pend.puzzle=true;else if(R[1]==="환경 위험")pend.hazard=true;else txt+=` — ${R[2]}`;
      L.push(txt)}
    D.rooms.push({n:D.room,type:pend.type})}
  else{D.floor++;const T=TOW[D.i];const tg=towerGrade(T,D.floor);D.grade=tg.g;const hrs=d(4);
    if(D.floor%10===0||D.floor>=T[2]){pend={type:"boss",n:d(4)};L.push(`👑 ${D.floor}층 보스층 (구간 권장 Lv ${tg.lv}, ${tg.g}) — 보스와 부하 1D4[${pend.n}]`)}
    else{const r=d(12);const R=range(FLOOR,r);pend={type:R[1]};let txt=`🗼 ${D.floor}층 1D12[${r}]: ${R[1]} (구간 Lv ${tg.lv}, ${tg.g})`;
      if(R[1]==="전투"){pend.n=Math.max(1,d(4)+N-1);txt+=` — 적 ${pend.n}체`}else if(R[1]==="정예")txt+=` — ${up1(tg.g)} 적 하나`;else if(R[1]==="함정 층")pend.trap=true;
      else if(R[1]==="보물 층"){const t=d(6);txt+=` · 1D6[${t}] ${t<=3?"수호자가 지킨다":"수호자 없음"}`;pend.loot=1;if(t<=3){pend.type="전투";pend.n=1}}
      else if(R[1]==="비밀 층"){const b=bestPc("지혜","지각");const c=b?quick(b,"지혜","지각",GR[tg.g].diff):{ok:false,txt:"-"};txt+=` · 지각 ${c.txt}${c.ok?" → 숨은 방!":""}`;if(c.ok)pend.loot=2}
      else if(R[1]==="수수께끼 층")pend.puzzle=true;else txt+=` — ${R[2]}`;L.push(txt)}
    D.best=Math.max(D.best||0,D.floor);D.rooms.push({n:D.floor,type:pend.type});logs(L,{k:"던전",big:true});advance(hrs*60,`${D.floor}층 탐색 1D4[${hrs}]시간`);D.pend=pend;commit();return}
  D.pend=pend;logs(L,{k:"던전",big:true});commit()}
export function dgFoes(){const D=S.dg;const p=D.pend||{};const g=D.grade;const nm=D.kind==="d"?DUN[D.i][4].split(",")[0].trim():(TOW[D.i][0]+"의 수호자");const F=[];
  if(p.type==="boss"){const bn=D.kind==="d"?DUN[D.i][5].replace(/\s*\(.*\)/,""):`${D.floor}층 보스`;F.push(makeFoe(g,bn,{boss:true}));for(let i=0;i<p.n;i++)F.push(makeFoe(g,`부하 ${i+1}`))}
  else if(p.type==="정예")F.push(makeFoe(up1(g),"정예 "+nm));else{const n=p.n||Math.max(1,d(4)+livePcs().length-1);const fg=g==="중급"&&d(2)===1?"하급":g;for(let i=0;i<n;i++)F.push(makeFoe(fg,`${nm} ${n>1?i+1:""}`.trim()))}return F}
export function clearDg(){const D=S.dg;snap();if(D.kind==="d"){const N=DUN[D.i];S.cleared.push("d"+D.i);log(`🏆 던전 공략: ${N[0]} · 고유 보물: ${N[6]}`,{k:"던전",big:true});S.stash.push({n:N[6],q:1,magic:true});giveXP(livePcs(),GR[D.grade].q,"던전 공략");S.dg=null}
  else{const T=TOW[D.i];const tg=towerGrade(T,D.floor);if(D.floor>=T[2]){log(`🏆 탑 정복: ${T[0]} · 정상 보상: ${T[6]}`,{k:"던전",big:true});S.stash.push({n:T[6],q:1});giveXP(livePcs(),1500,"탑 정복");S.dg=null}
    else if(D.floor%10===0){S.towers[D.i]=D.floor;log(`🚪 ${D.floor}층 보스 격파 — 귀환문이 열렸다`,{k:"던전",big:true});giveXP(livePcs(),tg.lv*50,"보스층");D.pend=null}}commit()}
