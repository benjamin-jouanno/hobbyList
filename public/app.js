import { HEX_COLOR_PATTERN, isList, isCollectionPaint, safePatreonUrl, safeStoreUrl } from "./schema.js";
import { connectStorage } from "./sync.js";
import { dropdown } from "./dropdown.js";
import { validLayout, reconcileLayout } from "./rack-layout.js";
import { renderRacks } from "./racks.js";
import {
  comparePaintColors,
  findPaintColor,
  getPaintColorDetails,
} from "./paint-colors.js";
import { findPaintListMatches } from "./paint-matching.js";
import {
  findCollectionPaint,
  getListPriceSummary,
  isPaintOwned,
} from "./paint-collection.js";
import {
  findPaintAlternatives,
  replacePaintWithAlternative,
} from "./paint-alternatives.js";

function useDemoData() {
  if (!["localhost", "127.0.0.1", "[::1]"].includes(location.hostname)) return false;
  const mode = new URLSearchParams(location.search).get("demo");
  if (mode !== null) return mode === "1";
  try {
    return localStorage.getItem("hobbyList.v1") === null &&
      localStorage.getItem("hobbyList.collection.v1") === null;
  } catch {
    return false;
  }
}

const shared = document.documentElement.hasAttribute("data-shared");
const demo = !shared && useDemoData() ? await import("./demo.js") : null;
const STORAGE_KEY = demo ? "hobbyList.demo.v1" : "hobbyList.v1";
const COLLECTION_STORAGE_KEY = demo ? "hobbyList.demo.collection.v1" : "hobbyList.collection.v1";
const PAINT_BRANDS = [
  "AK",
  "Vallejo",
  "Green stuff world",
  "Citadel",
  "The army painter",
];

const workspace = document.querySelector("#workspace");
const themeList = document.querySelector("#theme-list");
const sectionNav = document.querySelector("#section-nav");
const liveAnnouncement = document.querySelector("#live-announcement");
const sync = await connectStorage(shared, () => state);
const loadResult = shared ? sync.initial : loadLists();
const collectionLoadResult = shared ? sync.initial : loadCollection();
const layoutKey = COLLECTION_STORAGE_KEY + ".layout";
let layout = sync.initial?.layout ?? { columns: 2, racks: [] };
let layoutError = false;
if (!shared) {
  try {
    const raw = localStorage.getItem(layoutKey);
    if (raw !== null) {
      const saved = JSON.parse(raw);
      if (!validLayout(saved)) throw Error();
      layout = saved;
    }
  } catch {
    layoutError = true;
  }
}

const state = {
  lists: loadResult.lists,
  collection: collectionLoadResult.collection,
  layout: reconcileLayout(layout, collectionLoadResult.collection),
  selectedListId: null,
  selectedPaintId: null,
  selectedPage: "lists",
  collectionTab: "owned",
  collapsedCategories: new Set(),
  expandedPaints: new Set(),
  collectionSearch: "",
  collectionBrand: "",
  collectionCategory: "",
  collectionColorFamily: "",
  dataError: loadResult.error,
  collectionError: collectionLoadResult.error,
  persistenceError: "",
  collectionPersistenceError: "",
  notice: "",
  form: null,
  search: null,
  alternatives: null,
  confirmation: null,
};

if (!demo) sync.mount();

let paintAlternativesCatalogPromise = null;

function loadLists() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) ?? demo?.listsJson ?? null;
    if (raw === null) return { lists: [], error: "" };

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || !parsed.every(isList)) {
      throw new TypeError("Le format des listes n’est pas reconnu.");
    }

    return { lists: parsed, error: "" };
  } catch {
    return {
      lists: [],
      error:
        "Les données locales ne peuvent pas être lues. Rien n’a été remplacé ; vérifie les réglages de stockage du navigateur puis recharge la page.",
    };
  }
}

function loadCollection() {
  try {
    const raw = localStorage.getItem(COLLECTION_STORAGE_KEY) ?? demo?.collectionJson ?? null;
    if (raw === null) return { collection: [], error: "" };

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || !parsed.every(isCollectionPaint)) {
      throw new TypeError("Le format de la collection n’est pas reconnu.");
    }

    return { collection: parsed, error: "" };
  } catch {
    return {
      collection: [],
      error:
        "La collection locale ne peut pas être lue. Rien n’a été remplacé ; vérifie les réglages de stockage du navigateur puis recharge la page.",
    };
  }
}

function persistLists(nextLists) {
  if (state.dataError) return false;

  try {
    if (!shared) localStorage.setItem(STORAGE_KEY, JSON.stringify(nextLists));
    state.lists = nextLists;
    sync.save();
    state.persistenceError = "";
    return true;
  } catch {
    state.persistenceError =
      "Le navigateur n’a pas pu enregistrer cette modification. Vérifie l’espace de stockage disponible.";
    render();
    return false;
  }
}

function persistCollection(nextCollection) {
  if (state.collectionError) return false;

  try {
    if (!shared) localStorage.setItem(COLLECTION_STORAGE_KEY, JSON.stringify(nextCollection));
    state.collection = nextCollection;
    state.layout = reconcileLayout(state.layout, nextCollection);
    sync.save();
    state.collectionPersistenceError = "";
    return true;
  } catch {
    state.collectionPersistenceError =
      "Le navigateur n’a pas pu enregistrer la collection. Vérifie l’espace de stockage disponible.";
    render();
    return false;
  }
}

function makeId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function currentList() {
  return state.lists.find((list) => list.id === state.selectedListId) ?? null;
}

function selectedPaint(list = currentList()) {
  return list?.paints.find((paint) => paint.id === state.selectedPaintId) ?? null;
}

function element(tag, className = "", text = "") {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

const ICON_SHAPES = {
  arrow: [["path", { d: "M4 12h16m-7-7 7 7-7 7" }]],
  plus: [["path", { d: "M5 12h14M12 5v14" }]],
  more: [["path", { d: "M5 12h.2M12 12h.2M19 12h.2", "stroke-width": "4", "stroke-linecap": "round" }]],
  down: [["path", { d: "m6 9 6 6 6-6" }]],
  filters: [["path", { d: "M3 7h3m4 0h11M3 17h11m4 0h3M6 4h4v6H6zM14 14h4v6h-4z" }]],
  search: [
    ["circle", { cx: "11", cy: "11", r: "7" }],
    ["path", { d: "m20 20-4-4" }],
  ],
  swap: [
    ["path", { d: "M16 3 20 7l-4 4" }],
    ["path", { d: "M4 7h16" }],
    ["path", { d: "m8 21-4-4 4-4" }],
    ["path", { d: "M20 17H4" }],
  ],
  edit: [
    ["path", { d: "M12 20h9" }],
    ["path", { d: "M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z" }],
  ],
  external: [
    ["path", { d: "M15 3h6v6" }],
    ["path", { d: "M10 14 21 3" }],
    ["path", { d: "M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" }],
  ],
  trash: [
    ["path", { d: "M3 6h18" }],
    ["path", { d: "M8 6V4h8v2" }],
    ["path", { d: "m19 6-1 14H6L5 6" }],
    ["path", { d: "M10 11v5M14 11v5" }],
  ],
  "empty-pot": [
    ["path", { d: "M5 7h14l-1 13H6L5 7Z" }],
    ["path", { d: "M4 4h16v3H4z" }],
  ],
  check: [
    ["circle", { cx: "12", cy: "12", r: "9" }],
    ["path", { d: "m8 12 2.5 2.5L16.5 9" }],
  ],
};

function svgIcon(name) {
  const shapes = ICON_SHAPES[name];
  if (!shapes) throw new RangeError(`Icône inconnue : ${name}`);

  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");

  for (const [tag, attributes] of shapes) {
    const shape = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [attribute, value] of Object.entries(attributes)) {
      shape.setAttribute(attribute, value);
    }
    svg.append(shape);
  }

  return svg;
}

function button(text, action, className = "button", attributes = {}) {
  const node = element("button", className, text);
  if (className === "button" && action.startsWith("create-")) node.prepend(svgIcon("plus"));
  node.type = "button";
  node.dataset.action = action;
  for (const [name, value] of Object.entries(attributes)) {
    if (name === "disabled") node.disabled = value;
    else node.setAttribute(name, value);
  }
  return node;
}

function iconButton(label, action, iconName, attributes = {}, className = "icon-button") {
  const node = button("", action, className, {
    "aria-label": label,
    title: label,
    ...attributes,
  });
  node.append(svgIcon(iconName));
  return node;
}

function externalLink(text, href, className = "") {
  const node = element("a", className, text);
  const url = new URL(href);
  if (url.protocol !== "https:") throw new TypeError("Le lien externe doit utiliser HTTPS.");
  node.href = url.href;
  node.target = "_blank";
  node.rel = "noopener noreferrer";
  return node;
}

function iconLink(label, href, iconName, className = "icon-button") {
  const node = externalLink("", href, className);
  node.setAttribute("aria-label", label);
  node.title = label;
  node.append(svgIcon(iconName));
  return node;
}

function announce(message) {
  liveAnnouncement.textContent = "";
  requestAnimationFrame(() => {
    liveAnnouncement.textContent = message;
  });
}

function formatPrice(value) {
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "EUR",
  }).format(value);
}

function formatDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.valueOf())) return "date inconnue";
  return new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function makeField(labelText, name, value = "", options = {}) {
  const wrapper = element("div", `field${options.full ? " full" : ""}`);
  const label = element("label", "", labelText);
  const input = document.createElement("input");
  input.id = options.id ?? `field-${name}`;
  input.name = name;
  input.type = options.type ?? "text";
  input.value = value;
  input.required = Boolean(options.required);
  input.maxLength = options.maxLength ?? 160;
  if (options.placeholder) input.placeholder = options.placeholder;
  if (options.min !== undefined) input.min = String(options.min);
  if (options.step !== undefined) input.step = String(options.step);
  if (options.type === "url") input.autocomplete = "url";
  label.htmlFor = input.id;
  wrapper.append(label, input);

  if (options.hint) {
    wrapper.append(element("p", "field-hint", options.hint));
  }
  return wrapper;
}

function makeSelectField(labelText, name, value, choices, options = {}) {
  const wrapper = element("div", `field${options.full ? " full" : ""}`);
  const label = element("label", "", labelText);
  const select = document.createElement("select");
  select.id = `field-${name}`;
  select.name = name;
  select.required = Boolean(options.required);

  if (options.placeholder) {
    const placeholder = element("option", "", options.placeholder);
    placeholder.value = "";
    placeholder.disabled = true;
    placeholder.selected = !value;
    select.append(placeholder);
  }

  for (const [optionValue, optionLabel] of choices) {
    const option = element("option", "", optionLabel);
    option.value = optionValue;
    option.selected = optionValue === value;
    select.append(option);
  }

  label.htmlFor = select.id;
  wrapper.append(label, dropdown(select, label));
  if (options.hint) wrapper.append(element("p", "field-hint", options.hint));
  return wrapper;
}

function enforceLowercase(input) {
  input.autocapitalize = "none";
  input.spellcheck = false;
  input.addEventListener("input", () => {
    const start = input.selectionStart;
    const end = input.selectionEnd;
    const lowercase = input.value.toLocaleLowerCase("fr");
    if (input.value === lowercase) return;

    input.value = lowercase;
    if (start !== null && end !== null) {
      input.setSelectionRange(lowercase.slice(0, start).length, lowercase.slice(0, end).length);
    }
  });
}

function addFormError(form, message) {
  let error = form.querySelector(".form-error");
  if (!error) {
    error = element("p", "form-error");
    error.setAttribute("role", "alert");
    form.append(error);
  }
  error.textContent = message;
}

