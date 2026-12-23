import { isList, isCollectionPaint } from "./schema.js";
import { validLayout } from "./rack-layout.js";

function valid(data) {
  return Array.isArray(data?.lists) && data.lists.every(isList) &&
    Array.isArray(data.collection) && data.collection.every(isCollectionPaint) &&
    (data.layout === undefined || validLayout(data.layout));
}

async function readServer() {
  const response = await fetch("/api/data", { cache: "no-store", signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw Error();
  const data = await response.json();
  if (!valid(data) || !Number.isSafeInteger(data.revision)) throw Error();
  return data;
}

export async function connectStorage(shared, getState) {
  const panel = document.createElement("div");
  panel.className = "data-tools";
  const status = document.createElement("span");
  status.setAttribute("role", "status");
  panel.append(status);
  function action(label, handler) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "text-button";
    button.textContent = label;
    button.onclick = handler;
    panel.append(button);
    return button;
  }

  let initial;
  if (shared) {
    try {
      initial = await readServer();
    } catch {
      document.querySelector("#workspace").textContent =
        "Serveur indisponible ou données invalides. Vérifie la connexion puis recharge la page.";
      throw Error("Cannot load shared workspace");
    }
  }

  let revision = initial?.revision;
  let dirty = false;
  let saving = false;
  let conflict = false;
  let retry;
  let upload;
  let importing = false;

  function snapshot() {
    const { lists, collection, layout } = getState();
    return { lists, collection, layout };
  }

  async function save() {
    if (!shared) return;
    dirty = true;
    if (upload) upload.hidden = true;
    if (saving || conflict) return;
    saving = true;
    retry.hidden = true;
    status.textContent = "Enregistrement…";
    panel.classList.remove("warning");
    try {
      while (dirty) {
        dirty = false;
        const response = await fetch("/api/data", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ revision, ...snapshot() }),
          signal: AbortSignal.timeout(15000),
        });
        if (response.status === 409) conflict = true;
        if (!response.ok) throw Error();
        revision = (await response.json()).revision;
      }
      status.textContent = "Enregistré sur le serveur";
    } catch {
      dirty = true;
      panel.classList.add("warning");
      retry.hidden = conflict;
      status.textContent = conflict
        ? "Conflit : modifications non enregistrées. Exporte ta copie avant de recharger."
        : "Non enregistré. Réessaie ou exporte avant de quitter.";
    } finally {
      saving = false;
    }
  }

  function mount() {
    const state = getState();
    if (state.dataError || state.collectionError) return;
    document.querySelector(".theme-list").before(panel);
    action("Exporter", () => {
      const file = new Blob([JSON.stringify(snapshot(), null, 2)], { type: "application/json" });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(file);
      link.download = "hobbylist-" + new Date().toISOString().slice(0, 10) + ".json";
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    });
    if (!shared) return;
    document.querySelector(".sidebar-note p").textContent = "Données partagées sur le réseau local";
    status.textContent = "Serveur local";
    retry = action("Réessayer", save);
    retry.hidden = true;
    action("Actualiser", () => location.reload());
    window.addEventListener("beforeunload", event => {
      if (dirty || saving) {
        event.preventDefault();
        event.returnValue = true;
      }
    });
    if (revision !== 0) return;
    upload = action("Importer", () => {
      const input = document.createElement("input");
      input.type = "file";
      input.accept = ".json";
      input.onchange = async () => {
        if (!input.files.length) return;
        try {
          const data = JSON.parse(await input.files[0].text());
          if (!valid(data) || (!data.lists.length && !data.collection.length && !data.layout?.racks.length)) throw Error();
          if (revision || dirty || saving) return;
          if (!confirm(`Importer ${data.lists.length} liste(s) et ${data.collection.length} peinture(s) sur le serveur ?`)) return;
          state.lists = data.lists;
          state.collection = data.collection;
          if (data.layout) state.layout = data.layout;
          importing = true;
          await save();
        } catch {
          alert("Fichier vide ou invalide. Vérifie la sauvegarde HobbyList.");
        }
      };
      input.click();
    });
  }
  return { initial, mount, save };
}
