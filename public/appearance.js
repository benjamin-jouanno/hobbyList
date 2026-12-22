// Apply the saved palette before the first paint.
(() => {
  const key = "hobbyList.appearance";
  const root = document.documentElement;
  // External SVG backgrounds have their own CSS scope. Nuit uses the original
  // colors in each SVG. Other palettes share the same drawing and shading roles.
  const palettes = {
    paper: {
      ink: "#382923", shadow: "#674631", halo: "#dac5ac", deep: "#945f38",
      main: "#b97e4d", bright: "#dcaa72", light: "#ffe0aa", gleam: "#fff9ec",
      metal: "#92786f", silver: "#dcc8af", secondary: "#53978e", warm: "#cf7050", gold: "#eca756",
    },
    forest: {
      ink: "#0c241f", shadow: "#164337", halo: "#295849", deep: "#398368",
      main: "#56ab85", bright: "#87e2b9", light: "#b9f1c8", gleam: "#efffeb",
      metal: "#77988a", silver: "#c0dbca", secondary: "#7bb3d0", warm: "#ef9661", gold: "#f6c575",
    },
    ocean: {
      ink: "#071c33", shadow: "#113d62", halo: "#1d4e74", deep: "#247db1",
      main: "#329ed2", bright: "#70dcff", light: "#abedff", gleam: "#edfbff",
      metal: "#6d96b4", silver: "#bad9ec", secondary: "#58d6c6", warm: "#ff8565", gold: "#ffc46b",
    },
    ember: {
      ink: "#2c1616", shadow: "#6b3027", halo: "#74382c", deep: "#ba5030",
      main: "#eb7840", bright: "#ffad70", light: "#ffd699", gleam: "#fff2d6",
      metal: "#af7863", silver: "#e7b899", secondary: "#81bcb4", warm: "#ef5847", gold: "#ffbf56",
    },
    rose: {
      ink: "#421c30", shadow: "#702540", halo: "#e6afc1", deep: "#a23662",
      main: "#cd5481", bright: "#f486a7", light: "#ffc4d2", gleam: "#fff4f7",
      metal: "#ac7482", silver: "#ecc2cb", secondary: "#6eafa4", warm: "#f07a58", gold: "#ffb36b",
    },
    glacier: {
      ink: "#112f43", shadow: "#184a62", halo: "#a6d4e6", deep: "#176889",
      main: "#358eb2", bright: "#66c5dc", light: "#cff6ff", gleam: "#f8ffff",
      metal: "#678ea0", silver: "#bfdae4", secondary: "#37aa9f", warm: "#ef876f", gold: "#f7ba66",
    },
  };
  const drawings = new Map();
  function applyDrawing(name, svg) {
    const palette = palettes[root.dataset.appearance];
    const property = "--art-" + name;
    if (!palette) {
      root.style.removeProperty(property);
      return;
    }
    const colors = Object.entries(palette).map(([role, color]) => `--${role}:${color}`).join(";");
    const themed = svg.replace("<svg ", `<svg style="${colors}" `);
    root.style.setProperty(property, `url("data:image/svg+xml,${encodeURIComponent(themed)}")`);
  }

  function updateDrawings() {
    for (const name of ["atelier", "collection", "shopping", "studio-backdrop"]) {
      if (drawings.has(name)) {
        const svg = drawings.get(name);
        if (svg) applyDrawing(name, svg);
        continue;
      }
      if (!palettes[root.dataset.appearance]) continue;
      drawings.set(name, null);
      fetch(`/assets/${name}.svg`)
        .then(response => {
          if (!response.ok) throw new Error(response.statusText);
          return response.text();
        })
        .then(svg => {
          drawings.set(name, svg);
          applyDrawing(name, svg);
        })
        .catch(() => drawings.delete(name)); // Use the CSS fallback and retry on the next change.
    }
  }
  try {
    const saved = localStorage.getItem(key);
    if (Object.hasOwn(palettes, saved)) {
      root.dataset.appearance = saved;
    }
  } catch {
    // Storage may be disabled.
  }

  updateDrawings();
  document.addEventListener("DOMContentLoaded", () => {
    const picker = document.getElementById("appearance");
    const trigger = document.querySelector(".appearance");
    const choices = [...picker.querySelectorAll("button")];
    const chromeColor = document.querySelector('meta[name="theme-color"]');
    function updateColor() {
      chromeColor.content = getComputedStyle(root).getPropertyValue("--page").trim();
      for (const choice of choices) {
        const active = choice.value === (root.dataset.appearance || "night");
        choice.setAttribute("aria-pressed", String(active));
        if (active) trigger.title = `Apparence · ${choice.textContent}`;
      }
    }
    updateColor();

    function positionPicker() {
      const { right, bottom } = trigger.getBoundingClientRect();
      picker.style.left = Math.max(8, right - picker.offsetWidth) + "px";
      picker.style.top = Math.min(bottom + 8, innerHeight - picker.offsetHeight - 8) + "px";
    }

    picker.addEventListener("toggle", () => {
      if (picker.matches(":popover-open")) {
        positionPicker();
        const active = picker.querySelector('[aria-pressed="true"]');
        active.focus({ preventScroll: true });
        picker.scrollTop = active.offsetTop - (picker.clientHeight - active.offsetHeight) / 2;
        window.addEventListener("resize", positionPicker);
        document.addEventListener("scroll", positionPicker, true);
      } else {
        window.removeEventListener("resize", positionPicker);
        document.removeEventListener("scroll", positionPicker, true);
      }
    });

    picker.addEventListener("keydown", event => {
      if (!["ArrowDown", "ArrowUp"].includes(event.key)) return;
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      choices[(choices.indexOf(event.target) + step + choices.length) % choices.length].focus();
    });

    for (const choice of choices) choice.addEventListener("click", () => {
      root.dataset.appearance = choice.value;
      updateDrawings();
      updateColor();
      picker.hidePopover();
      trigger.focus();
      try {
        localStorage.setItem(key, choice.value);
      } catch {
        // Keep the selection active for this page.
      }
    });
  });
})();