function renderSidebar() {
  for (const item of sectionNav.querySelectorAll("button[data-page]")) {
    const active = item.dataset.page === state.selectedPage && !state.selectedListId;
    item.classList.toggle("active", active);
    item.setAttribute("aria-current", active ? "page" : "false");
  }

  themeList.replaceChildren();

  for (const list of state.lists) {
    const priceSummary = getListPriceSummary(list, state.collection);
    const item = button("", "select-list", "theme-link", {
      "data-list-id": list.id,
      "aria-current": list.id === state.selectedListId ? "page" : "false",
    });
    if (list.id === state.selectedListId) item.classList.add("active");
    const dot = element("span", "theme-dot");
    const color = getPaintColorDetails(list.paints[0]).hex;
    if (color) dot.style.backgroundColor = color;
    item.append(dot);
    const label = element("span", "theme-label", list.name);
    const total = element(
      "span",
      "theme-price-tag",
      `${formatPrice(priceSummary.total)}${priceSummary.missingPaintCount ? "*" : ""}`,
    );
    const totalDescription = state.collectionError
      ? `Total non ajusté à la collection : ${formatPrice(priceSummary.total)}.`
      : [
          priceSummary.missingPaintCount
            ? `Total partiel : ${formatPrice(priceSummary.total)} ; ${priceSummary.missingPaintCount} peinture${priceSummary.missingPaintCount === 1 ? "" : "s"} sans prix.`
            : `Total des peintures à acheter : ${formatPrice(priceSummary.total)}.`,
          priceSummary.ownedPaintCount
            ? `${priceSummary.ownedPaintCount} déjà possédée${priceSummary.ownedPaintCount === 1 ? "" : "s"}, exclue${priceSummary.ownedPaintCount === 1 ? "" : "s"} du total.`
            : "",
        ]
          .filter(Boolean)
          .join(" ");
    total.setAttribute("aria-label", totalDescription);
    total.title = totalDescription;
    item.append(label, total);
    themeList.append(item);
  }
}

function renderNotice(container = workspace) {
  if (demo) {
    container.append(element("p", "demo-note", "Mode démo · Prix fictifs · Les liens d’achat ouvrent les boutiques."));
  }
  if (state.dataError) {
    const alert = element("p", "storage-alert error", state.dataError);
    container.append(alert);
  }
  if (state.collectionError) {
    container.append(element("p", "storage-alert error", state.collectionError));
  } else if (state.collectionPersistenceError) {
    container.append(element("p", "storage-alert error", state.collectionPersistenceError));
  }
  if (state.persistenceError) {
    container.append(element("p", "storage-alert error", state.persistenceError));
  }
  if (state.notice) {
    container.append(element("p", "page-alert", state.notice));
  }
}

function renderPalette(list) {
  const palette = element("span", "list-palette");
  palette.setAttribute("aria-hidden", "true");
  for (const paint of list.paints.slice(0, 8)) {
    const swatch = element("span");
    const color = getPaintColorDetails(paint).hex;
    if (color) swatch.style.backgroundColor = color;
    else swatch.className = "unmatched";
    palette.append(swatch);
  }
  return palette;
}

function renderListOverview() {
  renderNotice();
  if (!state.lists.length) {
    renderEmptyWorkspace();
    return;
  }

  const heading = element("header", "studio-heading");
  const count = state.lists.length;
  const owned = state.collection.filter((paint) => paint.status === "owned").length;
  heading.append(
    element("h1", "", "Mes listes"),
    element("p", "", [
      count === 1 ? "1 thème" : `${count} thèmes`,
      state.collectionError ? "" : `${owned} pot${owned === 1 ? "" : "s"} en réserve`,
    ].filter(Boolean).join("  ·  ")),
    button("Nouvelle liste", "create-list"),
  );
  workspace.append(heading);

  const grid = element("div", "list-overview");
  for (const list of state.lists) {
    const { total, missingPaintCount } = getListPriceSummary(list, state.collection);
    const card = button("", "select-list", "list-card", { "data-list-id": list.id });
    const count = list.paints.length;
    const detail = [count ? `${count} peinture${count > 1 ? "s" : ""}` : "Liste vide"];
    if (missingPaintCount) detail.push(`${missingPaintCount} sans prix`);
    if (state.collectionError) detail.push("Total non ajusté à la collection");
    const footer = element("span", "list-card-footer");
    footer.append(element("span", "list-card-total", formatPrice(total)));
    if (missingPaintCount) footer.append(element("span", "partial-label", "Total partiel"));
    footer.append(svgIcon("arrow"));
    card.append(
      renderPalette(list),
      element("strong", "list-card-title", list.name),
      element("span", "list-card-detail", detail.join(" · ")),
      footer,
    );
    grid.append(card);
  }
  workspace.append(grid);
}

function renderEmptyWorkspace() {
  const content = element("section", "empty-workspace");
  const copy = element("div", "empty-copy");
  copy.append(element("h1", "", "Tes listes de peinture"));
  copy.append(
    element(
      "p",
      "",
      "Regroupe les peintures exactes d’un tutoriel sous un thème, puis vérifie leurs offres dans les boutiques.",
    ),
  );
  copy.append(button("Créer une première liste", "create-list"));
  copy.append(
    element(
      "p",
      "local-explainer",
      "Ajoute un nom de thème, un lien Patreon si tu en as un, puis le nom exact et la marque de chaque peinture.",
    ),
  );

  const sequence = element("div", "task-sequence");
  for (const [number, title, detail] of [
    ["01", "Créer un thème", "NMM Or, armure bleue…"],
    ["02", "Ajouter les peintures", "Nom et marque, code si connu"],
    ["03", "Vérifier les offres", "Boutique, prix en euros et date"],
  ]) {
    const step = element("div", "task-step");
    step.append(element("b", "", number));
    const label = element("span", "", title);
    label.append(element("small", "", detail));
    step.append(label);
    sequence.append(step);
  }

  content.append(copy, sequence);
  workspace.append(content);
}

function openCreateDialog(form) {
  const dialog = element("dialog", "paint-dialog");
  const titleId = `${form.dataset.form}-title`;
  form.querySelector("h2").id = titleId;
  dialog.setAttribute("aria-labelledby", titleId);
  // An edit form with the same field names can remain behind the dialog.
  for (const label of form.querySelectorAll("label[for]")) {
    const field = label.control;
    if (!field) continue;
    field.id = `${form.dataset.form}-${field.name}`;
    label.htmlFor = field.id;
  }
  dialog.addEventListener("close", () => dialog.remove(), { once: true });
  dialog.append(form);
  document.body.append(dialog);
  dialog.showModal();
}

function renderListForm(formType, list = currentList()) {
  const isEdit = formType === "edit-list";
  const form = element("form", "form-panel");
  form.dataset.form = formType;
  form.append(
    element("h2", "", isEdit ? "Modifier le thème" : "Créer une liste"),
    element(
      "p",
      "form-intro",
      "Un thème peut être une technique, une zone de la figurine ou un tutoriel.",
    ),
  );

  const fields = element("div", "form-grid");
  fields.append(
    makeField("Nom du thème", "name", isEdit ? list.name : "", {
      full: !isEdit,
      required: true,
      placeholder: "Ex. NMM Or",
    }),
  );
  fields.append(
    makeField(
      "Lien Patreon du tutoriel (facultatif)",
      "tutorialUrl",
      isEdit ? list.tutorialUrl : "",
      {
        type: "url",
        full: true,
        placeholder: "https://www.patreon.com/…",
        hint: "Le lien doit provenir de patreon.com.",
      },
    ),
  );
  form.append(fields);

  const actions = element("div", "form-actions");
  const submit = element("button", "button", isEdit ? "Enregistrer" : "Créer la liste");
  submit.type = "submit";
  actions.append(submit, button("Annuler", isEdit ? "cancel-form" : "cancel-create", "button secondary"));

  if (isEdit) {
    const danger = button("Supprimer le thème", "delete-list", "button danger");
    danger.classList.add("danger-slot");
    actions.append(danger);
  }

  form.append(actions);
  return form;
}

function renderPaintForm(formType, list = currentList()) {
  const editing = formType === "edit-paint";
  const collectionForm = formType === "create-collection-paint";
  const paint = editing ? list.paints.find((item) => item.id === state.form.paintId) : null;
  if (editing && !paint) return null;

  const form = element("form", "form-panel");
  form.dataset.form = formType;
  form.append(
    element(
      "h2",
      "",
      editing
        ? "Modifier la peinture"
        : collectionForm
          ? "Ajouter à ma collection"
          : "Ajouter une peinture",
    ),
    element(
      "p",
      "form-intro",
      "Le nom exact et la marque sont requis. Ajoute la référence si tu la connais.",
    ),
  );

  const fields = element("div", "form-grid");
  const nameField = makeField(
    "Nom exact",
    "name",
    paint?.name?.toLocaleLowerCase("fr") ?? "",
    {
      required: true,
      placeholder: "Nom indiqué par le créateur",
    },
  );
  enforceLowercase(nameField.querySelector("input"));
  fields.append(nameField);

  const brandChoices = paint && !PAINT_BRANDS.includes(paint.brand)
    ? [paint.brand, ...PAINT_BRANDS]
    : PAINT_BRANDS;
  fields.append(
    makeSelectField(
      "Marque",
      "brand",
      paint?.brand ?? "",
      brandChoices.map((brand) => [brand, brand]),
      { required: true, placeholder: "Choisir une marque" },
    ),
  );
  fields.append(
    makeField("Référence (facultative)", "reference", paint?.reference ?? "", {
      placeholder: "Code sur le pot ou dans le tutoriel",
    }),
  );
  fields.append(
    makeField("Étape ou note (facultatif)", "note", paint?.note ?? "", {
      placeholder: "Base, ombre, éclaircie…",
    }),
  );
  form.append(fields);

  const actions = element("div", "form-actions");
  const submit = element(
    "button",
    "button",
    editing
      ? "Enregistrer"
      : collectionForm
        ? "Ajouter à la collection"
        : "Ajouter à la séquence",
  );
  submit.type = "submit";
  const cancel = formType === "create-paint" ? "cancel-create" : "cancel-form";
  actions.append(submit, button("Annuler", cancel, "button secondary"));

  if (editing) {
    const danger = button("Supprimer la peinture", "delete-paint", "button danger");
    danger.classList.add("danger-slot");
    actions.append(danger);
  }

  form.append(actions);
  return form;
}

function renderManualOfferForm(paint = searchedPaint()) {
  if (!paint) return null;

  const form = element("form", "form-panel");
  form.dataset.form = "manual-offer";
  form.dataset.source = state.search?.source ?? "list";
  form.append(
    element("h2", "", "Saisir un prix manuellement"),
    element(
      "p",
      "form-intro",
      "Aucune offre avec prix n’a été détectée. Saisis le prix observé et la fiche produit ; 0 € est accepté.",
    ),
  );

  const fields = element("div", "form-grid");
  fields.append(
    makeSelectField(
      "Boutique",
      "storeId",
      "amazon",
      [
        ["amazon", "Amazon France"],
        ["antretemps", "L’Antre Temps"],
        ["myhobby", "My Hobby Place"],
        ["philibert", "Philibert"],
      ],
      { required: true },
    ),
  );
  fields.append(
    makeField("Prix observé (€)", "price", "0", {
      type: "number",
      required: true,
      min: 0,
      step: 0.01,
    }),
  );
  fields.append(
    makeField("Lien de la fiche produit", "url", "", {
      type: "url",
      required: true,
      full: true,
      placeholder: "https://…",
      hint: "Le lien doit pointer vers la boutique sélectionnée.",
    }),
  );
  form.append(fields);

  const actions = element("div", "form-actions");
  const submit = element("button", "button", "Enregistrer le prix");
  submit.type = "submit";
  actions.append(submit);
  form.append(actions);
  return form;
}

