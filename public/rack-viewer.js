import * as T from "./vendor/three.module.min.js";
import { tiers, trayTier } from "./rack-geometry.js";
import { paintModel } from "./paint-model.js";

const radians = Math.PI / 180;
const up = new T.Vector3(0, 1, 0);
const floor = new T.Plane(up, 0);

export function shelfGeometry(outline, holes, radius, depth = 3.25) {
  // Triangulate along the depth axis to keep the diagonal wing holes open.
  const shape = new T.Shape(outline.map(([x,z]) => new T.Vector2(z,x)));
  for (const {x,z} of holes) {
    const hole = new T.Path();
    hole.absarc(z,x,radius,0,Math.PI*2,true);
    shape.holes.push(hole);
  }
  return new T.ExtrudeGeometry(shape, {
    depth, bevelEnabled:false, curveSegments:12,
  }).rotateZ(-Math.PI/2).rotateX(-Math.PI/2);
}

function buildRack(rack, r, paints, colors) {
  const group = new T.Group();
  group.position.set(rack.x, 0, rack.z);
  group.rotation.y = -rack.angle * radians;
  const shell = new T.MeshStandardMaterial({ color: colors.body, roughness: .68 });
  const rim = new T.MeshStandardMaterial({ color: colors.top });
  const dark = new T.MeshStandardMaterial({ color: 0x10121a });
  let addPaint;
  const highlight = new T.MeshBasicMaterial({color:0xffc448});
  const rings = [];
  function mesh(geometry, material, x, y, z, s) {
    const obj = new T.Mesh(geometry, material);
    obj.castShadow = obj.receiveShadow = true;
    obj.position.set(x, y, z);
    obj.userData = { r, s };
    group.add(obj);
    return obj;
  }
  const tray = rack.type === "citadel";
  const depth = tray ? 1.2 : 3.25;
  for (const { y, radius, outline, holes } of tray ? [trayTier(rack.slots.length)] : tiers(rack.type)) {
    const slab = shelfGeometry(outline, holes, radius, depth);
    mesh(slab, [rim, shell], 0,y-depth,0);
    const socket = new T.CylinderGeometry(radius, radius, .15, 32);
    const lip = new T.RingGeometry(radius, radius+.24, 32).rotateX(-Math.PI/2);
    const target = new T.CircleGeometry(radius,32).rotateX(-Math.PI/2);
    const invisible = new T.MeshBasicMaterial({visible:false});
    for (const {x,z,s} of holes) {
      mesh(socket, dark, x,y-.52,z,s);
      const pick = mesh(target, invisible, x,y+.01,z,s);
      pick.castShadow = false;
      const ring = mesh(lip, highlight, x,y+.02,z,s);
      ring.castShadow = false;
      ring.raycast = () => {};
      rings.push(ring);
      const paint = paints.get(rack.slots[s]);
      if (!paint) continue;
      addPaint ??= paintModel(tray || rack.type === "pots");
      addPaint(paint, (geometry, material, dy = 0, dz = 0) =>
        mesh(geometry,material,x,y+dy,z+dz,s));
    }
  }
  group.userData = { rings, rim, rack };
  return group;
}

function release(group) {
  const resources = new Set();
  group.traverse(o => {
    if (o.geometry) resources.add(o.geometry);
    if (o.material) for (const m of [o.material].flat()) {
      if (m.map) resources.add(m.map);
      resources.add(m);
    }
  });
  for (const resource of resources) resource.dispose();
}

