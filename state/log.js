// state/log.js — 상태: 진행 기록 추가.
import {newId} from "../engine/dice.js";
import {dayOf, hm} from "../engine/time.js";
import {S} from "./store.js";
import {SETTINGS} from "../config/settings.js";
import {bus} from "./events.js";

/* ================= LOG ================= */
export function log(txt,o={}){const e={id:newId(),gt:S.t,day:dayOf(S.t),hm:hm(S.t),rt:Date.now(),k:o.k||"기록",who:o.who||"",txt,dice:o.dice||null,vis:o.gm?"gm":"all",big:!!o.big};
  S.log.push(e);if(S.log.length>SETTINGS.logLimit)S.log.splice(0,S.log.length-SETTINGS.logLimit);bus.emit("log",e);return e}
export function logs(lines,o){for(const l of lines.filter(Boolean)){if(typeof l==="string")log(l,{...o,gm:o&&o.gm||/^\[GM/.test(l)});else log(l.t,{...o,...l})}}