function renderSequence(list) {
  const section = element("section", "sequence-panel");
  const heading = element("div", "panel-heading");
  const headingText = element("div");
  headingText.append(element("h2", "", "Peintures"));
  headingText.append(
    element(
      "p",
      "",
      `${list.paints.length} peinture${list.paints.length === 1 ? "" : "s"} dans cette séquence`,
    ),
  );
  heading.append(headingText);
  heading.append(button("Ajouter une peinture", "create-paint", "button"));
  section.append(heading);
  section.append(
    element(
      "p",
      "sequence-direction",
      "Ordre du tutoriel : départ en bas, progression vers le haut.",
    ),
  );

  if (!list.paints.length) {
    const empty = element("div", "sequence-empty");
    empty.append(element("span", "empty-step", "01"));
    const copy = element("div", "sequence-empty-copy");
    copy.append(element("p", "", "La première étape de ton tutoriel prendra place ici."));
    copy.append(button("Ajouter la première peinture", "create-paint", "inline-link"));
    empty.append(copy);
    section.append(empty);
    return section;
  }

  const sequence = element("ol", "paint-sequence");
  sequence.setAttribute(
    "aria-label",
    "Peintures dans l’ordre du tutoriel, de la première étape en bas vers la finition en haut",
  );

  list.paints.forEach((paint, index) => {
    const row = element("li", "sequence-row");
    row.tabIndex = -1;
    row.dataset.paintRowId = paint.id;
    row.setAttribute("aria-label", `${paint.name}, ${paint.brand}, étape ${index + 1}`);
    const heading = element("div", "paint-heading");
    const marker = element("span", "staff-node", String(index + 1).padStart(2, "0"));
    marker.setAttribute("aria-label", `Étape ${index + 1}`);
    const title = element("div", "paint-title-block");
    const sample = element("div", "step-sample");
    sample.append(renderPaintSwatch(paint), marker);
    const paintName = element("p", "paint-name", paint.name);
    title.append(paintName);
    const meta = element("div", "paint-meta");
    meta.append(element("span", "", paint.brand));
    if (paint.reference) meta.append(element("span", "paint-reference", paint.reference));
    if (paint.note) meta.append(element("span", "", paint.note));
    title.append(meta);
    const presence = renderPaintPresence(paint, list);
    if (presence) title.append(presence);
    title.append(renderPaintInventory(paint, list));
    heading.append(sample, title);

    const isOwned = isPaintOwned(paint, state.collection);
    if (paint.offers.length) {
      const offers = element("ul", "paint-saved-offers");
      offers.setAttribute("aria-label", `Prix enregistrés pour ${paint.name}`);
      for (const offer of paint.offers) {
        const offerRow = element("li", "paint-saved-offer");
        const details = element("div", "paint-saved-offer-copy");
        const summary = element("div", "paint-saved-offer-summary");
        summary.append(
          element("strong", "paint-saved-price", formatPrice(offer.price)),
          element("span", "paint-saved-store", offer.storeName),
        );
        details.append(summary);

        const provenance = offer.source === "manual" ? "Saisi manuellement" : "Relevé en ligne";
        details.append(
          element(
            "p",
            "paint-saved-detail",
            `${provenance} · ${formatDate(offer.checkedAt)}`,
          ),
        );
        if (isOwned) {
          details.append(
            element("p", "paint-saved-detail inventory-exclusion", "Exclue du total : déjà dans la collection."),
          );
        }
        const actions = element("div", "paint-offer-actions");
        actions.append(
          iconLink(
            `Acheter ${paint.name} chez ${offer.storeName} à ${formatPrice(offer.price)}`,
            offer.url,
            "external",
            "icon-button paint-buy",
          ),
        );
        actions.append(
          iconButton(
            `Retirer l’offre ${offer.storeName} pour ${paint.name}`,
            "remove-offer",
            "trash",
            {
              "data-paint-id": paint.id,
              "data-offer-id": offer.id,
            },
            "icon-button icon-button-danger",
          ),
        );
        offerRow.append(details, actions);
        offers.append(offerRow);
      }
      row.append(offers);
    }

    const actions = element("div", "paint-actions");
    actions.append(
      iconButton(`Voir les alternatives à ${paint.name}`, "find-paint-alternatives", "swap", {
        "data-paint-id": paint.id,
      }),
    );
    actions.append(
      iconButton(`Rechercher les offres pour ${paint.name}`, "search-paint", "search", {
        "data-paint-id": paint.id,
      }),
    );
    actions.append(
      iconButton(`Modifier ${paint.name}`, "edit-paint", "edit", {
        "data-paint-id": paint.id,
      }),
    );
    const cardHeading = element("div", "paint-card-heading");
    const expand = element("button", "row-expand");
    expand.type = "button";
    const cents = paint.offers.reduce((sum, offer) => sum + Math.round(offer.price * 100), 0);
    const summary = isOwned ? "En réserve" : paint.offers.length ? formatPrice(cents / 100) : "Sans prix";
    expand.append(element("span", isOwned ? "in-stock" : "", summary), svgIcon("down"));
    expand.setAttribute("aria-label", `${paint.name} · ${summary} · Offres et actions`);
    expand.setAttribute("aria-expanded", String(state.expandedPaints.has(paint.id)));
    expand.onclick = () => {
      const open = !state.expandedPaints.has(paint.id);
      if (open) state.expandedPaints.add(paint.id);
      else state.expandedPaints.delete(paint.id);
      expand.setAttribute("aria-expanded", String(open));
    };
    cardHeading.append(heading, expand, actions);
    row.prepend(cardHeading);
    sequence.append(row);
  });

  section.append(sequence);
  return section;
}

function renderPaintSwatch(paint, source = "list") {
  const catalogColor = findPaintColor(paint);
  const customColor = paint.customColor ?? "";
  const hex = customColor || catalogColor?.hex || "";
  const swatch = element("span", `paint-swatch${hex ? "" : " paint-swatch-unknown"}`);

  if (hex) swatch.style.backgroundColor = hex;
  if (!customColor && catalogColor) {
    swatch.setAttribute("role", "img");
    swatch.setAttribute("aria-label", `Nuance approximative : ${catalogColor.name}, ${hex}`);
    swatch.title = `Nuance approximative ${hex}`;
    return swatch;
  }

  swatch.setAttribute("aria-hidden", "true");
  const control = element("span", "paint-swatch-control");
  const picker = document.createElement("input");
  picker.type = "color";
  picker.className = "paint-swatch-picker";
  picker.value = hex || "#78818f";
  picker.dataset.paintColorPicker = "true";
  picker.dataset.paintId = paint.id;
  picker.dataset.paintSource = source;
  picker.setAttribute(
    "aria-label",
    customColor ? `Modifier la couleur de ${paint.name}` : `Choisir une couleur pour ${paint.name}`,
  );
  picker.title = customColor
    ? `Modifier la couleur de ${paint.name}`
    : `Choisir une couleur pour ${paint.name}`;
  control.append(picker, swatch);
  return control;
}

function renderPaintPresence(paint, list) {
  const matches = findPaintListMatches(paint, state.lists, list.id);
  if (!matches.length) return null;

  const presence = element("div", "paint-presence");
  presence.setAttribute("aria-label", `Listes contenant aussi ${paint.name}`);
  for (const match of matches) {
    const label = match.isCurrent
      ? "Déjà dans cette liste"
      : `Présente dans « ${match.listName} »`;
    const description = match.isCurrent
      ? `Afficher l’autre occurrence de ${paint.name} dans ${match.listName}`
      : `Ouvrir ${match.listName}, où ${paint.name} est aussi présente`;
    presence.append(
      button(label, "open-paint-list", "paint-presence-badge", {
        "aria-label": description,
        title: description,
        "data-list-id": match.listId,
        "data-paint-id": match.targetPaintId,
      }),
    );
  }
  return presence;
}

function renderPaintInventory(paint, list) {
  const inventory = element("div", "paint-inventory");
  const collectionPaint = findCollectionPaint(paint, state.collection);
  const isOwned = collectionPaint?.status === "owned";
  const isEmpty = collectionPaint?.status === "empty";

  if (state.collectionError) {
    inventory.append(element("span", "inventory-status error", "Collection indisponible"));
    inventory.append(
      button("État inconnu", "mark-owned", "button secondary inventory-action", {
        disabled: true,
      }),
    );
    return inventory;
  }

  if (isOwned) {
    inventory.append(
      element("span", "inventory-status owned", "Déjà possédée · exclue du total"),
    );
    inventory.append(
      button("Déjà achetée", "mark-owned", "button secondary inventory-action", {
        disabled: true,
      }),
    );
    return inventory;
  }

  if (isEmpty) inventory.append(element("span", "inventory-status empty", "Pot vide · prix compté"));
  inventory.append(
    button("Marquer achetée", "mark-owned", "button secondary inventory-action", {
      "data-list-id": list.id,
      "data-paint-id": paint.id,
    }),
  );
  return inventory;
}

function renderSearchResults(paint) {
  const search = state.search;
  if (!search || search.paintId !== paint.id) return null;

  const wrapper = element("div");
  if (search.loading) {
    wrapper.append(element("p", "loading-row", "Recherche des offres autorisées…"));
    return wrapper;
  }

  if (search.error) {
    wrapper.append(element("p", "page-alert error", search.error));
    return wrapper;
  }

  if (!search.result) return wrapper;

  const resultList = element("ul", "shop-results");
  for (const store of search.result.stores) {
    const item = element("li", "store-result");
    const heading = element("div", "store-heading");
    heading.append(element("strong", "", store.name));
    heading.append(
      element("span", `store-status ${store.status}`, store.statusLabel),
    );
    item.append(heading);
    item.append(element("p", "store-message", store.message));

    if (store.offers.length) {
      const offers = element("ul", "offer-list");
      for (const offer of store.offers) {
        const row = element("li", "saved-offer");
        if (offer.imageUrl) {
          const preview = externalLink("", offer.url, "product-preview");
          const image = element("img", "", "");
          image.src = offer.imageUrl;
          image.alt = `Aperçu de ${offer.title}`;
          image.loading = "lazy";
          image.referrerPolicy = "no-referrer";
          image.addEventListener("error", () => {
            preview.replaceChildren(element("span", "", "Aperçu indisponible"));
            preview.classList.add("product-preview-empty");
          });
          preview.append(image);
          row.append(preview);
        } else {
          row.append(
            element("div", "product-preview product-preview-empty", "Aperçu indisponible"),
          );
        }

        const content = element("div", "saved-offer-content");
        content.append(element("strong", "saved-offer-title", offer.title));
        content.append(
          element(
            "span",
            "offer-price",
            offer.price === null ? "Prix non détecté" : formatPrice(offer.price),
          ),
        );
        if (offer.availability) {
          content.append(element("p", "offer-detail", offer.availability));
        }

        const actions = element("div", "offer-actions");
        actions.append(externalLink("Ouvrir chez le marchand ↗", offer.url));
        if (offer.price !== null) {
          actions.append(
            button("Choisir cette offre", "save-offer", "button subtle offer-select", {
              "data-paint-id": paint.id,
              "data-store-id": store.id,
              "data-title": offer.title,
              "data-url": offer.url,
              "data-price": String(offer.price),
              "data-availability": offer.availability,
            }),
          );
        }
        content.append(actions);
        row.append(content);
        offers.append(row);
      }
      item.append(offers);
    }

    const storeActions = element("div", "store-actions");
    storeActions.append(externalLink("Rechercher sur le site ↗", store.searchUrl));
    item.append(storeActions);
    resultList.append(item);
  }

  wrapper.append(resultList);
  wrapper.append(
    element(
      "p",
      "search-note",
      `Résultats affichés après une recherche manuelle · ${formatDate(search.result.checkedAt)}. Vérifie toujours la fiche avant l’achat.`,
    ),
  );
  return wrapper;
}