export function createViewer(canvas, paints, events) {
  const renderer = new T.WebGLRenderer({canvas, antialias:true, alpha:true});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-1,1,1,-1,.1,5000);
  const target = new T.Vector3();
  const racks = new T.Group();
  const key = new T.DirectionalLight(0xfff8ee, 2.1);
  key.castShadow = true;
  key.shadow.mapSize.set(2048,2048);
  key.shadow.normalBias = .045;
  key.shadow.bias = -.00025;
  const desk = new T.Mesh(new T.PlaneGeometry(2000,2000), new T.ShadowMaterial({opacity:.25, depthWrite:false}));
  desk.rotation.x = -Math.PI/2;
  desk.receiveShadow = true;
  desk.position.y = -.03;
  const fill = new T.DirectionalLight(0xc3daff, 1);
  fill.position.set(30,18,-20);
  const grid = new T.GridHelper(1000,200,0x8090a0,0x8090a0);
  grid.material.transparent = true;
  grid.material.opacity = .22;
  grid.position.y = -.05;
  scene.add(grid, desk, racks, key, key.target, fill, new T.HemisphereLight(0xffffff,0x9196b0,1.65));
  const ray = new T.Raycaster();
  let yaw = -.26, pitch = .86, span = 52, selected = 0;
  let layout, arranging = false, pointer, hot, matches = new Set();
  let width, height, frame;

  function shadows() {
    const box = new T.Box3().setFromObject(racks);
    const size = box.getSize(new T.Vector3()).length() * .65 + 6;
    box.getCenter(key.target.position);
    key.position.copy(key.target.position).addScaledVector(new T.Vector3(-.6,2,1),size);
    desk.position.set(key.target.position.x,-.03,key.target.position.z);
    Object.assign(key.shadow.camera, {left:-size, right:size, top:size, bottom:-size, far:size*4});
    key.shadow.camera.updateProjectionMatrix();
    renderer.shadowMap.needsUpdate = true;
  }

  function render() {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = null;
      renderer.render(scene,camera);
    });
  }

  function project() {
    const scale = span / 2;
    camera.top = scale;
    camera.bottom = -scale;
    camera.right = scale * width / height;
    camera.left = -camera.right;
    camera.position.setFromSphericalCoords(1200,Math.PI/2-pitch,yaw).add(target);
    camera.lookAt(target);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    grid.position.x = Math.round(target.x/5)*5;
    grid.position.z = Math.round(target.z/5)*5;
    render();
  }

  function fit() {
    if (!racks.children.length) return;
    const box = new T.Box3().setFromObject(racks);
    box.getCenter(target);
    const size = box.getSize(new T.Vector3());
    const c = Math.abs(Math.cos(yaw)), s = Math.abs(Math.sin(yaw));
    span = Math.max((size.x*c+size.z*s)*height/width,
      (size.x*s+size.z*c)*Math.sin(pitch)+size.y*Math.cos(pitch)) * 1.18;
    project();
  }

  function resize() {
    width = Math.max(1,canvas.clientWidth);
    height = Math.max(1,canvas.clientHeight);
    renderer.setSize(width,height,false);
    fit();
  }

  function mark() {
    for (const rack of racks.children) {
      for (const ring of rack.userData.rings) {
        const {r,s} = ring.userData;
        ring.visible = matches.has(r+":"+s) || (!arranging && hot?.r === r && hot.s === s);
      }
    }
    render();
  }

  function update(data, index, mode, reset = false, repaint = false) {
    layout = data;
    selected = index;
    arranging = mode;
    const previous = [...racks.children];
    racks.clear();
    const css = getComputedStyle(document.documentElement);
    const color = key => css.getPropertyValue("--"+key).trim();
    const colors = {body:color("surface-raised"), top:color("surface-hover")};
    const selectedTop = new T.Color(colors.top).lerp(new T.Color(color("ink")), .065);
    layout.racks.forEach((rack,i) => {
      const group = previous[i];
      const old = group?.userData.rack;
      if (!repaint && old?.type === rack.type && old.slots.length === rack.slots.length && old.slots.every((id,s) => id === rack.slots[s])) {
        group.position.set(rack.x,0,rack.z);
        group.rotation.y = -rack.angle * radians;
        racks.add(group);
      } else {
        if (group) release(group);
        racks.add(buildRack(rack,i,paints,colors));
      }
      const active = layout.racks.length > 1 && i === index;
      racks.children[i].userData.rim.color.set(active ? selectedTop : colors.top);
    });
    previous.slice(layout.racks.length).forEach(release);
    racks.updateMatrixWorld(true);
    shadows();
    if (reset) fit();
    mark();
  }

  function cursor(event) {
    const rect = canvas.getBoundingClientRect();
    ray.setFromCamera(new T.Vector2((event.clientX-rect.left)/rect.width*2-1,1-(event.clientY-rect.top)/rect.height*2),camera);
  }
  function hit() {
    return ray.intersectObjects(racks.children,true).find(h => h.object.isMesh)?.object.userData;
  }
  function ground() {
    return ray.ray.intersectPlane(floor,new T.Vector3());
  }
  function zoom(factor) {
    span = Math.min(1500,Math.max(8,span*factor));
    project();
  }
  canvas.onwheel = e => {
    e.preventDefault();
    zoom(Math.exp(Math.sign(e.deltaY)*.14));
  };
  canvas.oncontextmenu = e => e.preventDefault();
  canvas.onpointerdown = e => {
    if (pointer || !layout) return;
    cursor(e);
    const start = hit();
    const action = e.button === 2 || e.shiftKey ? "pan" :
      start && layout.racks[start.r].type === "citadel" ? "orbit" :
      arranging ? (start ? "rack" : "pan") :
      start?.s != null && layout.racks[start.r].slots[start.s] !== null ? "paint" : "orbit";
    canvas.setPointerCapture(e.pointerId);
    pointer = { id:e.pointerId, x:e.clientX, y:e.clientY, start, action, yaw, pitch, origin:ground() };
  };
  canvas.onpointermove = e => {
    cursor(e);
    if (!pointer) {
      hot = hit();
      canvas.style.cursor = hot ? (arranging ? "move" : "pointer") : "grab";
      events.hover(hot);
      mark();
      return;
    }
    const p = pointer;
    if (e.pointerId !== p.id) return;
    const dx = e.clientX-p.x, dy = e.clientY-p.y;
    if (!p.moved && Math.hypot(dx,dy)<5) return;
    p.moved = true;
    if (p.action === "orbit") {
      yaw = p.yaw-dx*.009;
      pitch = Math.max(.22,Math.min(1.569,p.pitch+dy*.008));
      project();
    } else if (p.action === "pan") {
      target.add(p.origin.clone().sub(ground()));
      project();
    } else if (p.action === "rack") {
      const diff = ground().sub(p.origin);
      const rack = layout.racks[p.start.r];
      const obj = racks.children[p.start.r];
      obj.position.set(Math.round(rack.x+diff.x),0,Math.round(rack.z+diff.z));
      renderer.shadowMap.needsUpdate = true;
      render();
    } else {
      hot = hit();
      events.hover(hot);
      mark();
    }
  };
  canvas.onpointerup = e => {
    const p = pointer;
    if (p?.id !== e.pointerId) return;
    pointer = null;
    cursor(e);
    if (!p.moved && p.start) events.click(p.start);
    else if (p.moved && p.action === "rack") {
      const {x,z} = racks.children[p.start.r].position;
      events.move(p.start.r,x,z);
    } else if (p.moved && p.action === "paint") {
      const to = hit();
      if (to?.s != null) events.swap(p.start,to);
    }
  };
  canvas.onlostpointercapture = () => {
    if (pointer) {
      pointer = null;
      update(layout,selected,arranging);
    }
  };
  canvas.onpointerleave = () => {
    if (!pointer) { hot = null; mark(); events.hover(null); }
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  const theme = new MutationObserver(() => update(layout,selected,arranging,false,true));
  theme.observe(document.documentElement,{ attributes:true, attributeFilter:["data-appearance"] });
  resize();
  return {
    update, zoom, fit,
    overhead() { yaw = 0; pitch = 1.569; fit(); },
    reset() { yaw = -.26; pitch = .86; fit(); },
    highlight(keys) { matches = keys; mark(); },
    dispose() {
      observer.disconnect();
      theme.disconnect();
      cancelAnimationFrame(frame);
      release(scene);
      key.shadow.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
