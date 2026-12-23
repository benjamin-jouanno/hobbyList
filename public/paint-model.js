import * as T from "./vendor/three.module.min.js";
import { getPaintColorDetails } from "./paint-colors.js";

// Profiles are [radius, height] in cm, measured from the shelf surface.
function turn(profile, segments = 40) {
  return new T.LatheGeometry(profile.map(([r,y]) => new T.Vector2(r,y)), segments);
}

function grip(bottom, top, y, height, teeth) {
  const grip = turn([[bottom,y],[top,y+height]], teeth * 4);
  const position = grip.getAttribute("position");
  for (let i = 0; i < position.count; i++) {
    const phase = Math.floor(i / 2) % 4;
    if (phase === 1 || phase === 2) {
      const scale = 1 + .035 / bottom;
      position.setXYZ(i, position.getX(i)*scale, position.getY(i), position.getZ(i)*scale);
    }
  }
  grip.computeVertexNormals();
  return grip;
}

function paperLabel(paint, hex) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#f7f4ec";
  ctx.fillRect(0,0,512,128);
  ctx.fillStyle = hex;
  ctx.fillRect(0,93,512,21);
  ctx.fillStyle = "#20242b";
  ctx.fillRect(0,0,512,37);
  ctx.textAlign = "center";
  ctx.font = "bold 28px sans-serif";
  ctx.fillText(paint.name.toUpperCase(),256,69,166);
  ctx.font = "bold 17px sans-serif";
  ctx.fillText(paint.status === "empty" ? "VIDE" : paint.reference,256,88,130);
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 24px sans-serif";
  ctx.fillText(paint.brand.toUpperCase(),256,27,150);
  // Repeat the colour and reference on the back of the wrap.
  for (const x of [0,512]) {
    ctx.fillStyle = hex;
    ctx.beginPath();
    ctx.arc(x,64,23,0,Math.PI*2);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.fillText(paint.reference,x,27,128);
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return new T.MeshStandardMaterial({map, roughness:.8});
}

// Each rack shares its moulds and plastics. Only the paint and label vary by slot.
export function paintModel(pot) {
  const body = turn(pot ? [
    [0,-.4],[1.45,-.4],[1.56,-.34],[1.61,-.18],[1.62,.12],[1.62,2.52],
    [1.6,2.65],[1.54,2.78],[1.5,2.84],[1.5,3],[0,3],
  ] : [
    [0,-.4],[1.02,-.4],[1.14,-.34],[1.18,-.21],[1.19,.08],[1.19,3.54],
    [1.18,3.68],[1.14,3.83],[1.05,3.97],[.92,4.08],[.68,4.21],
    [.59,4.29],[.56,4.36],[.56,4.6],[0,4.6],
  ]);
  const lid = turn(pot ? [
    [0,2.85],[1.66,2.85],[1.72,2.91],[1.72,3.08],[1.65,3.12],
    [1.65,3.17],[1.74,3.21],[1.74,3.23],[1.71,3.24],[1.71,3.51],
    [1.74,3.52],[1.74,3.55],[1.69,3.64],[1.62,3.7],
    [1.4,3.82],[1.14,3.91],[1.02,3.92],[.98,3.88],[0,3.88],
  ] : [
    [0,4.36],[.71,4.36],[.75,4.41],[.75,4.58],[.67,4.61],[.67,4.68],
    [.76,4.7],[.78,4.76],[.78,4.91],[.75,4.93],[.72,4.94],[.59,6.41],[.62,6.42],
    [.62,6.5],[.57,6.56],[.51,6.57],[.47,6.54],[0,6.54],
  ]);
  const ribs = pot ? grip(1.74,1.74,3.23,.29,56) : grip(.75,.62,4.93,1.49,32);
  const labelRadius = pot ? 1.635 : 1.205;
  const wrap = new T.CylinderGeometry(labelRadius,labelRadius,pot ? 1.64 : 2.04,48,1,true,-Math.PI);
  const dot = new T.CircleGeometry(pot ? .96 : .46,40).rotateX(-Math.PI/2);
  const cap = new T.MeshStandardMaterial({color:pot ? 0x454954 : 0x282b33, roughness:.47});
  const hinge = pot && new T.CylinderGeometry(.17,.17,.98,16).rotateZ(Math.PI/2);
  const tab = pot && new T.CylinderGeometry(.43,.45,.16,24).scale(1,1,.65);

  return (paint, add) => {
    const hex = getPaintColorDetails(paint).hex || "#90959e";
    const pigment = new T.MeshStandardMaterial({color:hex, roughness:.3});
    add(body,pigment);
    add(wrap,paperLabel(paint,hex),pot ? 1.48 : 1.78);
    add(lid,cap);
    add(ribs,cap);
    if (pot) {
      add(hinge,cap,3.14,-1.69);
      add(tab,cap,3.25,1.73);
    }
    const y = pot ? 3.89 : 6.55;
    if (paint.status === "empty") {
      add(dot,new T.MeshStandardMaterial({color:0xf8f5e9}),y);
      add(new T.BoxGeometry(pot ? 1.5 : .72,.025,.14),cap,y+.02).rotation.y = Math.PI/4;
    } else {
      add(dot,pigment,y);
    }
  };
}