function searchedPaint() {
  const search = state.search;
  if (!search) return null;
  if (search.source === "collection") {
    return state.collection.find((item) => item.id === search.paintId) ?? null;
  }
  const list = state.lists.find((item) => item.id === search.listId);
  return list?.paints.find((item) => item.id === search.paintId) ?? null;
}

function isPaintAlternativeRecord(value) {
  return Boolean(
    value &&
      typeof value.id === "string" &&
      typeof value.brand === "string" &&
      typeof value.reference === "string" &&
      typeof value.range === "string" &&
      typeof value.name === "string" &&
      /^#[\da-f]{6}$/i.test(value.hex) &&
      Array.isArray(value.lab) &&
      value.lab.length === 3 &&
      value.lab.every(Number.isFinite),
  );
}

function loadPaintAlternativesCatalog() {
  if (!paintAlternativesCatalogPromise) {
    paintAlternativesCatalogPromise = fetch("/paint-equivalents.json")
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json();
      })
      .then((catalog) => {
        if (!Array.isArray(catalog) || !catalog.every(isPaintAlternativeRecord)) {
          throw new TypeError("Le format de la base de couleurs n’est pas reconnu.");
        }
        return catalog;
      })
      .catch((error) => {
        paintAlternativesCatalogPromise = null;
        throw error;
      });
  }
  return paintAlternativesCatalogPromise;
}

function openPaintAlternatives(paintId) {
  const list = currentList();
  const paint = list?.paints.find((item) => item.id === paintId);
  if (!list || !paint) return;

  const requestId = makeId();
  state.alternatives = {
    listId: list.id,
    paintId,
    requestId,
    loading: true,
    error: "",
    hasSourceColor: false,
    candidates: [],
  };
  state.form = null;
  state.search = null;
  state.notice = "";
  render();

  loadPaintAlternativesCatalog()
    .then((catalog) => {
      if (state.alternatives?.requestId !== requestId) return;
      const current = state.lists
        .find((item) => item.id === list.id)
        ?.paints.find((item) => item.id === paintId);
      if (!current) {
        state.alternatives = null;
        render();
        return;
      }

      const result = findPaintAlternatives(current, catalog);
      state.alternatives = {
        listId: list.id,
        paintId,
        requestId,
        loading: false,
        error: "",
        hasSourceColor: result.hasSourceColor,
        candidates: result.alternatives,
      };
      render();
    })
    .catch((error) => {
      if (state.alternatives?.requestId !== requestId) return;
      state.alternatives = {
        ...state.alternatives,
        loading: false,
        error: `Impossible de charger les alternatives : ${error.message}`,
      };
      render();
    });
}

function closePaintAlternatives() {
  const paintId = state.alternatives?.paintId;
  state.alternatives = null;
  render();
  if (paintId) focusPaintAction("find-paint-alternatives", paintId);
}

function formatColorDistance(distance) {
  return new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 }).format(distance);
}

function renderPaintAlternativeCard(candidate, sourcePaint, list) {
  const collectionPaint = state.collectionError
    ? null
    : findCollectionPaint(candidate, state.collection);
  const isOwned = collectionPaint?.status === "owned";
  const isEmpty = collectionPaint?.status === "empty";
  const inventoryUnknown = Boolean(state.collectionError);
  const otherListNames = findPaintListMatches(candidate, state.lists, list.id)
    .filter((match) => !match.isCurrent)
    .map((match) => match.listName);
  const statuses = [];
  if (isOwned) statuses.push("déjà en réserve");
  if (isEmpty) statuses.push("pot vide dans la collection");
  if (inventoryUnknown) statuses.push("état de la collection indisponible");
  if (otherListNames.length) statuses.push(`présente dans ${otherListNames.join(", ")}`);

  const card = document.createElement("button");
  card.type = "button";
  card.className = "paint-alternative-card";
  card.dataset.action = "select-paint-alternative";
  card.dataset.alternativeId = candidate.id;
  card.dataset.owned = String(isOwned);
  card.dataset.inOtherList = String(otherListNames.length > 0);
  const accessibleLabel = [
    `Remplacer ${sourcePaint.name} par ${candidate.name}`,
    `${candidate.brand}, gamme ${candidate.range}`,
    `écart couleur ${formatColorDistance(candidate.distance)}`,
  ].join(", ");
  card.setAttribute(
    "aria-label",
    statuses.length ? `${accessibleLabel}. ${statuses.join(". ")}.` : accessibleLabel,
  );

  const swatch = element("span", "paint-alternative-swatch");
  swatch.style.backgroundColor = candidate.hex;
  swatch.setAttribute("aria-hidden", "true");
  const copy = element("span", "paint-alternative-copy");
  copy.append(element("strong", "paint-alternative-name", candidate.name));
  const details = element("span", "paint-alternative-details");
  details.append(element("span", "", candidate.brand));
  details.append(element("span", "", candidate.range));
  if (candidate.reference) details.append(element("span", "", candidate.reference));
  copy.append(details);

  const side = element("span", "paint-alternative-side");
  side.append(
    element(
      "span",
      "paint-alternative-distance",
      `ΔE ${formatColorDistance(candidate.distance)}`,
    ),
  );
  if (isOwned) {
    side.append(element("span", "alternative-status owned", "En réserve"));
  }
  if (isEmpty) {
    side.append(element("span", "alternative-status empty", "Pot vide"));
  }
  if (inventoryUnknown) {
    side.append(element("span", "alternative-status empty", "Réserve inconnue"));
  }
  if (otherListNames.length) {
    side.append(
      element(
        "span",
        "alternative-status in-other-list",
        `Autre liste${otherListNames.length === 1 ? "" : "s"} : ${otherListNames.join(", ")}`,
      ),
    );
  }

  card.append(swatch, copy, side);
  return card;
}

function renderPaintAlternativesDialog() {
  const selection = state.alternatives;
  if (!selection) return null;
  const list = state.lists.find((item) => item.id === selection.listId);
  const paint = list?.paints.find((item) => item.id === selection.paintId);
  if (!list || !paint) return null;

  const dialog = document.createElement("dialog");
  dialog.className = "paint-alternatives-dialog";
  dialog.setAttribute("aria-labelledby", "paint-alternatives-title");
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    closePaintAlternatives();
  });

  const header = element("div", "paint-alternatives-header");
  const titleGroup = element("div");
  const title = element("h2", "", `Alternatives à ${paint.name}`);
  title.id = "paint-alternatives-title";
  titleGroup.append(title);
  titleGroup.append(
    element(
      "p",
      "",
      `${paint.brand}${paint.reference ? ` · ${paint.reference}` : ""}`,
    ),
  );
  header.append(titleGroup, button("Fermer", "close-paint-alternatives", "button secondary"));
  dialog.append(header);

  const introduction = element(
    "p",
    "paint-alternatives-intro",
    [
      "Suggestions approximatives classées par écart de couleur. La meilleure correspondance de chaque gamme est affichée ;",
      "un écart plus faible indique une teinte plus proche, pas une équivalence garantie.",
      "Seules les peintures avec un ΔE de 10 ou moins sont affichées.",
      "Le type de produit (lavis, métal, vernis…) et l’opacité ne sont pas pris en compte.",
    ].join(" "),
  );
  dialog.append(introduction);

  const notice = element("p", "paint-alternatives-replacement-note");
  notice.append(
    document.createTextNode(
      "Choisir une peinture la remplacera dans cette liste en conservant l’étape ou la note. Les offres enregistrées seront retirées et la pastille adoptera la nuance estimée de la correspondance. ",
    ),
  );
  const licenseLink = element("a", "", "Données et licence");
  licenseLink.href = "/paint-equivalents-license.txt";
  licenseLink.target = "_blank";
  licenseLink.rel = "noopener noreferrer";
  notice.append(licenseLink);
  dialog.append(notice);

  const legend = element("div", "paint-alternatives-legend");
  legend.append(element("span", "alternative-status owned", "En réserve"));
  legend.append(element("span", "alternative-status in-other-list", "Dans une autre liste"));
  if (state.collectionError) {
    legend.append(element("span", "alternative-status empty", "Réserve inconnue"));
  }
  dialog.append(legend);

  if (selection.loading) {
    const loading = element("p", "loading-row", "Chargement des peintures alternatives…");
    loading.setAttribute("role", "status");
    dialog.append(loading);
    return dialog;
  }

  if (selection.error) {
    const error = element("p", "page-alert error", selection.error);
    error.setAttribute("role", "alert");
    dialog.append(error, button("Réessayer", "retry-paint-alternatives", "button"));
    return dialog;
  }

  if (!selection.hasSourceColor) {
    dialog.append(
      element(
        "p",
        "paint-alternatives-empty",
        "Aucune nuance connue pour cette peinture. Ajoute une couleur personnalisée à sa fiche pour rechercher des teintes proches.",
      ),
    );
    return dialog;
  }

  if (!selection.candidates.length) {
    dialog.append(
      element("p", "paint-alternatives-empty", "Aucune alternative disponible dans les autres marques."),
    );
    return dialog;
  }

  const groups = new Map();
  for (const candidate of selection.candidates) {
    if (!groups.has(candidate.brand)) groups.set(candidate.brand, []);
    groups.get(candidate.brand).push(candidate);
  }

  const results = element("div", "paint-alternatives-results");
  for (const brand of [...groups.keys()].sort((left, right) => left.localeCompare(right, "fr"))) {
    const section = element("section", "paint-alternative-brand");
    section.append(element("h3", "", brand));
    const cards = element("div", "paint-alternative-grid");
    for (const candidate of groups.get(brand)) {
      cards.append(renderPaintAlternativeCard(candidate, paint, list));
    }
    section.append(cards);
    results.append(section);
  }
  dialog.append(results);
  return dialog;
}

function renderOffersDialog() {
  const search = state.search;
  const paint = searchedPaint();
  if (!paint) return null;

  const dialog = document.createElement("dialog");
  dialog.className = "offer-dialog";
  dialog.setAttribute("aria-labelledby", "offer-dialog-title");
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    if (state.search?.paintId !== paint.id) return;
    state.search = null;
    render();
  });

  const header = element("div", "offer-dialog-header");
  const heading = element("div");
  const title = element("h2", "", `Offres pour ${paint.name}`);
  title.id = "offer-dialog-title";
  heading.append(
    title,
    element("p", "", `${paint.brand}${paint.reference ? ` · ${paint.reference}` : ""}`),
  );
  header.append(heading, button("Fermer", "close-offers", "button secondary"));
  dialog.append(header);
  dialog.append(
    element(
      "p",
      "offer-dialog-intro",
      search.source === "collection"
        ? "Choisis une offre de référence pour cette peinture. Ce prix ne sera pas compté dans les listes d’achat tant qu’elle reste possédée."
        : "Choisis l’offre à retenir pour cette peinture. Elle remplacera le prix précédemment choisi.",
    ),
  );
  if (
    search.source === "list" &&
    !state.collectionError &&
    isPaintOwned(paint, state.collection)
  ) {
    dialog.append(
      element(
        "p",
        "inventory-match-notice",
        "Cette peinture est déjà dans ta collection. Son prix restera exclu du total d’achat.",
      ),
    );
  }

  const results = renderSearchResults(paint);
  if (results) dialog.append(results);

  const hasPricedOffers = search.result?.stores.some((store) =>
    store.offers.some((offer) => offer.price !== null),
  ) ?? false;
  if (!search.loading && !hasPricedOffers) {
    dialog.append(
      element(
        "p",
        "offer-dialog-fallback",
        search.error
          ? "La recherche en ligne n’a pas abouti. Tu peux saisir un prix manuellement."
          : "Aucune offre avec prix n’a été détectée. Tu peux saisir le prix manuellement.",
      ),
    );
    const form = renderManualOfferForm(paint);
    if (form) dialog.append(form);
  }

  return dialog;
}

