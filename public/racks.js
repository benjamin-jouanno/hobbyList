import { models, capacity, positionLayout, nextPosition } from "./rack-layout.js";
import { getPaintColorDetails } from "./paint-colors.js";
import { isCitadel, rackInventory, sortedSlots } from "./rack-sort.js";
import { withTray } from "./rack-geometry.js";
import { dropdown } from "./dropdown.js";

function node(tag, className = "", text = "") {
  const item = document.createElement(tag);
  item.className = className;
  item.textContent = text;
  return item;
}

function button(label, action, style = "button secondary") {
  const item = node("button", style, label);
  item.type = "button";
  item.onclick = action;
  return item;
}

function dialog(title) {
  const box = node("dialog", "rack-dialog");
  box.setAttribute("aria-label", title);
  const head = node("div", "rack-line");
  const close = button("×", () => box.close(), "rack-icon");
  close.setAttribute("aria-label", "Fermer");
  head.append(node("h2", "", title), close);
  box.append(head);
  box.onclose = () => box.remove();
  document.body.append(box);
  return box;
}

function searchBox() {
  const input = node("input", "rack-input");
  input.type = "search";
  input.placeholder = "Nom, marque ou référence";
  input.setAttribute("aria-label", "Rechercher une peinture");
  return input;
}

function description(paint) {
  return [paint.name, paint.brand, paint.reference, paint.type, paint.status === "empty" ? "Pot vide" : ""].filter(Boolean).join(" · ");
}

