function manual(act,ds,vals){const b=[...document.querySelectorAll(`[data-act="manDice"][data-for="${act}"]`)].find(x=>!ds||Object.entries(ds).every(([k,v])=>x.dataset[k]==String(v)));if(!b)return false;b.click();const w=document.getElementById("dicewin");if(!w||w.hidden)return false;const ins=[...w.querySelectorAll("[data-di]")];vals.forEach((v,i)=>{if(ins[i])ins[i].value=v});w.querySelector("[data-dw=ok]").click();return w.hidden}
HTMLAnchorElement.prototype.click=function(){};window.confirm=()=>true;window.prompt=(m,d)=>d||"";const R=[],E=[];window.addEventListener("error",e=>E.push("ERR "+e.message));const oce=console.error;console.error=(...a)=>{E.push("CE "+a.join(" "));oce(...a)};
const ok=(c,m)=>R.push((c?"PASS ":"FAIL ")+m);
function click(act,ds){const b=[...document.querySelectorAll(`[data-act="${act}"]`)].find(x=>!ds||Object.entries(ds).every(([k,v])=>x.dataset[k]==String(v)));if(b&&!b.disabled){b.click();return true}return false}
setTimeout(()=>{try{setRng(seeded(20261129));localStorage.clear();S=null;render();
 ok(isGM(),"title screen is GM view by default");ok(!FX.on,"gacha popup off by default");
 click("pickN",{n:1});$("newName").value="주사위";click("newCamp");ok(isGM()&&!document.querySelector('[data-act=gmToggle]'),"GM view default, no player-view toggle");
 click("wzNext");click("wzRoll",{k:1});click("wzNext");
 ok(!!document.querySelector('[data-act=manDice][data-for=wzRoll]'),"wizard has separate 직접 입력 button");
 ok(!document.querySelector('.gfx'),"no gacha popup");
 ok(manual("wzRoll",{k:2},[1,2,3,4,5,6,7,8]),"wizard stats entered");ok(UI.wz.r2&&UI.wz.r2.raw.힘===1&&UI.wz.r2.raw.행운===8,"stats from input "+JSON.stringify(UI.wz.r2&&UI.wz.r2.raw));
 click("wzNext");for(const k of[3,4,5]){click("wzRoll",{k});click("wzNext")}UI.wz.name="세라";if(UI.wz.built)UI.wz.built.name="세라";click("wzFinish");click("opening");
 const P=S.pcs[0];
 // check
 click("check",{id:P.id});ok(!$("ckManual"),"no inline manual box in check");ok(manual("ckRoll",null,[1]),"check manual");ok(CK.result&&CK.result.crit&&/\(실물\)/.test(S.log[S.log.length-1].txt),"check uses entered 1 → crit, marked 실물");click("closeModal");
 // validation
 click("check",{id:P.id});document.querySelector('[data-act=manDice][data-for=ckRoll]').click();const w=$("dicewin");w.querySelector("[data-di]").value="25";w.querySelector("[data-dw=ok]").click();ok(!w.hidden&&!$("dwErr").hidden,"range validation 25 rejected: "+$("dwErr").textContent);w.querySelector("[data-dw=x]").click();click("closeModal");
 // combat
 click("combatModal");CM.groups=[{name:"고블린",tier:"하급",n:1,boss:false,hidden:false,trait:""}];click("cmGo");const F=S.foes[0];F.hp=F.hpMax=999;
 let g=0;while(curActor().kind!=="pc"&&g++<5){const D=foeTgt();ok(!!$("foeTgtSel"),"enemy turn shows prepared target select");const n0=S.log.length;/* 원인: 적 공격이 1(대성공)이면 회피를 굴리지 않아 입력한 20이 안 쓰였다. 공격 눈을 10으로 고정 */const oR=setRng(()=>0.475);ok(manual("foeGo",{m:"roll"},[10,20]),"enemy turn attack+evasion entered");setRng(oR);ok(S.log.slice(n0).some(l=>/회피 \[20\]\(실물\)/.test(l.txt)),"evasion uses entered 20");ok(S.log.slice(n0).some(l=>/공격 \[10\]\(실물\)/.test(l.txt)),"enemy attack uses entered 10 (M5)");click("closeModal");if(S.combat.counter)click("counterNo");if(curActor().kind==="foe")click("nextTurn")}
 if(curActor().kind==="pc"){click("atkModal");ok(!$("amMA"),"no inline boxes in attack modal");/* 규칙 제안(무거운 무기 등)으로 불리가 미리 체크될 수 있다 → GM이 끔 */$("amAdv").checked=false;$("amDis").checked=false;const n0=S.log.length;ok(manual("atkGo",null,[1]),"attack manual");ok(S.log.slice(n0).some(l=>/\[1\]\(실물\)/.test(l.txt)),"attack uses entered 1: "+S.log.slice(n0).map(l=>l.txt).join(" / ").slice(0,200));{const fb=document.querySelector("[data-act=fateAtk]");ok(!!fb,"fate reroll button on attack popup (H5)");if(fb){const a0=curActor(),f0=a0.fate;fb.click();ok(byId(a0.id).fate===f0-1&&!!document.querySelector(".rpop"),"fate reroll spends 1 and shows new result")}}click("closeModal")}
 // loot
 S.lootPrompt="하급";render();const n1=S.log.length;ok(manual("lootRoll",null,[1]),"loot manual");ok(S.log.slice(n1).some(l=>/1D100\[1\]/.test(l.txt)),"loot uses entered 1");
 }catch(e){E.push("EX "+e.stack)}
 const p=document.createElement("pre");p.id="report";p.textContent=R.join("\n")+"\n--errors--\n"+E.join("\n");document.body.appendChild(p)},300);