function renderCollectionAddDialog() {
  const dialog = document.createElement("dialog");
  dialog.className = "paint-dialog";
  dialog.setAttribute("aria-labelledby", "collection-add-title");
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    state.form = null;
    render();
  });

  const form = renderPaintForm("create-collection-paint", null);
  form.querySelector("h2").id = "collection-add-title";
  dialog.append(form);
  return dialog;
}

function getCollectionCategory(paint) {
  const label = paint.note.trim();
  const normalized = label.normalize("NFC").toLocaleLowerCase("fr-FR").replace(/\s+/g, " ");
  return {
    key: normalized ? `note:${normalized}` : "regular",
    label: label || "Couleurs classiques",
  };
}

const familySwatches = {
  Rouges: "#dc4545", Oranges: "#f28a39", Jaunes: "#f6cf45", Verts: "#4ca567",
  Turquoises: "#42beb8", Bleus: "#4686df", Violets: "#9560cf", Roses: "#e477a9",
  Marrons: "#996042", Noirs: "#17181c", Gris: "#92969e", Blancs: "#fafafa",
};

function renderCollectionFilter(labelText, name, value, allLabel, options) {
  const wrapper = element("div", "field collection-filter");
  const label = element("label", "", labelText);
  const select = document.createElement("select");
  select.id = `collection-filter-${name}`;
  select.dataset.collectionFilter = name;
  label.htmlFor = select.id;
  select.append(new Option(allLabel, ""));
  for (const option of options) {
    const item = new Option(option.label, option.value);
    if (option.hex) item.dataset.color = option.hex;
    select.append(item);
  }
  select.value = value;
  wrapper.append(label, dropdown(select, label));
  return wrapper;
}

function renderCollectionResults(results) {
  results.replaceChildren();
  results.scrollTop = 0;
  if (state.persistenceError || state.collectionPersistenceError || state.notice) {
    renderNotice(results);
  }
  const query = state.collectionSearch.trim().toLocaleLowerCase("fr-FR");
  const entries = state.collection
    .filter((paint) => paint.status === state.collectionTab)
    .map((paint) => ({
      paint,
      category: getCollectionCategory(paint),
      color: getPaintColorDetails(paint),
    }));
  const paints = entries
    .filter(({ paint, category, color }) =>
      [paint.name, paint.brand, paint.reference, paint.note, color.family]
        .join(" ")
        .toLocaleLowerCase("fr-FR")
        .includes(query),
    )
    .filter(({ paint }) => !state.collectionBrand || paint.brand === state.collectionBrand)
    .filter(({ category }) => !state.collectionCategory || category.key === state.collectionCategory)
    .filter(({ color }) => !state.collectionColorFamily || color.family === state.collectionColorFamily);

  results.append(
    element(
      "p",
      "collection-count",
      `${paints.length} peinture${paints.length === 1 ? "" : "s"}`,
    ),
  );
  if (!paints.length) {
    const empty = element(
      "div",
      "collection-empty",
      entries.length
        ? "Aucune peinture ne correspond à ces filtres."
        : state.collectionTab === "empty"
          ? "Aucun pot vide pour le moment."
          : "Aucune peinture en réserve. Ajoute une peinture ou marque-la comme achetée depuis une liste.",
    );
    results.append(empty);
    return;
  }

  const categories = new Map();
  for (const entry of paints) {
    if (!categories.has(entry.category.key)) {
      categories.set(entry.category.key, {
        ...entry.category,
        families: new Map(),
      });
    }
    const category = categories.get(entry.category.key);
    if (!category.families.has(entry.color.family)) {
      category.families.set(entry.color.family, {
        label: entry.color.family,
        order: entry.color.familyOrder,
        paints: [],
      });
    }
    category.families.get(entry.color.family).paints.push(entry);
  }

  const categorySections = element("div", "collection-color-categories");
  const sortedCategories = [...categories.values()].sort((left, right) => {
    if (left.key === "regular") return -1;
    if (right.key === "regular") return 1;
    return left.label.localeCompare(right.label, "fr-FR");
  });
  for (const category of sortedCategories) {
    const categorySection = element("details", "collection-color-category");
    categorySection.open = !state.collapsedCategories.has(category.key);
    categorySection.addEventListener("toggle", () => {
      if (!categorySection.isConnected) return;
      if (categorySection.open) state.collapsedCategories.delete(category.key);
      else state.collapsedCategories.add(category.key);
    });
    const families = [...category.families.values()].sort((left, right) => left.order - right.order);
    const count = families.reduce((total, family) => total + family.paints.length, 0);
    const header = element("summary", "collection-category-header");
    header.append(
      element("h2", "collection-category-title", category.label),
      element("span", "collection-category-count", `${count} pot${count > 1 ? "s" : ""}`),
    );
    categorySection.append(header);
    const familyGrid = element("div", "collection-families");
    for (const family of families) {
      const familySection = element("section", "collection-color-family");
      familySection.style.setProperty("--pots", family.paints.length);
      familySection.append(element("h3", "collection-family-title", family.label));
      const list = element("ul", "collection-list");
      for (const entry of family.paints.sort((left, right) =>
        comparePaintColors(left.paint, right.paint),
      )) {
        const { paint, color } = entry;
        const row = element("li", "collection-row");
        const preview = element(
          "div",
          `collection-color-preview${color.hex ? "" : " collection-color-preview-unknown"}`,
        );
        if (color.hex) {
          preview.style.backgroundColor = color.hex;
          preview.append(element("span", "color-code", color.hex.toUpperCase()));
        }
        preview.setAttribute("role", "img");
        preview.setAttribute(
          "aria-label",
          color.hex ? `Nuance ${color.hex}` : "Nuance non répertoriée",
        );
        row.append(preview);

        const content = element("div", "collection-card-content");
        const heading = element("div", "collection-card-heading");
        const title = element("div", "collection-title");
        const name = element("p", "paint-name");
        name.append(document.createTextNode(paint.name), renderPaintSwatch(paint, "collection"));
        title.append(name);

        const meta = element("div", "paint-meta");
        meta.append(element("span", "", paint.brand));
        if (paint.reference) meta.append(element("span", "paint-reference", paint.reference));
        title.append(meta);

        const status = paint.status === "owned" ? "En réserve" : "Pot vide";
        const stateLabel = element("span", `inventory-status ${paint.status}`, status);
        heading.append(title, stateLabel);
        content.append(heading);

        const offer = paint.offers[0];
        const offerDetails = element("div", "collection-offer");
        offerDetails.append(offer
          ? element("strong", "collection-offer-price", formatPrice(offer.price))
          : element("span", "", "Prix non renseigné"));
        content.append(offerDetails);

        const actions = element("div", "collection-row-actions");
        if (offer) {
          const productLink = iconLink(
            `Ouvrir la fiche produit de ${paint.name} chez ${offer.storeName}`,
            offer.url,
            "external",
            "icon-button collection-product-link",
          );
          productLink.dataset.tooltip = "Ouvrir la fiche produit";
          productLink.removeAttribute("title");
          actions.append(productLink);
        } else {
          const chooseProduct = iconButton(
            `Choisir un produit pour ${paint.name}`,
            "search-collection-paint",
            "search",
            { "data-collection-id": paint.id },
            "icon-button collection-product-link",
          );
          chooseProduct.dataset.tooltip = "Choisir un produit";
          chooseProduct.removeAttribute("title");
          actions.append(chooseProduct);
        }
        const statusAction = iconButton(
          paint.status === "owned" ? "Marquer comme vide" : "Marquer achetée",
          paint.status === "owned" ? "mark-empty" : "mark-collection-owned",
          paint.status === "owned" ? "empty-pot" : "check",
          { "data-collection-id": paint.id },
          `icon-button collection-status-action ${
            paint.status === "owned" ? "collection-mark-empty" : "collection-mark-owned"
          }`,
        );
        statusAction.dataset.tooltip =
          paint.status === "owned"
            ? "Marquer ce pot comme vide"
            : "Marquer cette peinture comme achetée";
        statusAction.removeAttribute("title");
        const deleteAction = iconButton(
          `Retirer ${paint.name} de la collection`,
          "delete-collection-paint",
          "trash",
          { "data-collection-id": paint.id },
          "icon-button icon-button-danger",
        );
        deleteAction.dataset.tooltip = "Supprimer de la collection";
        deleteAction.removeAttribute("title");
        actions.append(statusAction, deleteAction);
        content.append(actions);
        row.append(content);
        list.append(row);
      }
      familySection.append(list);
      familyGrid.append(familySection);
    }
    categorySection.append(familyGrid);
    categorySections.append(categorySection);
  }
  results.append(categorySections);
}

