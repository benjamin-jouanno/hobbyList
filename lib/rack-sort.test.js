import test from "node:test";
import assert from "node:assert/strict";
import { rackInventory, isCitadel, sortedSlots, paintType } from "../public/rack-sort.js";
import { reconcileLayout } from "../public/rack-layout.js";
import { withTray, trayTier } from "../public/rack-geometry.js";

function paint(id, brand, customColor, note = "") {
  return {id, brand, customColor, note, name:id, status:"owned", reference:""};
}

test("brand precedes color family, then type and shade", () => {
  const paints = [
    paint("red","Vallejo","#ff0000"),
    paint("metal","AK","#ff0000","Métalliques"),
    paint("blue","AK","#0000ff"),
    paint("wash","AK Interactive","#ff1000","Wash"),
    paint("scarlet","ak","#ff2000"),
    paint("ruby","AK","#ff0000"),
  ];
  const inventory = rackInventory(paints,[]);
  assert.deepEqual(inventory.map(p => p.id), ["ruby","scarlet","wash","metal","blue","red"]);
  assert.equal(paintType({name:"Nuln Oil"}, "Shade"), "Lavis");
  assert.equal(paintType({name:"silver",note:"Lavis"}, "Metal Color"), "Lavis");
});

test("unique reference supplies the range and missing color without changing collection data", () => {
  const source = {...paint("silver","AK",null),reference:"AK1"};
  const [result] = rackInventory([source],[{brand:"AK Interactive",reference:"ak1",range:"Metallic (3rd Gen)",hex:"#BBBBBB"}]);
  assert.equal(result.type,"Métallique");
  assert.equal(result.color.hex,"#BBBBBB");
  assert.equal(source.customColor,null);
});

test("sort full and partially filled racks without evicting pots or disturbing reserved slots", () => {
  const inventory = rackInventory([
    paint("a","AK","#FF0000"),paint("b","Vallejo","#FF0000"),paint("c","Vallejo","#0000FF"),
    {...paint("empty","AK","#00ff00"),status:"empty"},
  ],[]);
  const available = inventory.slice(0,1);
  assert.deepEqual(sortedSlots(["c","empty","b"],inventory,available),["b","empty","c"]);
  assert.deepEqual(sortedSlots(["c","empty","b",null],inventory,available),["a","empty","b","c"]);
});

test("Citadel leaves legacy slots and appears only on a separate right-hand tray", () => {
  const collection = [paint("c"," CITADEL ","#00ff00"),paint("b","AK","#0000ff")];
  const layout = reconcileLayout({columns:1,racks:[{x:21,z:5,slots:["c","b"]}]},collection);
  assert.deepEqual(layout.racks[0].slots,[null,"b"]);
  const scene = withTray(layout,collection.filter(isCitadel));
  assert.equal(layout.racks.length,1);
  assert.deepEqual(scene.racks[1].slots,["c"]);
  assert.ok(scene.racks[1].x > layout.racks[0].x);
  assert.equal(trayTier(53).holes.length,53);
  assert.equal(withTray(layout,[]),layout);
});
