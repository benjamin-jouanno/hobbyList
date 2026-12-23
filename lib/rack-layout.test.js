import test from "node:test";
import assert from "node:assert/strict";
import { validLayout, capacity, reconcileLayout, models, positionLayout, nextPosition } from "../public/rack-layout.js";
import { tiers } from "../public/rack-geometry.js";

test("previous rack order becomes a worktop layout without changing saved transforms", () => {
  const rack = {name:"A",type:"pots",slots:Array(26).fill(null)};
  const layout = positionLayout({columns:2, racks:[rack,rack,rack]});
  assert.deepEqual(layout.racks.map(r => [r.x,r.z]), [[0,0],[44,0],[0,32]]);
  assert.deepEqual(nextPosition(layout.racks), {x:88,z:0,angle:0});
  Object.assign(layout.racks[1], {x:-14,z:49,angle:75});
  assert.ok(validLayout(layout));
  assert.deepEqual(positionLayout(layout),layout);
  for (const bad of [{x:Infinity},{z:null},{angle:"90"}]) {
    assert.ok(!validLayout({columns:1,racks:[{...layout.racks[0],...bad}]}));
  }
});

test("3D tiers map every numbered slot to a distinct socket with room for its bottle", () => {
  for (const type of Object.keys(models)) {
    const holes = tiers(type).flatMap(row => row.holes);
    assert.deepEqual(holes.map(h => h.s), Array.from({length:capacity(type)}, (_,i) => i));
    holes.forEach((a,i) => {
      for (const b of holes.slice(i+1)) {
        assert.ok(Math.hypot(a.x-b.x,a.z-b.z) >= models[type].diameter / 10);
      }
    });
  }
});

test("OM06s numbers all four corner tiers from back to front", () => {
  assert.deepEqual(models.corner.rows, [15, 13, 11, 9]);
  assert.equal(capacity("corner"), 48);
  const rack = {name:"Angle", type:"corner", slots:Array(48).fill(null)};
  rack.slots[47] = "last";
  assert.ok(validLayout({columns:1, racks:[rack]}));
  rack.slots.pop();
  assert.ok(!validLayout({columns:1, racks:[rack]}));
});

test("rack dimensions, column limits and unique placements", () => {
  assert.equal(capacity("bottles"), 36);
  assert.equal(capacity("pots"), 26);
  const racks = ["bottles", "pots"].map(type => ({type, name:type, slots:Array(capacity(type)).fill(null)}));
  const layout = {columns:2, racks};
  assert.ok(validLayout(layout));
  assert.ok(!validLayout({...layout, columns:4}));
  racks[0].slots[5] = racks[1].slots[1] = "red";
  assert.ok(!validLayout(layout));
  racks[1].slots[1] = "blue";
  assert.ok(validLayout(layout));
  racks[1].slots.pop();
  assert.ok(!validLayout(layout));
});

test("deleted paints free their slot without moving other paints or empty pots", () => {
  const slots = ["red", "gone", "blue", ...Array(23).fill(null)];
  const layout = {columns:1, racks:[{name:"A", type:"pots", slots}]};
  const next = reconcileLayout(layout, [{id:"red",status:"empty"},{id:"blue",status:"owned"}]);
  assert.deepEqual(next.racks[0].slots.slice(0,3), ["red", null, "blue"]);
  assert.equal(slots[1], "gone");
  assert.ok(validLayout(next));
});
import {shelfGeometry} from '../public/rack-viewer.js';
import {Mesh, Raycaster, Vector3} from '../public/vendor/three.module.min.js';

test("all sockets are open and surrounded by a solid shelf", () => {
  for (const type of Object.keys(models)) {
    for (const {outline, holes, radius} of tiers(type)) {
      const shelf = new Mesh(shelfGeometry(outline, holes, radius));
      for (const {x, z, s} of holes) {
        for (let i = 0; i < 12; i++) {
          const angle = i * Math.PI / 6;
          for (const offset of [-.1, .1]) {
            const distance = radius + offset;
            const origin = new Vector3(x + Math.cos(angle)*distance, 10, z + Math.sin(angle)*distance);
            const ray = new Raycaster(origin, new Vector3(0,-1,0));
            assert.equal(ray.intersectObject(shelf).length > 0, offset > 0, type + " slot " + s + " angle " + i + " offset " + offset);
          }
        }
      }
      shelf.geometry.dispose();
    }
  }
});