function renderCollectionWorkspace() {
  if (state.collectionError) renderNotice();

  const heading = element("header", "studio-heading collection-heading");
  const title = element("div");
  title.append(
    element("h1", "", "Ma collection"),
    element(
      "p",
      "",
      "Les pots en réserve sont déduits de tes listes d’achat.",
    ),
  );
  const ownedCount = state.collection.filter((paint) => paint.status === "owned").length;
  const emptyCount = state.collection.filter((paint) => paint.status === "empty").length;
  title.append(
    element(
      "p",
      "collection-summary",
      `${ownedCount} en réserve · ${emptyCount} pot${emptyCount === 1 ? "" : "s"} vide${emptyCount === 1 ? "" : "s"}`,
    ),
  );
  heading.append(
    title,
    button("Ajouter une peinture", "create-collection-paint", "button"),
  );
  workspace.append(heading);

  if (state.collectionError) return;

  const validBrands = new Set(state.collection.map((paint) => paint.brand));
  const validCategories = new Set(
    state.collection.map((paint) => getCollectionCategory(paint).key),
  );
  const validFamilies = new Set(
    state.collection.map((paint) => getPaintColorDetails(paint).family),
  );
  if (!validBrands.has(state.collectionBrand)) state.collectionBrand = "";
  if (!validCategories.has(state.collectionCategory)) state.collectionCategory = "";
  if (!validFamilies.has(state.collectionColorFamily)) state.collectionColorFamily = "";

  const toolbar = element("div", "collection-toolbar");
  const searchField = makeField("Rechercher dans ma collection", "collection-search", state.collectionSearch, {
    type: "search",
    placeholder: "Nom, marque ou référence",
  });
  const searchInput = searchField.querySelector("input");
  searchInput.dataset.collectionSearch = "true";
  toolbar.append(searchField);

  const brands = [...new Set(state.collection.map((paint) => paint.brand))].sort((a, b) =>
    a.localeCompare(b, "fr-FR"),
  );
  const categoriesByKey = new Map();
  const familiesByName = new Map();
  for (const paint of state.collection) {
    const category = getCollectionCategory(paint);
    if (!categoriesByKey.has(category.key)) categoriesByKey.set(category.key, category.label);
    const color = getPaintColorDetails(paint);
    if (!familiesByName.has(color.family)) {
      familiesByName.set(color.family, { label: color.family, order: color.familyOrder });
    }
  }
  const categoryOptions = [...categoriesByKey.entries()]
    .map(([value, label]) => ({ value, label }))
    .sort((left, right) => {
      if (left.value === "regular") return -1;
      if (right.value === "regular") return 1;
      return left.label.localeCompare(right.label, "fr-FR");
    });
  const familyOptions = [...familiesByName.values()]
    .sort((left, right) => left.order - right.order)
    .map(({ label }) => ({ value: label, label, hex: familySwatches[label] }));
  const filters = element("div", "collection-filters");
  filters.append(
    renderCollectionFilter(
      "Marque",
      "brand",
      state.collectionBrand,
      "Toutes les marques",
      brands.map((brand) => ({ value: brand, label: brand })),
    ),
    renderCollectionFilter(
      "Catégorie",
      "category",
      state.collectionCategory,
      "Toutes les catégories",
      categoryOptions,
    ),
    renderCollectionFilter(
      "Famille de couleur",
      "colorFamily",
      state.collectionColorFamily,
      "Toutes les couleurs",
      familyOptions,
    ),
  );
  const reset = button("Réinitialiser les filtres", "reset-collection-filters", "button secondary subtle");
  filters.append(reset);
  toolbar.append(filters);

  const tabList = element("div", "collection-tabs");
  tabList.setAttribute("role", "group");
  tabList.setAttribute("aria-label", "Filtrer par état");
  for (const [tab, label, count] of [
    ["owned", "En réserve", ownedCount],
    ["empty", "Vides", emptyCount],
  ]) {
    const tabButton = button(
      `${label} (${count})`,
      "select-collection-tab",
      `collection-tab${state.collectionTab === tab ? " active" : ""}`,
      { "data-tab": tab },
    );
    tabButton.setAttribute("aria-pressed", state.collectionTab === tab ? "true" : "false");
    tabList.append(tabButton);
  }
  toolbar.append(tabList);
  const toggle = iconButton("Filtres", "collection-filters", "filters", {
    "aria-haspopup": "dialog",
  }, "icon-button compact-filter");
  const badge = element("span", "filter-badge");
  toggle.append(badge);
  const add = iconButton("Ajouter une peinture", "create-collection-paint", "plus", {}, "button compact-add");
  toolbar.append(toggle, add);

  const panel = element("dialog", "confirmation-dialog filter-panel");
  panel.setAttribute("aria-label", "Filtres de la collection");
  const done = element("button", "button", "Voir les peintures");
  done.type = "button";
  done.onclick = () => panel.close();
  panel.append(element("h2", "", "Filtres"), done);
  toggle.onclick = event => {
    event.stopPropagation();
    panel.insertBefore(filters, done);
    panel.showModal();
  };
  panel.onclose = () => toolbar.insertBefore(filters, tabList);
  toolbar.append(panel);

  function updateFilters() {
    const count = [...filters.querySelectorAll("select")].filter(select => select.value).length;
    reset.hidden = !count;
    badge.textContent = count || "";
    toggle.setAttribute("aria-label", count ? `Filtres actifs : ${count}` : "Filtres");
  }
  function applyFilters() {
    state.collectionBrand = filters.querySelector("[data-collection-filter=brand]").value;
    state.collectionCategory = filters.querySelector("[data-collection-filter=category]").value;
    state.collectionColorFamily = filters.querySelector("[data-collection-filter=colorFamily]").value;
    updateFilters();
    renderCollectionResults(results);
  }
  filters.addEventListener("change", applyFilters);
  reset.onclick = event => {
    event.stopPropagation();
    for (const select of filters.querySelectorAll("select")) {
      select.value = "";
      select.dispatchEvent(new Event("change"));
    }
    applyFilters();
    filters.querySelector("select").focus();
  };
  updateFilters();
  workspace.append(toolbar);

  const results = element("section", "collection-results");
  results.tabIndex = 0;
  results.setAttribute("aria-label", "Peintures de ma collection");
  renderCollectionResults(results);
  workspace.append(results);

  const confirmationDialog = renderConfirmationDialog();
  if (confirmationDialog) {
    workspace.append(confirmationDialog);
    confirmationDialog.showModal();
  } else if (state.form?.type === "create-collection-paint") {
    const dialog = renderCollectionAddDialog();
    workspace.append(dialog);
    dialog.showModal();
  } else {
    const dialog = renderOffersDialog();
    if (dialog) {
      workspace.append(dialog);
      dialog.showModal();
    }
  }
}

function focusAction(action) {
  requestAnimationFrame(() => {
    [...workspace.querySelectorAll(`[data-action="${action}"]`)].find(node => node.getClientRects().length)?.focus();
  });
}

function focusPaintAction(action, paintId) {
  requestAnimationFrame(() => {
    [...workspace.querySelectorAll(`[data-action="${action}"]`)]
      .find((item) => item.dataset.paintId === paintId)
      ?.focus();
  });
}

function closeConfirmation() {
  const confirmation = state.confirmation;
  state.confirmation = null;
  render();
  if (confirmation?.type === "delete-collection-paint") {
    requestAnimationFrame(() => {
      [...workspace.querySelectorAll('[data-action="delete-collection-paint"]')]
        .find((item) => item.dataset.collectionId === confirmation.collectionId)
        ?.focus();
    });
    return;
  }
  focusAction(confirmation?.type === "delete-list" ? "delete-list" : "delete-paint");
}

function renderConfirmationDialog() {
  const confirmation = state.confirmation;
  if (!confirmation) return null;

  const isList = confirmation.type === "delete-list";
  const isCollectionPaint = confirmation.type === "delete-collection-paint";
  const dialog = document.createElement("dialog");
  dialog.className = "confirmation-dialog";
  dialog.setAttribute("aria-labelledby", "confirmation-dialog-title");
  dialog.setAttribute("aria-describedby", "confirmation-dialog-description");
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    closeConfirmation();
  });

  const heading = element(
    "h2",
    "",
    isList
      ? "Supprimer cette liste ?"
      : isCollectionPaint
        ? "Retirer cette peinture de la collection ?"
        : "Supprimer cette peinture ?",
  );
  heading.id = "confirmation-dialog-title";
  const description = element(
    "p",
    "",
    isList
      ? `La liste « ${confirmation.name} » et toutes ses peintures seront supprimées. Cette action est définitive.`
      : isCollectionPaint
        ? `La peinture « ${confirmation.name} » sera retirée de ta collection. Si elle figure dans une liste, son prix sera de nouveau compté. Tu pourras l’ajouter de nouveau plus tard.`
        : `La peinture « ${confirmation.name} » sera supprimée de cette liste. Cette action est définitive.`,
  );
  description.id = "confirmation-dialog-description";

  const actions = element("div", "confirmation-dialog-actions");
  actions.append(
    button("Annuler", "cancel-confirmation", "button secondary"),
    button(
      isList
        ? "Supprimer la liste"
        : isCollectionPaint
          ? "Retirer de la collection"
          : "Supprimer la peinture",
      "confirm-delete",
      "button danger",
    ),
  );
  dialog.append(heading, description, actions);
  return dialog;
}

function renderListWorkspace(list) {
  if (
    state.collectionError ||
    state.dataError ||
    state.persistenceError ||
    state.collectionPersistenceError ||
    state.notice
  ) {
    renderNotice();
  }

  const heading = element("header", "studio-heading shopping-heading");
  const title = element("div");
  title.append(element("h1", "", list.name));
  const priceSummary = getListPriceSummary(list, state.collection);
  const total = element("div", "list-price-summary");
  total.append(element("strong", "list-price-amount", formatPrice(priceSummary.total)));
  total.append(
    element(
      "span",
      "list-price-label",
      state.collectionError
        ? "Total non ajusté : la collection n’a pas pu être lue"
        : [
            priceSummary.missingPaintCount
              ? `Total partiel des peintures à acheter · ${priceSummary.missingPaintCount} sans prix`
              : "Total des peintures à acheter",
            priceSummary.ownedPaintCount
              ? `${priceSummary.ownedPaintCount} déjà possédée${priceSummary.ownedPaintCount === 1 ? "" : "s"}, exclue${priceSummary.ownedPaintCount === 1 ? "" : "s"}`
              : "",
          ]
            .filter(Boolean)
            .join(" · "),
    ),
  );
  title.append(total);
  if (list.paints.length) title.append(renderPalette(list));
  if (list.tutorialUrl) {
    title.append(externalLink("Ouvrir le tutoriel Patreon ↗", list.tutorialUrl, "inline-link"));
  } else {
    title.append(button("Ajouter un lien Patreon", "edit-list", "inline-link"));
  }

  const actions = element("div", "heading-actions");
  actions.append(button("Nouvelle liste", "create-list", "button secondary"));
  actions.append(button("Modifier le thème", "edit-list", "button secondary"));
  heading.append(title, actions);
  const tools = element("div", "list-tools");
  const options = iconButton("Options de la liste", "toggle-list-options", "more", {
    "aria-expanded": "false",
  }, "icon-button list-options");
  tools.append(options, iconButton("Ajouter une peinture", "create-paint", "plus", {}, "button list-add"));
  const summary = element("div", "list-compact-summary");
  summary.append(element("strong", "list-price-amount", formatPrice(priceSummary.total)));
  const { missingPaintCount, ownedPaintCount } = priceSummary;
  const count = list.paints.length;
  summary.append(element("span", "", state.collectionError ? "Total non ajusté" : [
    `${count} peinture${count === 1 ? "" : "s"}`,
    missingPaintCount ? `${missingPaintCount} sans prix` : "",
    ownedPaintCount ? `${ownedPaintCount} en réserve` : "",
  ].filter(Boolean).join(" · ")));
  heading.append(tools, summary);
  workspace.append(heading);

  if (state.form?.type === "edit-list") {
    workspace.append(renderListForm("edit-list", list));
  } else if (state.form?.type === "edit-paint") {
    const form = renderPaintForm("edit-paint", list);
    if (form) workspace.append(form);
  }

  const grid = element("div", "workspace-grid");
  grid.append(renderSequence(list));
  workspace.append(grid);
  const confirmationDialog = renderConfirmationDialog();
  if (confirmationDialog) {
    workspace.append(confirmationDialog);
    confirmationDialog.showModal();
  } else if (state.alternatives) {
    const dialog = renderPaintAlternativesDialog();
    if (dialog) {
      workspace.append(dialog);
      dialog.showModal();
    }
  } else {
    const dialog = renderOffersDialog();
    if (dialog) {
      workspace.append(dialog);
      dialog.showModal();
    }
  }
}

let disposeRacks;
function render() {
  disposeRacks?.();
  disposeRacks = null;
  renderSidebar();
  workspace.replaceChildren();

  if (state.dataError) {
    renderNotice();
    workspace.append(
      element(
        "p",
        "page-alert",
        "Les listes restent protégées. Corrige le stockage local puis recharge la page pour continuer.",
      ),
    );
    return;
  }

  if (state.selectedPage === "racks") {
    if (layoutError || state.collectionError) {
      workspace.append(element("p", "page-alert", "Impossible de lire les racks ou la collection. Vérifie le stockage et recharge la page."));
      return;
    }
    disposeRacks = renderRacks(workspace, state.layout, state.collection, next => {
      try {
        if (!shared) localStorage.setItem(layoutKey, JSON.stringify(next));
      } catch {
        alert("Impossible d’enregistrer les racks. Vérifie le stockage du navigateur.");
        return false;
      }
      state.layout = next;
      sync.save();
      return true;
    }, loadPaintAlternativesCatalog().catch(() => []));
    return;
  }

  if (state.selectedPage === "collection") {
    renderCollectionWorkspace();
    return;
  }

  const list = currentList();
  if (list) renderListWorkspace(list);
  else renderListOverview();
}