export function renderRacks(workspace, initial, collection, save, catalog) {
  let layout = positionLayout(initial);
  let moving = null;
  let selected = 0;
  let arranging = false;
  let viewer;
  let closed = false;
  let available = [];
  const canvas = node("canvas", "rack-canvas");
  canvas.setAttribute("aria-label", "Atelier 3D");
  const stage = node("div", "rack-stage");
  const info = node("div", "rack-info");
  const toolbar = node("div", "rack-camera");
  const controls = node("div", "rack-controls");
  const inspector = node("div", "rack-inspector");
  const result = node("span", "rack-count");
  result.setAttribute("role", "status");
  let query = "";
  const paints = new Map();
  let inventory = [];
  let citadel = [];
  let scene;
  let undo = null;
  const preview = { racks: [{ type:"corner", x:0, z:0, angle:0, slots:Array(capacity("corner")).fill(null) }] };
  const page = node("section", "rack-page");
  workspace.append(page);
  page.append(controls,stage,inspector);
  stage.append(canvas,toolbar,info);

  function change(edit, focus, undoAction) {
    const next = structuredClone(layout);
    edit(next);
    if (!save(next)) {
      draw();
      return;
    }
    const reset = next.racks.length !== layout.racks.length;
    if (next.racks.length > layout.racks.length) selected = next.racks.length - 1;
    selected = Math.max(0, Math.min(selected, next.racks.length - 1));
    undo = undoAction ? { action: undoAction, racks: layout.racks } : null;
    layout = next;
    moving = null;
    draw(reset);
    if (focus) page.querySelector(focus)?.focus();
  }

  function configure(index) {
    const current = layout.racks[index];
    const box = dialog(current ? "Modifier le rack" : "Ajouter un rack");
    const name = node("input", "rack-input");
    name.maxLength = 48;
    name.value = current?.name || "";
    name.placeholder = "Rack " + (layout.racks.length + 1);
    const label = node("label", "", "Nom du rack");
    label.append(name);
    box.append(label);
    let type = current?.type || "corner";
    if (!current) {
      const formats = node("div", "rack-formats");
      for (const [key, model] of Object.entries(models)) {
        const card = button("", () => {
          type = key;
          for (const item of formats.children) item.setAttribute("aria-pressed", String(item === card));
        }, "rack-format");
        card.setAttribute("aria-pressed", String(key === type));
        card.append(node("strong", "", model.name),
          node("span", "", capacity(key) + " places · Ø " + model.diameter + " mm"));
        formats.append(card);
      }
      box.append(formats);
    }
    const actions = node("div", "rack-line");
    if (current) actions.append(button("Supprimer", () => {
      if (!confirm("Supprimer ce rack ? Les peintures resteront dans ta collection.")) return;
      box.close();
      change(next => next.racks.splice(index, 1), ".rack-add");
    }, "button danger"));
    const submit = button(current ? "Enregistrer" : "Ajouter le rack", () => {
      const title = name.value.trim() || current?.name || name.placeholder;
      box.close();
      change(next => {
        if (current) next.racks[index].name = title;
        else next.racks.push({ ...nextPosition(next.racks), type, name: title, slots: Array(capacity(type)).fill(null) });
      }, ".rack-selector");
    }, "button");
    name.onkeydown = event => { if (event.key === "Enter") submit.click(); };
    actions.append(submit);
    box.append(actions);
    box.showModal();
  }

  function swap(from, to) {
    if (!layout.racks[from.r] || !layout.racks[to.r]) return;
    selected = to.r;
    change(next => {
      const a = next.racks[from.r].slots;
      const b = next.racks[to.r].slots;
      [a[from.s], b[to.s]] = [b[to.s], a[from.s]];
    }, ".slot-selector");
  }

  function choose(pos) {
    selected = pos.r;
    const paint = paints.get(layout.racks[pos.r].slots[pos.s]);
    if (moving) return swap(moving, pos);
    const { r, s } = pos;
    const box = dialog(layout.racks[r].name + " · Place " + (s + 1));
    const set = id => {
      box.close();
      change(next => { next.racks[r].slots[s] = id; }, ".slot-selector");
    };
    if (paint) {
      const actions = node("div", "rack-line");
      actions.append(button("Déplacer", () => {
        box.close();
        moving = pos;
        draw();
        page.querySelector(".slot-selector").focus();
      }, "button"), button("Retirer du rack", () => set(null)));
      box.append(node("strong", "", description(paint)), actions);
    }
    if (available.length) {
      const search = searchBox();
      const results = node("div", "rack-results");
      function filter() {
        results.replaceChildren();
        for (const p of available) {
          if (!description(p).toLowerCase().includes(search.value.trim().toLowerCase())) continue;
          const row = button("", () => set(p.id), "rack-result");
          const swatch = node("i");
          swatch.style.backgroundColor = getPaintColorDetails(p).hex || "#8b9098";
          row.append(swatch, node("span", "", description(p)));
          results.append(row);
        }
        if (!results.childElementCount) results.append(node("p", "", "Aucune peinture trouvée."));
      }
      search.oninput = filter;
      filter();
      box.append(node("span", "", paint ? "Remplacer par" : "Peintures à ranger"), search, results);
    } else if (!paint) {
      box.append(node("p", "", "Aucune peinture à ranger. Ajoute des peintures en réserve dans Ma collection."));
    }
    box.showModal();
    box.querySelector("input")?.focus();
  }

  const search = searchBox();
  search.oninput = () => {
    query = search.value.trim().toLowerCase();
    highlight();
  };
  function highlight() {
    const keys = new Set();
    scene.racks.forEach((rack, r) => rack.slots.forEach((id, s) => {
      if (query && paints.has(id) && description(paints.get(id)).toLowerCase().includes(query)) keys.add(r + ":" + s);
    }));
    result.textContent = query ? keys.size + " résultat(s)" : "";
    if (moving) keys.add(moving.r + ":" + moving.s);
    viewer?.highlight(keys);
  }

  function hover(hit) {
    if (!layout.racks.length && !hit) {
      info.textContent = "Aperçu · Rack d’angle à 48 places";
      return;
    }
    const rack = scene.racks[hit?.r];
    if (!rack) {
      info.textContent = moving ? "Choisis une place pour déplacer ou échanger ce pot." :
        arranging ? "Glisse un rack pour le déplacer. Glisse le fond pour déplacer la vue." :
        "Glisse le fond pour tourner la vue. Sélectionne une place pour la modifier.";
      return;
    }
    const paint = paints.get(rack.slots[hit.s]);
    info.textContent = rack.name + (hit.s == null ? "" : " · " + (hit.s+1) + " · " + (paint ? description(paint) : "Place libre"));
  }

  function icon(text, title, action) {
    const item = button(text,action,"rack-icon");
    item.title = title;
    item.setAttribute("aria-label", title);
    return item;
  }
  toolbar.append(
    icon("−", "Dézoomer", () => viewer?.zoom(1.25)),
    icon("+", "Zoomer", () => viewer?.zoom(.8)),
    button("Dessus", () => viewer?.overhead(), "rack-icon"),
    button("3D", () => viewer?.reset(), "rack-icon"),
    icon("⛶", "Cadrer les racks", () => viewer?.fit()),
  );

  function move(r, x, z) {
    selected = r;
    change(next => Object.assign(next.racks[r], {x, z}));
  }

  function resetRacks() {
    const box = dialog("Vider tous les racks ?");
    box.append(node("p", "", "Toutes les places seront libérées, y compris celles des pots vides. Ta collection, la disposition des racks et le bac Citadel resteront inchangés."));
    const actions = node("div", "rack-line");
    actions.append(button("Annuler", () => box.close()), button("Vider tous les racks", () => {
      box.close();
      change(next => {
        for (const rack of next.racks) rack.slots.fill(null);
      }, ".rack-undo-reset", "reset");
    }, "button danger"));
    box.append(actions);
    box.showModal();
  }

  function restoreRacks() {
    change(next => { next.racks = undo.racks; }, ".rack-selector");
  }

  function showTray() {
    const box = dialog("Bac Citadel");
    box.append(node("p", "", "Les pots Citadel en réserve sont rangés à part, à droite des racks."));
    const list = node("div", "rack-results");
    for (const paint of citadel) {
      const row = node("div", "rack-result", description(paint));
      const dot = node("i");
      dot.style.backgroundColor = paint.color.hex || "#90959e";
      row.prepend(dot);
      list.append(row);
    }
    box.append(list);
    box.showModal();
  }

  function draw(reset = false) {
    controls.replaceChildren();
    inspector.replaceChildren();
    const assigned = new Set(layout.racks.flatMap(rack => rack.slots).filter(id => id !== null));
    available = inventory.filter(p => p.status === "owned" && !isCitadel(p) && !assigned.has(p.id));
    scene = withTray(layout.racks.length ? layout : preview, citadel);
    const header = node("div", "rack-line rack-heading");
    const intro = node("div");
    intro.append(node("h1", "", "Mes racks"), node("p", "", assigned.size + " places occupées · " + available.length + " à ranger"));
    header.append(intro);
    if (citadel.length) header.append(button("Bac Citadel · " + citadel.length, showTray, "button subtle rack-tray"));
    if (undo?.action === "reset") {
      header.append(button("Annuler la réinitialisation", restoreRacks, "button secondary rack-undo-reset"));
    } else if (layout.racks.length) {
      const clear = button("Vider tous les racks", resetRacks, "button danger rack-reset");
      clear.disabled = !assigned.size;
      header.append(clear);
    }
    header.append(button("+ Ajouter un rack", () => configure(), "button rack-add"));
    controls.append(header);
    const rack = layout.racks[selected];
    inspector.hidden = !rack;
    if (!rack) {
      arranging = false;
      hover(null);
      viewer?.update(scene,0,false,true);
      viewer?.highlight(new Set());
      return;
    }
    const tools = node("div", "rack-line rack-tools");
    const mode = node("div", "rack-modes");
    for (const [label, value] of [["Peintures", false], ["Disposition", true]]) {
      const tab = button(label, () => {
        arranging = value;
        moving = null;
        draw();
      }, "rack-icon");
      tab.setAttribute("aria-pressed", String(value === arranging));
      mode.append(tab);
    }
    tools.append(mode,search,result);
    controls.append(tools);
    if (moving) tools.append(button("Annuler le déplacement", () => { moving = null; draw(); }, "button subtle"));
    const selector = node("select", "rack-input rack-selector");
    selector.setAttribute("aria-label", "Rack sélectionné");
    layout.racks.forEach((item, index) => selector.add(new Option(item.name,index)));
    selector.value = selected;
    selector.onchange = () => { selected = Number(selector.value); draw(); };
    const model = models[rack.type];
    const meta = node("span", "rack-count", model.name + " · " + rack.slots.filter(id => id !== null).length + "/" + rack.slots.length);
    const heading = node("div", "rack-line");
    heading.append(dropdown(selector),meta,button("Modifier", () => configure(selected), "button subtle"));
    const actions = node("div", "rack-line");
    inspector.append(heading,actions);
    if (arranging) {
      for (const [label, key] of [["X (cm)", "x"], ["Z (cm)", "z"], ["Angle (°)", "angle"]]) {
        const field = node("label", "", label);
        const input = node("input", "rack-input");
        input.type = "number";
        input.min = -10000;
        input.max = 10000;
        input.step = "any";
        input.value = rack[key];
        input.onchange = () => {
          if (!input.value || !input.checkValidity()) { input.value = rack[key]; return; }
          change(next => { next.racks[selected][key] = Number(input.value); });
          viewer?.fit();
        };
        field.append(input);
        actions.append(field);
      }
      for (const step of [-15,15]) {
        actions.append(icon(step < 0 ? "↶" : "↷", "Rotation " + step + "°", () => {
          change(next => { next.racks[selected].angle = (rack.angle + step) % 360; });
        }));
      }
    } else {
      const slots = node("select", "rack-input slot-selector");
      slots.setAttribute("aria-label", "Choisir une place");
      slots.add(new Option("Choisir une place…",""));
      slots.options[0].disabled = true;
      rack.slots.forEach((id, s) => {
        const p = paints.get(id);
        const option = new Option((s+1) + " · " + (p ? description(p) : "Place libre"),s);
        if (p?.color.hex) option.dataset.color = p.color.hex;
        slots.add(option);
      });
      slots.onchange = () => {
        if (slots.value !== "") choose({r:selected,s:Number(slots.value)});
        slots.value = "";
      };
      const sorted = sortedSlots(rack.slots, inventory, available);
      const fill = button("Trier et remplir le rack", () => change(next => {
        next.racks[selected].slots = sorted;
      }, ".slot-selector", "sort"), "button secondary rack-fill");
      fill.title = "Marque → famille de couleurs → type → nuance";
      fill.disabled = sorted.every((id,i) => id === rack.slots[i]);
      actions.append(dropdown(slots),fill);
      if (undo?.action === "sort") actions.append(button("Annuler le tri", restoreRacks, "button subtle"));
      inspector.append(node("p","rack-order","Tri par marque, famille de couleurs, type et nuance. Les pots vides gardent leur place."));
    }
    hover(null);
    viewer?.update(scene,selected,arranging,reset);
    highlight();
  }

  info.textContent = "Chargement de l’atelier…";
  catalog.then(records => {
    if (closed) return;
    inventory = rackInventory(collection, records);
    for (const paint of inventory) paints.set(paint.id,paint);
    citadel = inventory.filter(p => p.status === "owned" && isCitadel(p));
    draw();
  });
  Promise.all([import("./rack-viewer.js"), catalog]).then(([{createViewer}]) => {
    if (closed) return;
    viewer = createViewer(canvas,paints,{
      hover, move, swap,
      click(pos) {
        if (scene.racks[pos.r].type === "citadel") return showTray();
        if (!layout.racks.length) return configure();
        if (selected !== pos.r) { selected = pos.r; draw(); }
        if (!arranging && pos.s != null) choose(pos);
      },
    });
    viewer.update(scene,selected,arranging,true);
    highlight();
  }).catch(error => {
    console.error(error);
    stage.replaceChildren(node("p", "page-alert", "Vue 3D indisponible. Vérifie WebGL 2 ou utilise les commandes ci-dessous."));
    stage.classList.add("unavailable");
  });
  return () => { closed = true; viewer?.dispose(); };
}
