// 이동 경로 (engine/world.js). 회귀: 목적지가 비어 있으면 path()가 끝나지 않던 버그.
import test from "node:test";
import assert from "node:assert/strict";
import {path, travel} from "../../engine/world.js";
import {S} from "../../state/store.js";
import {fresh} from "./helpers.mjs";

test("모르는·빈 목적지는 null (멈추지 않음)", () => { fresh(); assert.equal(path("중앙 평원", ""), null); assert.equal(path("중앙 평원", "없는 곳"), null); });
test("같은 곳은 0일, 이웃은 경로가 이어진다", () => { fresh(); assert.equal(path("중앙 평원", "중앙 평원").days, 0); const p = path("중앙 평원", "북부 설산"); assert.ok(p.days > 0); assert.equal(p.route[0], "중앙 평원"); assert.equal(p.route.at(-1), "북부 설산"); });
test("현재 지역으로의 여행은 시간을 쓰지 않는다", () => { fresh(); S.region = "북부 설산"; const t = S.t; travel("북부 설산"); travel(""); assert.equal(S.t, t); });