function updateList(listId, update) {
  const next = state.lists.map((list) => (list.id === listId ? update(list) : list));
  return persistLists(next);
}

function selectPaintAlternative(alternativeId) {
  const selection = state.alternatives;
  const list = state.lists.find((item) => item.id === selection?.listId);
  const paint = list?.paints.find((item) => item.id === selection?.paintId);
  const alternative = selection?.candidates.find((item) => item.id === alternativeId);
  if (!list || !paint || !alternative) {
    state.notice = "Cette alternative n’est plus disponible.";
    announce(state.notice);
    state.alternatives = null;
    render();
    return;
  }

  const replacement = replacePaintWithAlternative(paint, alternative);
  if (
    !updateList(list.id, (current) => ({
      ...current,
      paints: current.paints.map((item) => (item.id === paint.id ? replacement : item)),
    }))
  ) {
    focusAction("select-paint-alternative");
    return;
  }

  state.alternatives = null;
  const removedDetails = [
    paint.offers.length ? "Les offres enregistrées ont été retirées." : "",
    paint.customColor ? "La nuance personnalisée a été remplacée par la nuance estimée." : "",
  ]
    .filter(Boolean)
    .join(" ");
  state.notice = `${paint.name} a été remplacée par ${alternative.name} (${alternative.brand}).${
    removedDetails ? ` ${removedDetails}` : ""
  }`;
  announce(state.notice);
  render();
  focusPaintAction("find-paint-alternatives", paint.id);
}

function savePaintColor(paintId, value, source = "list") {
  const list = source === "list" ? currentList() : null;
  const paint =
    source === "collection"
      ? state.collection.find((item) => item.id === paintId)
      : list?.paints.find((item) => item.id === paintId);
  if (!paint) {
    state.notice = "Cette peinture n’est plus disponible.";
    announce(state.notice);
    render();
    return;
  }

  if (!HEX_COLOR_PATTERN.test(value)) {
    state.notice = "La couleur sélectionnée n’est pas valide.";
    announce(state.notice);
    render();
    return;
  }

  const customColor = value.toUpperCase();
  if (paint.customColor === customColor) return;

  const saved =
    source === "collection"
      ? persistCollection(
          state.collection.map((item) =>
            item.id === paintId ? { ...item, customColor } : item,
          ),
        )
      : updateList(list.id, (current) => ({
          ...current,
          paints: current.paints.map((item) =>
            item.id === paintId ? { ...item, customColor } : item,
          ),
        }));
  if (saved) {
    state.notice = `Couleur enregistrée pour ${paint.name}.`;
    announce(state.notice);
    render();
    requestAnimationFrame(() => {
      const picker = [...workspace.querySelectorAll("[data-paint-color-picker]")].find(
        (input) => input.dataset.paintId === paintId && input.dataset.paintSource === source,
      );
      picker?.focus({ preventScroll: true });
    });
  }
}

function openPaintList(listId, paintId) {
  const list = state.lists.find((item) => item.id === listId);
  const paint = list?.paints.find((item) => item.id === paintId);
  if (!list || !paint) {
    state.notice = "La peinture n’est plus disponible dans cette liste.";
    announce(state.notice);
    render();
    return;
  }

  state.selectedListId = list.id;
  state.selectedPaintId = paint.id;
  state.selectedPage = "lists";
  state.form = null;
  state.search = null;
  state.notice = "";
  render();
  announce(`${paint.name} ouverte dans la liste ${list.name}.`);
  requestAnimationFrame(() => {
    const row = [...workspace.querySelectorAll(".sequence-row")].find(
      (item) => item.dataset.paintRowId === paint.id,
    );
    if (!row) {
      state.notice = "La peinture n’a pas pu être affichée.";
      announce(state.notice);
      render();
      return;
    }

    row.focus({ preventScroll: true });
    row.scrollIntoView({ behavior: "smooth", block: "center" });
  });
}

function submitListForm(form, formType) {
  const data = new FormData(form);
  const name = String(data.get("name") ?? "").trim();
  const rawUrl = String(data.get("tutorialUrl") ?? "").trim();
  if (!name) {
    addFormError(form, "Ajoute un nom au thème pour continuer.");
    return;
  }

  let tutorialUrl = "";
  try {
    tutorialUrl = safePatreonUrl(rawUrl);
  } catch (error) {
    addFormError(form, error.message);
    return;
  }

  if (formType === "create-list") {
    const newList = {
      id: makeId(),
      name,
      tutorialUrl,
      paints: [],
    };
    if (persistLists([...state.lists, newList])) {
      form.closest("dialog").close();
      state.selectedPage = "lists";
      state.alternatives = null;
      state.selectedListId = newList.id;
      state.selectedPaintId = null;
      state.form = null;
      state.search = null;
      state.notice = "";
      announce(`La liste ${name} a été créée.`);
      render();
      workspace.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    } else {
      addFormError(form, state.persistenceError);
    }
    return;
  }

  const list = currentList();
  if (!list) return;
  if (
    updateList(list.id, (current) => ({
      ...current,
      name,
      tutorialUrl,
    }))
  ) {
    state.form = null;
    state.notice = "";
    render();
  }
}

function submitPaintForm(form, formType) {
  const data = new FormData(form);
  const name = String(data.get("name") ?? "").trim().toLocaleLowerCase("fr");
  const brand = String(data.get("brand") ?? "").trim();
  const reference = String(data.get("reference") ?? "").trim();
  const note = String(data.get("note") ?? "").trim();
  if (!name || !brand) {
    addFormError(form, "Le nom exact et la marque sont nécessaires.");
    return;
  }

  const list = currentList();
  if (!list) return;

  if (formType === "create-paint") {
    const paint = {
      id: makeId(),
      name,
      brand,
      reference,
      note,
      offers: [],
    };
    if (updateList(list.id, (current) => ({ ...current, paints: [...current.paints, paint] }))) {
      form.closest("dialog").close();
      state.selectedPaintId = paint.id;
      state.form = null;
      state.search = null;
      state.notice = "";
      state.selectedPage = "lists";
      announce(`${name} a été ajoutée à la séquence.`);
      searchPaint(paint.id);
    } else {
      addFormError(form, state.persistenceError);
    }
    return;
  }

  const paintId = state.form.paintId;
  const index = list.paints.findIndex((item) => item.id === paintId);
  if (index < 0) return;

  const paints = list.paints.slice();
  paints[index] = { ...paints[index], name, brand, reference, note };
  if (updateList(list.id, (current) => ({ ...current, paints }))) {
    state.form = null;
    state.search = null;
    state.notice = "";
    render();
  }
}

function submitCollectionPaintForm(form) {
  const data = new FormData(form);
  const name = String(data.get("name") ?? "").trim().toLocaleLowerCase("fr");
  const brand = String(data.get("brand") ?? "").trim();
  const reference = String(data.get("reference") ?? "").trim();
  const note = String(data.get("note") ?? "").trim();
  if (!name || !brand) {
    addFormError(form, "Le nom exact et la marque sont nécessaires.");
    return;
  }

  const submittedPaint = {
    id: makeId(),
    name,
    brand,
    reference,
    note,
    offers: [],
    status: "owned",
  };
  const existing = findCollectionPaint(submittedPaint, state.collection);
  if (existing?.status === "owned") {
    state.form = null;
    state.notice = `${name} est déjà dans ta collection.`;
    announce(state.notice);
    render();
    return;
  }

  const paint = existing
    ? {
        ...existing,
        name,
        brand,
        reference: existing.reference || reference,
        note: note || existing.note,
        status: "owned",
      }
    : submittedPaint;
  const collection = existing
    ? state.collection.map((item) => (item.id === existing.id ? paint : item))
    : [...state.collection, paint];

  if (persistCollection(collection)) {
    state.form = null;
    state.collectionTab = "owned";
    state.collectionSearch = "";
    state.notice = `${name} a été ajoutée à ta collection.`;
    announce(state.notice);
    searchPaint(paint.id, "collection");
  }
}

function submitManualOffer(form) {
  const data = new FormData(form);
  const source = form.dataset.source ?? "list";
  const paint = searchedPaint();
  const storeId = String(data.get("storeId") ?? "");
  const storeName = {
    amazon: "Amazon France",
    antretemps: "L’Antre Temps",
    myhobby: "My Hobby Place",
    philibert: "Philibert",
  }[storeId];
  const price = Number(String(data.get("price") ?? "").replace(",", "."));
  let url;

  if (!paint || !storeName || !Number.isFinite(price) || price < 0 || price > 10000) {
    addFormError(form, "Choisis une boutique et saisis un prix en euros égal ou supérieur à zéro.");
    return;
  }

  try {
    url = safeStoreUrl(String(data.get("url") ?? "").trim(), storeId);
  } catch (error) {
    addFormError(form, error.message);
    return;
  }

  const offer = {
    id: makeId(),
    storeId,
    storeName,
    title: [paint.brand, paint.name, paint.reference].filter(Boolean).join(" "),
    url,
    price: Math.round(price * 100) / 100,
    checkedAt: new Date().toISOString(),
    source: "manual",
    availability: "",
  };
  saveOffer(paint.id, offer, source);
}

function saveOffer(paintId, offer, source = state.search?.source ?? "list") {
  if (source === "collection") {
    const paint = state.collection.find((item) => item.id === paintId);
    if (!paint) return;

    if (
      persistCollection(
        state.collection.map((item) =>
          item.id === paintId ? { ...item, offers: [offer] } : item,
        ),
      )
    ) {
      state.search = null;
      state.form = null;
      state.notice = "L’offre de référence a été enregistrée avec sa source et sa date.";
      announce(state.notice);
      render();
    }
    return;
  }

  const list = state.lists.find((item) => item.id === state.search?.listId);
  if (!list) return;
  const paints = list.paints.map((paint) => {
    if (paint.id !== paintId) return paint;
    return { ...paint, offers: [offer] };
  });

  const nextLists = state.lists.map((item) =>
    item.id === list.id ? { ...item, paints } : item,
  );
  if (persistLists(nextLists)) {
    state.selectedPaintId = paintId;
    state.search = null;
    state.form = null;
    state.notice =
      offer.source === "manual"
        ? "Le prix manuel a été enregistré avec sa source et sa date."
        : "L’offre a été choisie et enregistrée avec sa source et sa date.";
    announce(state.notice);
    render();
  }
}

async function searchPaint(paintId, source = "list") {
  const list = source === "list" ? currentList() : null;
  const paint =
    source === "collection"
      ? state.collection.find((item) => item.id === paintId)
      : list?.paints.find((item) => item.id === paintId);
  if (!paint) return;

  if (source === "list") state.selectedPaintId = paint.id;
  state.form = null;
  state.alternatives = null;
  state.notice = "";
  const requestId = makeId();
  state.search = {
    paintId,
    source,
    listId: list?.id ?? null,
    requestId,
    loading: true,
    error: "",
    result: null,
  };
  render();

  const query = [
    paint.brand,
    paint.name.toLocaleLowerCase("fr"),
    paint.reference,
  ]
    .filter(Boolean)
    .join(" ");
  try {
    const response = await fetch(`/api/search?query=${encodeURIComponent(query)}`, {
      headers: { accept: "application/json" },
    });
    const body = await response.json();
    if (state.search?.requestId !== requestId) return;
    if (!response.ok) throw new Error(body.error || "La recherche n’a pas abouti.");
    state.search = {
      paintId,
      source,
      listId: list?.id ?? null,
      requestId,
      loading: false,
      error: "",
      result: {
        ...body,
        stores: body.stores.map((store) => ({
          ...store,
          statusLabel: {
            ok: "Résultats",
            empty: "Aucun prix détecté",
            unavailable: "Lien uniquement",
            error: "Recherche en échec",
          }[store.status] ?? "État inconnu",
        })),
      },
    };
  } catch (error) {
    if (state.search?.requestId !== requestId) return;
    const errorMessage = error instanceof Error ? error.message : "";
    state.search = {
      paintId,
      source,
      listId: list?.id ?? null,
      requestId,
      loading: false,
      error:
        errorMessage === "Failed to fetch"
          ? "Le serveur local ne répond pas. Relance-le avec npm start, puis réessaie."
          : errorMessage || "La recherche est momentanément indisponible.",
      result: null,
    };
  }
  render();
}

