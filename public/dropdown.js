let nextId = 0;

// The select remains the source of truth for form submission and validation.
export function dropdown(select, label) {
  if (!("showPopover" in HTMLElement.prototype)) return select;
  const name = label?.textContent || select.getAttribute("aria-label");
  const id = "dropdown-" + ++nextId;
  const wrapper = document.createElement("div");
  wrapper.className = "dropdown";
  const trigger = document.createElement("button");
  trigger.className = "dropdown-trigger";
  trigger.id = id;
  trigger.type = "button";
  trigger.setAttribute("role", "combobox");
  trigger.setAttribute("aria-controls", id + "-list");
  trigger.setAttribute("aria-expanded", "false");
  trigger.setAttribute("aria-label", name);
  if (select.required) trigger.setAttribute("aria-required", "true");
  if (label) label.htmlFor = id;
  const value = document.createElement("span");
  trigger.append(value);
  const menu = document.createElement("div");
  menu.className = "dropdown-menu";
  menu.id = id + "-list";
  menu.popover = "auto";
  menu.setAttribute("role", "listbox");
  menu.setAttribute("aria-label", name);
  const title = document.createElement("div");
  title.className = "dropdown-heading";
  title.textContent = name;
  title.setAttribute("aria-hidden", "true");
  menu.append(title);
  select.tabIndex = -1;
  select.setAttribute("aria-hidden", "true");
  select.onfocus = () => trigger.focus();
  wrapper.append(select,trigger,menu);
  const error = document.createElement("span");
  error.className = "dropdown-error";
  error.id = id + "-error";
  error.hidden = true;
  error.setAttribute("role","alert");
  wrapper.append(error);
  select.addEventListener("invalid", event => {
    event.preventDefault();
    trigger.setAttribute("aria-invalid","true");
    trigger.setAttribute("aria-describedby",error.id);
    error.textContent = select.validationMessage;
    error.hidden = false;
    if (select.form?.querySelector(":invalid") === select) trigger.focus();
  });

  let active;
  let prefix = "";
  let typedAt = 0;
  const choices = [...select.options].filter(option => !option.disabled).map(option => {
    const row = document.createElement("div");
    row.className = "dropdown-option";
    row.id = id + "-" + option.index;
    row.setAttribute("role","option");
    if (option.dataset.color) {
      const swatch = document.createElement("i");
      swatch.style.backgroundColor = option.dataset.color;
      row.append(swatch);
    }
    const text = document.createElement("span");
    text.textContent = option.label;
    row.append(text);
    row.onclick = () => commit(option);
    menu.append(row);
    return {option,row};
  });

  function sync() {
    if (select.validity.valid) {
      trigger.removeAttribute("aria-invalid");
      trigger.removeAttribute("aria-describedby");
      error.hidden = true;
    }
    value.textContent = select.selectedOptions[0]?.label || "";
    trigger.disabled = select.disabled || !choices.length;
    for (const {option,row} of choices) row.setAttribute("aria-selected", String(option.selected));
  }
  select.addEventListener("change", sync);
  sync();

  function commit(option) {
    menu.hidePopover();
    trigger.focus({preventScroll:true});
    if (select.selectedIndex === option.index) return;
    select.selectedIndex = option.index;
    select.dispatchEvent(new Event("input",{bubbles:true}));
    select.dispatchEvent(new Event("change",{bubbles:true}));
    sync();
  }

  function position() {
    const rect = trigger.getBoundingClientRect();
    const below = innerHeight - rect.bottom - 14;
    const above = rect.top - 14;
    const up = below < Math.min(360,menu.scrollHeight) && above > below;
    menu.style.maxHeight = Math.min(380,Math.max(80,up ? above : below)) + "px";
    menu.style.left = Math.max(8,Math.min(rect.left,innerWidth-menu.offsetWidth-8)) + "px";
    menu.style.top = (up ? rect.top-menu.offsetHeight-6 : rect.bottom+6) + "px";
  }

  function move(index, keyboard = true) {
    active?.row.classList.remove("active");
    active = choices[(index+choices.length)%choices.length];
    const row = active.row;
    row.classList.toggle("active", keyboard);
    trigger.setAttribute("aria-activedescendant",row.id);
    if (row.offsetTop < menu.scrollTop || row.offsetTop+row.offsetHeight > menu.scrollTop+menu.clientHeight) {
      menu.scrollTop = row.offsetTop - (menu.clientHeight-row.offsetHeight)/2;
    }
  }

  function open() {
    sync();
    menu.style.width = Math.min(innerWidth-16, Math.max(220,trigger.offsetWidth)) + "px";
    menu.showPopover({source:trigger});
    trigger.setAttribute("aria-expanded","true");
    position();
    move(Math.max(0,choices.findIndex(c => c.option.selected)),false);
    window.addEventListener("resize", position);
    document.addEventListener("scroll",position,true);
  }
  menu.onbeforetoggle = event => {
    if (event.newState !== "closed") return;
    trigger.setAttribute("aria-expanded","false");
    trigger.removeAttribute("aria-activedescendant");
    prefix = "";
    window.removeEventListener("resize",position);
    document.removeEventListener("scroll",position,true);
  };
  menu.onpointermove = () => active?.row.classList.remove("active");
  trigger.popoverTargetElement = menu;
  trigger.onclick = event => {
    event.preventDefault();
    if (menu.matches(":popover-open")) menu.hidePopover();
    else open();
  };
  trigger.onkeydown = event => {
    const {key} = event;
    const opened = menu.matches(":popover-open");
    if (key === "Tab" || key === "Escape") {
      if (opened) {
        menu.hidePopover();
        if (key === "Escape") event.preventDefault();
      }
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (key === "Enter" || key === " ") {
      event.preventDefault();
      if (opened) commit(active.option);
      else open();
      return;
    }
    const step = {ArrowDown:1,ArrowUp:-1,Home:0,End:0}[key];
    if (step === undefined && key.length !== 1) return;
    event.preventDefault();
    if (!opened) {
      open();
      if (step && !choices.some(c => c.option.selected)) {
        move(step > 0 ? 0 : -1);
        return;
      }
    }
    if (step !== undefined) {
      if (key === "Home") move(0);
      else if (key === "End") move(-1);
      else move(choices.indexOf(active)+step);
    } else {
      const now = performance.now();
      prefix = (now-typedAt > 700 ? "" : prefix) + key.toLowerCase();
      typedAt = now;
      const match = choices.findIndex(c => c.option.label.toLowerCase().startsWith(prefix));
      if (match >= 0) move(match);
    }
  };
  return wrapper;
}