function removeOffer(paintId, offerId) {
  const list = currentList();
  if (!list) return;

  const paints = list.paints.map((paint) =>
    paint.id === paintId
      ? { ...paint, offers: paint.offers.filter((offer) => offer.id !== offerId) }
      : paint,
  );
  if (updateList(list.id, (current) => ({ ...current, paints }))) {
    state.notice = "Le prix enregistré a été retiré.";
    render();
  }
}

function markPaintOwned(listId, paintId) {
  const list = state.lists.find((item) => item.id === listId);
  const paint = list?.paints.find((item) => item.id === paintId);
  if (!paint) return;

  if (state.collectionError) {
    state.notice = "La collection ne peut pas être modifiée tant que ses données sont illisibles.";
    render();
    return;
  }

  const existing = findCollectionPaint(paint, state.collection);
  if (existing?.status === "owned") return;

  const entry = existing
    ? { ...existing, status: "owned" }
    : {
        id: makeId(),
        name: paint.name,
        brand: paint.brand,
        reference: paint.reference,
        note: paint.note,
        ...(paint.customColor ? { customColor: paint.customColor } : {}),
        offers: paint.offers,
        status: "owned",
      };
  const nextCollection = existing
    ? state.collection.map((item) => (item.id === existing.id ? entry : item))
    : [...state.collection, entry];

  if (persistCollection(nextCollection)) {
    state.notice = `${paint.name} a été ajoutée à ta collection et retirée du total.`;
    announce(state.notice);
    render();
  }
}

function setCollectionPaintStatus(collectionId, status) {
  const paint = state.collection.find((item) => item.id === collectionId);
  if (!paint || state.collectionError) return;
  if (paint.status === status) return;

  const nextCollection = state.collection.map((item) =>
    item.id === collectionId ? { ...item, status } : item,
  );
  if (persistCollection(nextCollection)) {
    state.collectionTab = status;
    state.notice =
      status === "empty"
        ? `${paint.name} est marquée comme vide. Les peintures correspondantes sont de nouveau comptées dans les listes.`
        : `${paint.name} est de nouveau en réserve. Son prix est retiré des listes d’achat.`;
    announce(state.notice);
    render();
  }
}

function confirmDeletion() {
  const confirmation = state.confirmation;
  if (!confirmation) return;
  state.confirmation = null;

  if (confirmation.type === "delete-list") {
    const list = state.lists.find((item) => item.id === confirmation.listId);
    if (!list) {
      render();
      return;
    }
    if (!persistLists(state.lists.filter((item) => item.id !== list.id))) {
      focusAction("delete-list");
      return;
    }

    state.selectedListId = null;
    state.selectedPaintId = null;
    state.search = null;
    state.form = null;
    state.notice = "La liste a été supprimée.";
    announce(state.notice);
    render();
    focusAction("create-list");
    return;
  }

  if (confirmation.type === "delete-collection-paint") {
    const paint = state.collection.find((item) => item.id === confirmation.collectionId);
    if (!paint) {
      render();
      return;
    }
    if (
      !persistCollection(
        state.collection.filter((item) => item.id !== paint.id),
      )
    ) {
      requestAnimationFrame(() => {
        [...workspace.querySelectorAll('[data-action="delete-collection-paint"]')]
          .find((item) => item.dataset.collectionId === confirmation.collectionId)
          ?.focus();
      });
      return;
    }

    state.notice = `${paint.name} a été retirée de ta collection. Si elle figure dans une liste, son prix sera de nouveau compté.`;
    announce(state.notice);
    render();
    focusAction("create-collection-paint");
    return;
  }

  if (confirmation.type === "delete-paint") {
    const list = state.lists.find((item) => item.id === confirmation.listId);
    const paint = list?.paints.find((item) => item.id === confirmation.paintId);
    if (!list || !paint) {
      render();
      return;
    }
    if (
      !updateList(list.id, (current) => ({
        ...current,
        paints: current.paints.filter((item) => item.id !== paint.id),
      }))
    ) {
      focusAction("delete-paint");
      return;
    }

    state.selectedPaintId = list.paints.find((item) => item.id !== paint.id)?.id ?? null;
    state.form = null;
    state.search = null;
    state.notice = "La peinture a été supprimée de la liste.";
    announce(state.notice);
    render();
    focusAction("create-paint");
  }
}

function handleAction(buttonNode) {
  const { action, listId, paintId, offerId, page, tab, collectionId } = buttonNode.dataset;

  if (action === "toggle-list-options") {
    const open = buttonNode.closest(".shopping-heading").classList.toggle("show-options");
    buttonNode.setAttribute("aria-expanded", String(open));
    return;
  } else if (action === "navigate-page") {
    if (!["lists", "collection", "racks"].includes(page)) return;
    state.selectedPage = page;
    state.selectedListId = null;
    state.selectedPaintId = null;
    state.form = null;
    state.search = null;
    state.alternatives = null;
    state.notice = "";
  } else if (action === "create-list") {
    openCreateDialog(renderListForm("create-list", null));
    return;
  } else if (action === "cancel-create") {
    buttonNode.closest("dialog").close();
    return;
  } else if (action === "select-collection-tab") {
    if (!["owned", "empty"].includes(tab)) return;
    state.collectionTab = tab;
    state.notice = "";
  } else if (action === "create-collection-paint") {
    if (state.collectionError) return;
    state.selectedPage = "collection";
    state.collectionTab = "owned";
    state.form = { type: "create-collection-paint" };
    state.search = null;
    state.alternatives = null;
  } else if (action === "mark-owned") {
    markPaintOwned(listId, paintId);
    return;
  } else if (action === "mark-collection-owned") {
    setCollectionPaintStatus(collectionId, "owned");
    return;
  } else if (action === "mark-empty") {
    setCollectionPaintStatus(collectionId, "empty");
    return;
  } else if (action === "select-list") {
    state.selectedPage = "lists";
    state.selectedListId = listId;
    state.selectedPaintId = state.lists.find((list) => list.id === listId)?.paints[0]?.id ?? null;
    state.form = null;
    state.search = null;
    state.alternatives = null;
    state.notice = "";
  } else if (action === "open-paint-list") {
    openPaintList(listId, paintId);
    return;
  } else if (action === "find-paint-alternatives") {
    openPaintAlternatives(paintId);
    return;
  } else if (action === "close-paint-alternatives") {
    closePaintAlternatives();
    return;
  } else if (action === "retry-paint-alternatives") {
    const targetPaintId = state.alternatives?.paintId;
    if (targetPaintId) openPaintAlternatives(targetPaintId);
    return;
  } else if (action === "select-paint-alternative") {
    selectPaintAlternative(buttonNode.dataset.alternativeId);
    return;
  } else if (action === "edit-list") state.form = { type: "edit-list" };
  else if (action === "create-paint") {
    openCreateDialog(renderPaintForm("create-paint"));
    return;
  } else if (action === "edit-paint") {
    state.form = { type: "edit-paint", paintId };
    state.alternatives = null;
  } else if (action === "close-offers") state.search = null;
  else if (action === "cancel-form") state.form = null;
  else if (action === "search-paint") {
    searchPaint(paintId);
    return;
  } else if (action === "search-collection-paint") {
    if (state.collectionError) return;
    searchPaint(collectionId, "collection");
    return;
  } else if (action === "remove-offer") {
    removeOffer(paintId, offerId);
    return;
  } else if (action === "cancel-confirmation") {
    closeConfirmation();
    return;
  } else if (action === "confirm-delete") {
    confirmDeletion();
    return;
  } else if (action === "save-offer") {
    const source = state.search?.source ?? "list";
    const paint = searchedPaint();
    const storeName = {
      amazon: "Amazon France",
      antretemps: "L’Antre Temps",
      myhobby: "My Hobby Place",
      philibert: "Philibert",
    }[buttonNode.dataset.storeId];
    if (!paint || !storeName) return;
    try {
      const url = safeStoreUrl(buttonNode.dataset.url, buttonNode.dataset.storeId);
      saveOffer(paintId, {
        id: makeId(),
        storeId: buttonNode.dataset.storeId,
        storeName,
        title: buttonNode.dataset.title,
        url,
        price: Number(buttonNode.dataset.price),
        checkedAt: state.search?.result?.checkedAt ?? new Date().toISOString(),
        source: "live",
        availability: buttonNode.dataset.availability,
      }, source);
    } catch (error) {
      state.notice = error.message;
      render();
    }
    return;
  } else if (action === "delete-list") {
    const list = currentList();
    if (!list) return;
    state.confirmation = {
      type: "delete-list",
      listId: list.id,
      name: list.name,
    };
  } else if (action === "delete-paint") {
    const list = currentList();
    const paint = list?.paints.find((item) => item.id === state.form?.paintId);
    if (!list || !paint) return;
    state.confirmation = {
      type: "delete-paint",
      listId: list.id,
      paintId: paint.id,
      name: paint.name,
    };
  } else if (action === "delete-collection-paint") {
    const paint = state.collection.find((item) => item.id === collectionId);
    if (!paint || state.collectionError) return;
    state.confirmation = {
      type: "delete-collection-paint",
      collectionId: paint.id,
      name: paint.name,
    };
  }

  render();
  if (action === "select-list" || action === "navigate-page") {
    workspace.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
}

document.addEventListener("click", (event) => {
  const target = event.target instanceof Element ? event.target.closest("button[data-action]") : null;
  if (!target || target.disabled || state.dataError) return;
  handleAction(target);
});

document.addEventListener("change", (event) => {
  const input = event.target;
  if (
    !(input instanceof HTMLInputElement) ||
    input.dataset.paintColorPicker !== "true" ||
    state.dataError
  ) {
    return;
  }
  if (input.dataset.paintSource === "collection" && state.collectionError) return;
  savePaintColor(input.dataset.paintId, input.value, input.dataset.paintSource ?? "list");
});

document.addEventListener("input", (event) => {
  const input = event.target;
  if (!(input instanceof HTMLInputElement) || input.dataset.collectionSearch !== "true") return;
  state.collectionSearch = input.value;
  const results = workspace.querySelector(".collection-results");
  if (results) renderCollectionResults(results);
});

document.addEventListener("submit", (event) => {
  const form = event.target;
  if (!(form instanceof HTMLFormElement) || state.dataError) return;
  event.preventDefault();

  const formType = form.dataset.form;
  if (formType === "create-list" || formType === "edit-list") submitListForm(form, formType);
  else if (formType === "create-collection-paint") submitCollectionPaintForm(form);
  else if (formType === "create-paint" || formType === "edit-paint") {
    submitPaintForm(form, formType);
  } else if (formType === "manual-offer") submitManualOffer(form);
});

render();
