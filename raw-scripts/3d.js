// 3D — компактный табличный обзор базы знаний (v5.0: интеграция с 3D Spatial Hub и my-3d-node-inspector)
const normalizePath = p => String(p || "").replace(/\\/g, "/").replace(/\/+/g, "/").replace(/^\/|\/(?![\s\S])/g, "");
const AREA = "3D";
const CURRENT = dv.current()?.file?.path || dv.currentFilePath || "";

const TOPIC_MAP = {
  "Вода": "Окружение",
  "Туман": "Окружение",
  "Растительность": "Окружение",
  "Ландшафт": "Окружение",
  "Деревья": "Окружение",
  "Импорт": "Пайплайн",
  "Экспорт": "Пайплайн",
  "Оптимизация": "Пайплайн",
  "Ретопология": "Моделирование",
  "Развёртка": "UV-развёртка",
  "Свет": "Рендер и свет",
  "Рендер": "Рендер и свет",
  "Материалы": "Шейдеры"
};

function topicParts(value) {
  return String(value || "").split("/").map(part => part.trim()).filter(Boolean);
}

const mapTopic = value => {
  const parts = topicParts(value);
  if (!parts.length) return "";
  parts[0] = TOPIC_MAP[parts[0]] || parts[0];
  return parts.join("/");
};

const PROGRAM_COLORS = {
  "Blender": "var(--color-orange, #e5a158)",
  "Substance Painter": "var(--color-red, #d85b57)",
  "Gaea": "var(--color-green, #4aab80)",
  "SpeedTree": "var(--color-cyan, #69b5aa)",
  "ZBrush": "var(--color-purple, #9c83e8)",
  "Marmoset": "var(--color-blue, #599ed6)",
  "Unreal Engine": "var(--color-accent-1, #5c8df6)",
  "Maya": "var(--color-yellow, #d69852)"
};
const getProgColor = name => PROGRAM_COLORS[name] || "var(--color-purple, #9c83e8)";

const STORAGE = "3d-hub-compact-v5:" + app.vault.getName() + ":" + CURRENT;
let savedOpen = {};
try { savedOpen = JSON.parse(sessionStorage.getItem(STORAGE) || "{}"); } catch {}
const openState = savedOpen && typeof savedOpen === "object" ? savedOpen : {};
const persist = () => { try { sessionStorage.setItem(STORAGE, JSON.stringify(openState)); } catch {} };

const notify = text => { try { new Notice(text); } catch { console.log(text); } };
const list = value => {
  const raw = value == null ? [] : Array.isArray(value) ? value : [value];
  return [...new Set(raw.flat().map(v => typeof v === "string" ? v.trim() : "").filter(Boolean))];
};
const compare = (a, b) => a.localeCompare(b, "ru", { numeric: true, sensitivity: "base" });

function sourceText(value) {
  if (typeof value === "string") return value.trim();
  if (value && typeof value.path === "string") return "[[" + value.path + "]]";
  if (Array.isArray(value)) return value.map(sourceText).filter(Boolean).join("; ");
  return "";
}

function el(tag, parent, cls, text) {
  const node = parent
    ? (typeof parent.createEl === "function" ? parent.createEl(tag) : parent.appendChild(document.createElement(tag)))
    : document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = String(text);
  return node;
}

const D3N_LUCIDE_PATHS = {
  box: '<path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>',
  orbit: '<circle cx="12" cy="12" r="3"/><circle cx="19" cy="5" r="2"/><circle cx="5" cy="19" r="2"/><path d="M10.4 21.9a10 10 0 0 0 9.941-15.416"/><path d="M13.5 2.1a10 10 0 0 0-9.841 15.416"/>',
  image: '<rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>',
  "file-text": '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>',
  "arrow-up-right": '<path d="M7 7h10v10"/><path d="M7 17 17 7"/>',
  "arrow-left": '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
  "maximize-2": '<polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" x2="14" y1="3" y2="10"/><line x1="3" x2="10" y1="21" y2="14"/>',
  "minimize-2": '<polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" x2="21" y1="10" y2="3"/><line x1="3" x2="10" y1="21" y2="14"/>',
  expand: '<path d="m21 21-6-6m6 6v-4.8m0 4.8h-4.8"/><path d="M3 16.2V21m0 0h4.8M3 21l6-6"/><path d="M21 7.8V3m0 0h-4.8M21 3l-6 6"/><path d="M3 7.8V3m0 0h4.8M3 3l6 6"/>',
  plus: '<path d="M5 12h14"/><path d="M12 5v14"/>',
  "trash-2": '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" x2="10" y1="11" y2="17"/><line x1="14" x2="14" y1="11" y2="17"/>',
  workflow: '<rect width="8" height="8" x="3" y="3" rx="2"/><path d="M7 11v4a2 2 0 0 0 2 2h4"/><rect width="8" height="8" x="13" y="13" rx="2"/>',
  folder: '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>'
};

function renderLucideIcon(parent, name, size = 14, extraCls = "") {
  const span = el("span", parent, ("d3n-ico " + extraCls).trim());
  span.setAttribute("aria-hidden", "true");
  const nativeSetIcon =
    typeof setIcon === "function"
      ? setIcon
      : typeof obsidian !== "undefined" && typeof obsidian.setIcon === "function"
        ? obsidian.setIcon
        : null;
  if (nativeSetIcon) {
    nativeSetIcon(span, name);
    const svg = span.querySelector("svg");
    if (svg) {
      svg.setAttribute("width", String(size));
      svg.setAttribute("height", String(size));
    }
    return span;
  }
  const paths = D3N_LUCIDE_PATHS[name];
  if (paths) {
    span.innerHTML =
      '<svg xmlns="http://www.w3.org/2000/svg" width="' + size + '" height="' + size +
      '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
      paths + "</svg>";
  }
  return span;
}

function setBtnIconLabel(btn, iconName, label = "", size = 14) {
  btn.replaceChildren();
  renderLucideIcon(btn, iconName, size);
  if (label) el("span", btn, "", label);
}

function button(parent, text, fn, cls = "") {
  const node = el("button", parent, ("d3n-button " + cls).trim(), text);
  node.type = "button";
  node.onmousedown = e => e.preventDefault();
  node.addEventListener("click", fn);
  return node;
}

function iconButton(parent, iconName, text, fn, cls = "", size = 14) {
  const node = button(parent, "", fn, cls);
  setBtnIconLabel(node, iconName, text, size);
  return node;
}

function bindHoverPreview(node, path) {
  node.addEventListener("mouseover", event => {
    app.workspace.trigger("hover-link", {
      event,
      source: "dataview",
      hoverParent: root,
      targetEl: node,
      linktext: path,
      sourcePath: CURRENT
    });
  });
}

function openLink(node, path) {
  node.href = path;
  node.classList.add("internal-link");
  node.dataset.href = path;
  bindHoverPreview(node, path);
  node.addEventListener("click", e => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    app.workspace.openLinkText(path, CURRENT, e.ctrlKey || e.metaKey);
  });
  node.addEventListener("auxclick", e => {
    if (e.button !== 1) return;
    e.preventDefault();
    e.stopPropagation();
    app.workspace.openLinkText(path, CURRENT, true);
  });
}

function showSourceBadge(parent, text) {
  if (!text) return;
  const wrap = el("span", parent, "d3n-source");
  wrap.addEventListener("click", e => e.stopPropagation());
  if (text.startsWith("[[") && text.endsWith("]]") && !text.includes("\n")) {
    const inner = text.slice(2, -2);
    const [path, ...alias] = inner.split("|");
    const a = el("a", wrap, "d3n-source-pill");
    renderLucideIcon(a, "file-text", 11);
    el("span", a, "d3n-source-pill-text", alias.join("|") || path);
    openLink(a, path);
    a.title = "Источник: " + text;
    return;
  }
  let url;
  try { url = new URL(text); } catch {}
  if (url && ["https:", "http:"].includes(url.protocol)) {
    const host = url.hostname.replace(/^www\./, "");
    const a = el("a", wrap, "d3n-source-pill external-link");
    renderLucideIcon(a, "arrow-up-right", 11);
    el("span", a, "d3n-source-pill-text", host);
    a.href = url.href;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.title = text;
  } else {
    const span = el("span", wrap, "d3n-source-text", text);
    span.title = "Источник: " + text;
  }
}

const TEMPLATE_FOLDERS = ["Шаблоны", "Templates"];
const templateFiles = new Set();
try {
  const configured = app.internalPlugins?.plugins?.templates?.instance?.options?.folder;
  if (configured) TEMPLATE_FOLDERS.push(configured);
} catch {}
try {
  const scan = choices => {
    if (!Array.isArray(choices)) return;
    for (const choice of choices) {
      if (choice?.templatePath) templateFiles.add(normalizePath(choice.templatePath));
      scan(choice?.choices);
    }
  };
  scan(app.plugins?.plugins?.quickadd?.settings?.choices);
} catch {}

function isTemplate(file, fm) {
  const path = file.path.toLowerCase();
  const folders = TEMPLATE_FOLDERS.map(s => normalizePath(s).toLowerCase()).filter(Boolean);
  return templateFiles.has(file.path) ||
    folders.some(folder => path.startsWith(folder + "/") || path.includes("/" + folder + "/")) ||
    fm.шаблон === true ||
    String(fm.тип || "").toLowerCase() === "шаблон" ||
    list(fm.tags).some(tag => ["template", "шаблон"].includes(tag.replace(/^#/, "").toLowerCase()));
}

const IMAGE_EXTENSIONS = new Set(["png", "jpg", "jpeg", "webp", "gif", "svg"]);
function noteHasImages(cache) {
  const embeds = cache?.embeds || [];
  return embeds.some(em => {
    const rawLink = String(em.link || "").split("#")[0].split("|")[0].trim();
    const ext = rawLink.split(".").pop()?.toLowerCase() || "";
    return IMAGE_EXTENSIONS.has(ext);
  });
}

function openSpatialHub() {
  const plugin = app.plugins?.plugins?.["my-3d-hub"];
  if (plugin && typeof plugin.activateView === "function") {
    plugin.activateView();
    return;
  }
  if (app.commands?.commands?.["my-3d-hub:open-3d-spatial-hub"]) {
    app.commands.executeCommandById("my-3d-hub:open-3d-spatial-hub");
    return;
  }
  notify("Включи плагин 3D Spatial Hub (my-3d-hub) в настройках Obsidian.");
}

function openNodeInspector(noteFile) {
  const plugin = app.plugins?.plugins?.["my-3d-hub"];
  if (plugin && typeof plugin.openInspector === "function") {
    plugin.openInspector({ file: noteFile });
    return;
  }
  notify("Включи плагин 3D Spatial Hub (my-3d-hub) в настройках Obsidian.");
}

function readNotes() {
  const result = [];
  for (const file of app.vault.getMarkdownFiles()) {
    if (file.path === CURRENT) continue;
    const cache = app.metadataCache.getFileCache(file);
    const fm = cache?.frontmatter || {};
    if (!list(fm.направление).includes(AREA) || isTemplate(file, fm)) continue;
    const rawTopics = list(fm.темы);
    const topicPaths = [...new Set(rawTopics.map(mapTopic).filter(Boolean))];
    const displayTopics = [...new Set(topicPaths.map(value => topicParts(value)[0]))];
    result.push({
      file,
      path: file.path,
      title: file.basename,
      programs: list(fm.программы),
      topics: displayTopics,
      topicPaths,
      hasImages: noteHasImages(cache),
      source: sourceText(fm.источник),
      pinned: fm.закреплено === true,
      mtime: file.stat.mtime
    });
  }
  return result;
}

const root = el("div", dv.container, "d3n");
const style = el("style", root);
style.textContent = [
  ".dashboard-home .d3n { --d3n-accent: var(--interactive-accent, #9c83e8); --d3n-ease: var(--vl-ease-out, cubic-bezier(0.3, 0.75, 0, 1)); display: flex; flex-direction: column; gap: 14px; margin: 6px 0 28px; color: var(--text-normal); font-size: var(--font-text-size); }",
  ".dashboard-home .d3n, .dashboard-home .d3n * { box-sizing: border-box; }",
  ".dashboard-home .d3n button, .d3n-ref-overlay button { touch-action: manipulation; }",
  ".dashboard-home .d3n .d3n-ico, .d3n-ref-overlay .d3n-ico { display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; line-height: 0; }",
  ".dashboard-home .d3n .d3n-ico svg, .d3n-ref-overlay .d3n-ico svg { display: block; }",
  ".dashboard-home .d3n .d3n-header { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; padding: calc(var(--vl-layout-padding, 8px) + 5px) calc(var(--vl-layout-padding, 8px) + 8px); border: none; border-radius: calc(var(--radius-ml, 14px) + 2px); background: var(--trans-faint-05, var(--background-secondary)); box-shadow: var(--glass-base-m, none), 0 0 0 0.5px var(--trans-faint-25, var(--background-modifier-border)), var(--shadow-setting-items, none); -electron-corner-smoothing: var(--corner-smoothing, 60%); }",
  ".dashboard-home .d3n .d3n-header-left { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }",
  ".dashboard-home .d3n .d3n-title { display: inline-flex; align-items: center; gap: 8px; font-size: 1.06em; font-weight: var(--font-semibold, 600); font-variation-settings: 'opsz' 26; letter-spacing: -0.01em; color: var(--color-base-100, var(--text-normal)); }",
  ".dashboard-home .d3n .d3n-muted { color: var(--icon-color, var(--text-muted)); font-size: 0.78em; font-weight: var(--font-semi-medium, 500); font-variant-numeric: tabular-nums; }",
  ".dashboard-home .d3n .d3n-header-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }",
  ".dashboard-home .d3n button.d3n-button { appearance: none; display: inline-flex; align-items: center; justify-content: center; gap: 6px; height: auto; min-height: var(--input-height, 30px); padding: 0 13px; border: none; outline: none; border-radius: var(--input-radius, var(--radius-s, 8px)); box-shadow: none; background: var(--interactive-normal); color: var(--text-normal); font-family: var(--font-interface); font-size: var(--font-ui-small, 13px); font-weight: var(--font-semi-medium, 500); line-height: 1; cursor: pointer; contain: content; -electron-corner-smoothing: var(--corner-smoothing, 60%); transition: background-color var(--anim-super-smooth, 75ms ease-out), filter var(--anim-duration-moderate, 200ms) var(--d3n-ease), box-shadow var(--anim-duration-fast, 150ms) var(--d3n-ease); }",
  ".dashboard-home .d3n button.d3n-button:hover { background: var(--interactive-hover); }",
  ".dashboard-home .d3n button.d3n-button:active { filter: opacity(65%); }",
  ".dashboard-home .d3n button.d3n-button.d3n-primary { background: var(--interactive-accent); color: var(--text-on-accent); font-weight: var(--font-normal-linux, var(--font-semi-medium, 500)); box-shadow: var(--shadow-button, none); }",
  ".dashboard-home .d3n button.d3n-button.d3n-primary:hover { background: var(--interactive-accent); filter: brightness(1.0625); }",
  ".dashboard-home .d3n button.d3n-button.d3n-primary:active { filter: brightness(1.0625) opacity(70%); }",
  ".dashboard-home .d3n .d3n-groups { display: flex; flex-direction: column; gap: 12px; }",
  ".dashboard-home .d3n details.d3n-group { border: none; border-radius: calc(var(--radius-ml, 14px) + 2px); background: var(--trans-faint-05, var(--background-secondary)); box-shadow: var(--glass-base-m, none), 0 0 0 0.5px var(--trans-faint-25, var(--background-modifier-border)), var(--shadow-setting-items, none); overflow: hidden; -electron-corner-smoothing: var(--corner-smoothing, 60%); }",
  ".dashboard-home .d3n .d3n-group > summary { display: flex; align-items: center; gap: 9px; list-style: none; cursor: pointer; padding: calc(var(--vl-layout-padding, 8px) + 3px) calc(var(--vl-layout-padding, 8px) + 7px); user-select: none; transition: background-color var(--anim-super-smooth, 75ms ease-out); }",
  ".dashboard-home .d3n .d3n-group > summary::-webkit-details-marker { display: none; }",
  ".dashboard-home .d3n .d3n-group > summary::before { content: '›'; display: inline-block; color: var(--icon-color, var(--text-muted)); font-size: 1.15em; transition: transform var(--anim-duration-fast, 150ms) var(--d3n-ease); }",
  ".dashboard-home .d3n .d3n-group[open] > summary::before { transform: rotate(90deg); }",
  ".dashboard-home .d3n .d3n-group > summary:hover { background: var(--background-modifier-hover); }",
  ".dashboard-home .d3n .d3n-group-name { font-weight: var(--font-semibold, 600); font-variation-settings: 'opsz' 24; font-size: 0.95em; color: var(--color-base-100, var(--text-normal)); flex: 1; min-width: 0; display: flex; align-items: center; gap: 8px; }",
  ".dashboard-home .d3n .d3n-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--group-color, var(--d3n-accent)); box-shadow: 0 0 8px color-mix(in oklab, var(--group-color, var(--d3n-accent)) 45%, transparent); flex-shrink: 0; }",
  ".dashboard-home .d3n .d3n-count { font-size: var(--font-ui-smaller, 12px); font-weight: var(--font-semi-medium, 500); color: var(--text-muted); font-variant-numeric: tabular-nums; background: var(--pill-background, var(--code-background)); padding: 2px 9px; border: none; border-radius: var(--pill-radius, var(--radius-l, 18px)); text-box-trim: trim-both; text-box-edge: cap alphabetic; }",
  ".dashboard-home .d3n .d3n-group-body { display: flex; flex-direction: column; gap: 10px; padding: 4px 12px 12px; }",
  ".dashboard-home .d3n .d3n-topic-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 245px), 1fr)); gap: 10px; align-items: start; }",
  ".dashboard-home .d3n .d3n-topic-box { contain: content; border: none; border-radius: var(--radius-sm, 10px); background: var(--background-primary); box-shadow: var(--shadow-input, 0 0 0 0.5px var(--trans-faint-20, var(--background-modifier-border))); display: flex; flex-direction: column; overflow: hidden; -electron-corner-smoothing: var(--corner-smoothing, 60%); }",
  ".dashboard-home .d3n .d3n-topic-box.is-untagged-box { box-shadow: 0 0 0 1px color-mix(in oklab, var(--color-red, #d85b57) 42%, transparent); }",
  ".dashboard-home .d3n .d3n-topic-head { display: flex; align-items: center; justify-content: space-between; gap: 6px; padding: 7px 10px; background: var(--trans-faint-05, transparent); border-bottom: 1px solid var(--trans-faint-20, var(--background-modifier-border)); }",
  ".dashboard-home .d3n .d3n-topic-title { font-size: 0.78em; font-weight: var(--font-semibold, 600); color: var(--group-color, var(--d3n-accent)); display: flex; align-items: center; gap: 6px; letter-spacing: 0.005em; }",
  ".dashboard-home .d3n .d3n-topic-box.is-untagged-box .d3n-topic-title { color: var(--color-red, #d85b57); }",
  ".dashboard-home .d3n .d3n-topic-cnt { font-size: 0.72em; font-weight: var(--font-medium, 525); color: var(--text-faint); font-variant-numeric: tabular-nums; }",
  ".dashboard-home .d3n .d3n-note-list { display: flex; flex-direction: column; padding: 3px 0; }",
  ".dashboard-home .d3n .d3n-note-row { display: flex; align-items: center; justify-content: space-between; gap: 6px; padding: 6px 10px; border-bottom: 1px solid var(--trans-faint-10, transparent); cursor: pointer; transition: background-color var(--anim-super-smooth, 75ms ease-out); }",
  ".dashboard-home .d3n .d3n-note-row:last-child { border-bottom: none; }",
  ".dashboard-home .d3n .d3n-note-row:hover { background: var(--background-modifier-hover); }",
  ".dashboard-home .d3n .d3n-note-main { display: flex; align-items: center; gap: 6px; min-width: 0; flex: 1; }",
  ".dashboard-home .d3n a.d3n-note-link { color: var(--text-normal); font-size: 0.83em; font-weight: var(--font-semi-medium, 500); line-height: 1.3; text-decoration: none; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; word-break: break-word; transition: color var(--anim-super-smooth, 75ms ease-out); }",
  ".dashboard-home .d3n .d3n-note-row:hover a.d3n-note-link { color: var(--group-color, var(--color-accent-1, var(--text-accent))); }",
  ".dashboard-home .d3n .d3n-note-right { display: flex; align-items: center; gap: 4px; flex-shrink: 0; }",
  ".dashboard-home .d3n .d3n-mini-tag { font-size: 0.66em; font-weight: var(--font-semi-medium, 500); padding: 2px 6px; border: none; border-radius: var(--pill-radius, var(--radius-l, 18px)); color: var(--text-muted); background: var(--pill-background, var(--code-background)); white-space: nowrap; }",
  ".dashboard-home .d3n button.d3n-inspect-btn { color: var(--color-purple, #9c83e8); width: 26px; min-width: 26px; height: 26px; min-height: 26px; padding: 0; border-radius: var(--radius-xxl, 22px); background: transparent; box-shadow: none; opacity: 0.72; }",
  ".dashboard-home .d3n button.d3n-inspect-btn:hover { opacity: 1; background: var(--control-icon-background, var(--background-modifier-hover)); box-shadow: var(--control-icon-shadow, none); color: var(--color-purple, #9c83e8); }",
  ".dashboard-home .d3n .d3n-source { display: inline-flex; align-items: center; font-size: 0.68em; }",
  ".dashboard-home .d3n a.d3n-source-pill { display: inline-flex; align-items: center; gap: 4px; padding: 0 7px; height: 20px; border: none; border-radius: var(--pill-radius, var(--radius-l, 18px)); background: var(--pill-background, var(--code-background)); color: var(--text-muted); font-weight: var(--font-semi-medium, 500); text-decoration: none; max-width: 120px; transition: color var(--anim-super-smooth, 75ms ease-out), background-color var(--anim-super-smooth, 75ms ease-out); }",
  ".dashboard-home .d3n .d3n-source-pill-text { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; min-width: 0; }",
  ".dashboard-home .d3n a.d3n-source-pill:hover { color: var(--text-normal); background: var(--trans-faint-25, var(--background-modifier-hover)); }",
  ".dashboard-home .d3n .d3n-source-text { color: var(--text-faint); max-width: 85px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }",
  ".dashboard-home .d3n .d3n-tree-folder { margin: 5px 6px; border: none; border-radius: var(--radius-s, 8px); background: var(--trans-faint-05, var(--background-secondary)); box-shadow: inset 0 0 0 0.5px var(--trans-faint-20, var(--background-modifier-border)); min-width: 0; overflow: hidden; -electron-corner-smoothing: var(--corner-smoothing, 60%); }",
  ".dashboard-home .d3n .d3n-tree-folder > summary.d3n-tree-summary { display: flex; align-items: center; justify-content: space-between; gap: 6px; min-height: 28px; padding: 4px 8px; font-size: 0.78em; cursor: pointer; list-style: none; user-select: none; transition: background-color var(--anim-super-smooth, 75ms ease-out); }",
  ".dashboard-home .d3n .d3n-tree-folder > summary.d3n-tree-summary:hover { background: var(--background-modifier-hover); }",
  ".dashboard-home .d3n .d3n-tree-summary::-webkit-details-marker { display: none; }",
  ".dashboard-home .d3n .d3n-tree-sum-left { display: inline-flex; align-items: center; gap: 6px; min-width: 0; flex: 1; }",
  ".dashboard-home .d3n .d3n-tree-sum-left::before { content: '▸'; display: inline-block; color: var(--icon-color, var(--text-muted)); font-size: 1.05em; transition: transform var(--anim-duration-fast, 150ms) var(--d3n-ease); }",
  ".dashboard-home .d3n .d3n-tree-folder[open] > summary .d3n-tree-sum-left::before { transform: rotate(90deg); }",
  ".dashboard-home .d3n .d3n-tree-ico { color: var(--icon-color, var(--text-muted)); }",
  ".dashboard-home .d3n .d3n-tree-name { font-weight: var(--font-medium, 525); color: var(--text-normal); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }",
  ".dashboard-home .d3n .d3n-tree-content { min-width: 0; padding: 2px 4px 6px 6px; }",
  ".dashboard-home .d3n .d3n-empty { padding: 18px 14px; border: none; border-radius: var(--radius-ml, 14px); background: var(--trans-faint-05, var(--background-secondary)); box-shadow: inset 0 0 0 0.5px var(--trans-faint-25, var(--background-modifier-border)); color: var(--text-muted); font-size: 0.84em; text-align: center; -electron-corner-smoothing: var(--corner-smoothing, 60%); }",
  /* === Холст референсов (Velocity Glass) === */
  ".d3n-ref-overlay { position: fixed; inset: 0; z-index: 9999; outline: none; background-color: var(--background-primary); background-image: radial-gradient(var(--trans-faint-30, rgba(160, 170, 195, 0.14)) 1px, transparent 1px); background-size: 24px 24px; overflow: hidden; user-select: none; -webkit-user-select: none; }",
  ".d3n-ref-overlay.is-windowed { position: absolute; inset: 0; z-index: 30; }",
  ".d3n-ref-top { position: absolute; top: calc(14px + var(--safe-area-inset-top, 0px)); left: 16px; z-index: 20; display: inline-flex; align-items: center; gap: 6px; flex-wrap: wrap; max-width: calc(100% - 32px); padding: 5px 10px; border: none; border-radius: var(--radius-xxl, 22px); background: var(--modal-small-background, var(--background-secondary)); backdrop-filter: var(--blur-m, blur(12px)); -webkit-backdrop-filter: var(--blur-m, blur(12px)); box-shadow: var(--glass-base-l, none), 0 0 0 0.5px var(--trans-faint-25, var(--background-modifier-border)), var(--shadow-strong, 0 8px 28px rgba(0, 0, 0, 0.32)); -electron-corner-smoothing: var(--corner-smoothing, 60%); }",
  ".d3n-ref-overlay.is-windowed .d3n-ref-top { top: 12px; left: 12px; }",
  ".d3n-ref-pill-btn { appearance: none; height: 28px; padding: 0 11px; border-radius: var(--radius-xl, 20px); border: none; background: transparent; color: var(--text-normal); font-family: var(--font-interface); font-size: 12px; font-weight: var(--font-semi-medium, 500); cursor: pointer; box-shadow: none; display: inline-flex; align-items: center; justify-content: center; gap: 6px; transition: background-color var(--anim-super-smooth, 75ms ease-out), filter var(--anim-duration-fast, 150ms) var(--vl-ease-out, ease-out); }",
  ".d3n-ref-pill-btn:hover { background: var(--control-icon-background, var(--background-modifier-hover)); box-shadow: var(--control-icon-shadow, none); }",
  ".d3n-ref-pill-btn.is-primary { background: var(--interactive-accent); color: var(--text-on-accent); font-weight: var(--font-normal-linux, var(--font-semi-medium, 500)); box-shadow: var(--shadow-button, none); }",
  ".d3n-ref-pill-btn.is-primary:hover { background: var(--interactive-accent); filter: brightness(1.0625); }",
  ".d3n-ref-pill-btn.is-danger:hover { color: var(--color-red, #e06c75); background: color-mix(in oklab, var(--color-red, #e06c75) 16%, transparent); box-shadow: none; }",
  ".d3n-ref-pill-btn:disabled { filter: opacity(0.32); cursor: default; pointer-events: none; }",
  ".d3n-ref-title { display: inline-flex; align-items: center; gap: 6px; font-size: 12.5px; font-weight: var(--font-semibold, 600); color: var(--icon-color, var(--text-muted)); padding: 0 4px; }",
  ".d3n-ref-viewport { position: absolute; inset: 0; overflow: hidden; cursor: grab; touch-action: none; }",
  ".d3n-ref-viewport.is-panning { cursor: grabbing; }",
  ".d3n-ref-viewport.is-drag-over { outline: 2px dashed var(--interactive-accent); outline-offset: -8px; background: var(--color-accent-4, rgba(156, 131, 232, 0.06)); }",
  ".d3n-ref-layer { position: absolute; inset: 0; pointer-events: none; }",
  ".d3n-ref-guides { position: absolute; inset: 0; pointer-events: none; z-index: 15; }",
  ".d3n-ref-item { position: absolute; pointer-events: auto; border-radius: var(--radius-sm, 10px); box-shadow: var(--shadow-strong, 0 8px 28px rgba(0, 0, 0, 0.45)); cursor: move; }",
  ".d3n-ref-item img { display: block; width: 100%; height: 100%; object-fit: fill; border-radius: var(--radius-sm, 10px); pointer-events: none; -webkit-user-drag: none; }",
  ".d3n-ref-item.is-selected { box-shadow: var(--shadow-input-active, 0 0 0 2.5px var(--interactive-accent)), var(--shadow-strong, 0 8px 28px rgba(0, 0, 0, 0.45)); }",
  ".d3n-ref-handle { position: absolute; width: 10px; height: 10px; border-radius: 50%; background: var(--text-on-accent, #fff); box-shadow: 0 0 0 2px var(--interactive-accent); display: none; z-index: 5; }",
  ".d3n-ref-item.is-selected .d3n-ref-handle { display: block; }",
  ".d3n-ref-handle[data-h='nw'] { top: -5px; left: -5px; cursor: nwse-resize; }",
  ".d3n-ref-handle[data-h='ne'] { top: -5px; right: -5px; cursor: nesw-resize; }",
  ".d3n-ref-handle[data-h='sw'] { bottom: -5px; left: -5px; cursor: nesw-resize; }",
  ".d3n-ref-handle[data-h='se'] { bottom: -5px; right: -5px; cursor: nwse-resize; }",
  ".d3n-ref-guide { position: absolute; pointer-events: none; z-index: 15; background: var(--interactive-accent); opacity: 0.8; }",
  ".d3n-ref-dock { position: absolute; bottom: calc(18px + var(--safe-area-inset-bottom, 0px)); left: 50%; transform: translateX(-50%); z-index: 20; display: inline-flex; align-items: center; gap: 6px; padding: 6px 10px; border: none; border-radius: var(--radius-xxl, 22px); background: var(--modal-small-background, var(--background-secondary)); backdrop-filter: var(--blur-m, blur(12px)); -webkit-backdrop-filter: var(--blur-m, blur(12px)); box-shadow: var(--glass-base-l, none), 0 0 0 0.5px var(--trans-faint-25, var(--background-modifier-border)), var(--shadow-strong, 0 8px 28px rgba(0, 0, 0, 0.34)); -electron-corner-smoothing: var(--corner-smoothing, 60%); }",
  ".d3n-ref-empty { position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); padding: 12px 20px; border: none; border-radius: var(--radius-xl, 20px); background: var(--modal-small-background, var(--background-secondary)); backdrop-filter: var(--blur-s, blur(8px)); box-shadow: 0 0 0 0.5px var(--trans-faint-25, var(--background-modifier-border)), var(--shadow-muted, 0 4px 18px rgba(0, 0, 0, 0.2)); color: var(--text-muted); font-size: 13px; font-weight: var(--font-semi-medium, 500); pointer-events: none; }",
  ".d3n-ref-overlay.is-windowed .d3n-ref-dock { bottom: 14px; }",
  ".d3n-ref-picker { position: absolute; bottom: calc(70px + var(--safe-area-inset-bottom, 0px)); left: 50%; transform: translateX(-50%); z-index: 25; width: min(320px, calc(100% - 32px)); padding: 10px; border: none; border-radius: var(--menu-radius, var(--radius-ml, 14px)); background: var(--modal-small-background, var(--background-primary-alt, var(--background-secondary))); backdrop-filter: var(--blur-m, blur(12px)); -webkit-backdrop-filter: var(--blur-m, blur(12px)); box-shadow: var(--glass-base-l, none), 0 0 0 0.5px var(--menu-border-color, var(--trans-faint-30, var(--background-modifier-border))), var(--menu-shadow, 0 12px 32px rgba(0, 0, 0, 0.45)); display: none; flex-direction: column; gap: 8px; -electron-corner-smoothing: var(--corner-smoothing, 60%); }",
  ".d3n-ref-overlay.is-windowed .d3n-ref-picker { bottom: 64px; }",
  ".d3n-ref-picker-search { width: 100%; height: 32px; padding: 4px 10px; border: none; outline: none; border-radius: var(--input-radius, var(--radius-s, 8px)); background: var(--background-primary); box-shadow: var(--shadow-input, 0 0 0 0.5px var(--trans-faint-30, var(--background-modifier-border))); color: var(--text-normal); font-size: 12.5px; }",
  ".d3n-ref-picker-search:focus { box-shadow: var(--shadow-input-active, 0 0 0 2.5px var(--interactive-accent)); }",
  ".d3n-ref-picker-list { display: flex; flex-direction: column; gap: 3px; max-height: 220px; overflow-y: auto; scrollbar-width: none; }",
  ".d3n-ref-picker-list::-webkit-scrollbar { display: none; }",
  ".d3n-ref-picker-row { appearance: none; display: flex; align-items: center; gap: 8px; width: 100%; padding: 6px 8px; border-radius: var(--radius-sm, 10px); border: none; background: transparent; box-shadow: none; color: var(--text-normal); cursor: pointer; text-align: left; font-size: 12.5px; font-weight: var(--font-semi-medium, 500); transition: background-color var(--anim-super-smooth, 75ms ease-out); }",
  ".d3n-ref-picker-row:hover { background: var(--interactive-accent); color: var(--text-on-accent); box-shadow: var(--shadow-button, none); }",
  ".d3n-ref-picker-thumb { width: 32px; height: 24px; object-fit: cover; border-radius: var(--radius-xs, 6px); flex-shrink: 0; }",
  ".d3n-ref-picker-label { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }",
  /* === iPadOS / Touch === */
  ":is(body.is-mobile, body.is-tablet) .dashboard-home .d3n button.d3n-button { min-height: 38px; padding: 0 14px; border-radius: var(--radius-sm, 10px); }",
  ":is(body.is-mobile, body.is-tablet) .dashboard-home .d3n .d3n-note-row { padding: 9px 10px; }",
  ":is(body.is-mobile, body.is-tablet) .dashboard-home .d3n .d3n-tree-folder > summary.d3n-tree-summary { min-height: 36px; }",
  ":is(body.is-mobile, body.is-tablet) .dashboard-home .d3n button.d3n-inspect-btn { width: 36px; min-width: 36px; height: 36px; min-height: 36px; opacity: 1; background: var(--trans-faint-10, transparent); }",
  ":is(body.is-mobile, body.is-tablet) .d3n-ref-pill-btn { height: 38px; padding: 0 14px; font-size: 13px; }",
  ":is(body.is-mobile, body.is-tablet) .d3n-ref-picker-row { min-height: 38px; }",
  ":is(body.is-mobile, body.is-tablet) .d3n-ref-handle { width: 16px; height: 16px; }",
  "@media (prefers-reduced-motion: reduce) {",
  "  .dashboard-home .d3n *, .d3n-ref-overlay * { transition: none !important; }",
  "}"
].join("\n");

// --- ВЕРХНЯЯ ШАПКА С КНОПКАМИ ПЕРЕХОДА ---
const header = el("div", root, "d3n-header");
const headerLeft = el("div", header, "d3n-header-left");
const titleEl = el("div", headerLeft, "d3n-title");
renderLucideIcon(titleEl, "box", 16);
el("span", titleEl, "", "3D и графика");
const totalLabel = el("span", headerLeft, "d3n-muted");

const headerActions = el("div", header, "d3n-header-actions");
iconButton(headerActions, "orbit", "Открыть 3D Spatial Hub", openSpatialHub, "d3n-primary", 14).title =
  "Перейти на интерактивный холст плавающих пузырей (my-3d-hub)";
iconButton(headerActions, "image", "Референсы", openReferenceBoard, "", 14).title =
  "Открыть бесконечный холст референсов (Ctrl+V, перетаскивание, выравнивание)";

function getCurrentDashboardFile() {
  const f = app.vault.getAbstractFileByPath(CURRENT);
  return f && typeof f.extension === "string" ? f : null;
}

function loadRefItems() {
  const file = getCurrentDashboardFile();
  if (!file) return [];
  const raw = app.metadataCache.getFileCache(file)?.frontmatter?.["референсы_холст"];
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(it => it && typeof it.path === "string")
    .map((it, idx) => ({
      id: typeof it.id === "string" ? it.id : "ref_" + idx + "_" + Date.now(),
      path: it.path,
      x: Number.isFinite(Number(it.x)) ? Math.round(Number(it.x)) : 0,
      y: Number.isFinite(Number(it.y)) ? Math.round(Number(it.y)) : 0,
      w: Math.max(40, Number.isFinite(Number(it.w)) ? Math.round(Number(it.w)) : 320),
      h: Math.max(40, Number.isFinite(Number(it.h)) ? Math.round(Number(it.h)) : 240)
    }));
}

let refSaveTimer = null;
function saveRefItems(items) {
  const file = getCurrentDashboardFile();
  if (!file) return;
  if (refSaveTimer) window.clearTimeout(refSaveTimer);
  refSaveTimer = window.setTimeout(() => {
    refSaveTimer = null;
    const clean = items.map(it => ({
      id: it.id,
      path: it.path,
      x: Math.round(it.x),
      y: Math.round(it.y),
      w: Math.round(it.w),
      h: Math.round(it.h)
    }));
    app.fileManager.processFrontMatter(file, fm => {
      if (clean.length === 0) delete fm["референсы_холст"];
      else fm["референсы_холст"] = clean;
    }).catch(err => notify("Ошибка сохранения референсов: " + (err?.message || err)));
  }, 300);
}

function openReferenceBoard() {
  document.querySelectorAll(".d3n-ref-overlay").forEach(n => {
    if (typeof n._d3nClose === "function") n._d3nClose();
    else n.remove();
  });

  const FS_KEY = "d3n-ref-fullscreen-v1";
  const hostLeafContent = root.closest(".workspace-leaf-content");
  let isFullscreen = true;
  if (hostLeafContent) {
    try {
      const saved = localStorage.getItem(FS_KEY);
      if (saved === "0") isFullscreen = false;
    } catch {}
  }

  const mountTarget = isFullscreen || !hostLeafContent ? document.body : hostLeafContent;
  const overlay = el("div", mountTarget, "d3n-ref-overlay" + (isFullscreen ? "" : " is-windowed"));
  overlay.tabIndex = -1;
  const top = el("div", overlay, "d3n-ref-top");
  const viewport = el("div", overlay, "d3n-ref-viewport");
  const layer = el("div", viewport, "d3n-ref-layer");
  const guidesLayer = el("div", viewport, "d3n-ref-guides");
  const emptyHint = el("div", overlay, "d3n-ref-empty", "Вставь референс через Ctrl+V, перетащи файл или нажми «+ Картинка»");
  const dock = el("div", overlay, "d3n-ref-dock");

  const items = loadRefItems();
  const itemBoxes = new Map();
  let selectedId = null;
  let scale = 1;
  let panX = Math.round(viewport.clientWidth / 2 || window.innerWidth / 2);
  let panY = Math.round(viewport.clientHeight / 2 || window.innerHeight / 2);

  const positionItemEl = (box, it) => {
    if (!box) return;
    box.style.left = (panX + it.x * scale) + "px";
    box.style.top = (panY + it.y * scale) + "px";
    box.style.width = Math.max(1, it.w * scale) + "px";
    box.style.height = Math.max(1, it.h * scale) + "px";
  };

  const applyTransform = () => {
    for (const it of items) {
      positionItemEl(itemBoxes.get(it.id), it);
    }
  };

  const fitToAll = () => {
    const rect = viewport.getBoundingClientRect();
    if (items.length === 0) {
      scale = 1;
      panX = Math.round(rect.width / 2);
      panY = Math.round(rect.height / 2);
      applyTransform();
      return;
    }
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const it of items) {
      minX = Math.min(minX, it.x);
      minY = Math.min(minY, it.y);
      maxX = Math.max(maxX, it.x + it.w);
      maxY = Math.max(maxY, it.y + it.h);
    }
    const w = Math.max(1, maxX - minX);
    const h = Math.max(1, maxY - minY);
    const pad = 80;
    scale = Math.max(0.05, Math.min(1.5, (rect.width - pad * 2) / w, (rect.height - pad * 2) / h));
    panX = Math.round((rect.width - w * scale) / 2 - minX * scale);
    panY = Math.round((rect.height - h * scale) / 2 - minY * scale);
    applyTransform();
  };

  const pickerPop = el("div", overlay, "d3n-ref-picker");

  const closeOverlay = () => {
    window.removeEventListener("keydown", onKeyDown);
    document.removeEventListener("paste", onPaste, true);
    overlay.remove();
  };
  overlay._d3nClose = closeOverlay;

  const isOverlayActive = () => {
    if (!overlay.isConnected) {
      closeOverlay();
      return false;
    }
    const rect = overlay.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return false;
    if (isFullscreen) return true;
    const leaf = overlay.closest(".workspace-leaf");
    return !leaf || leaf.classList.contains("mod-active") || overlay.contains(document.activeElement);
  };

  const backBtn = el("button", top, "d3n-ref-pill-btn");
  backBtn.type = "button";
  setBtnIconLabel(backBtn, "arrow-left", "Назад", 13);
  backBtn.addEventListener("click", closeOverlay);

  const refTitle = el("span", top, "d3n-ref-title");
  renderLucideIcon(refTitle, "image", 13);
  el("span", refTitle, "", "Референсы");

  const fitBtn = el("button", top, "d3n-ref-pill-btn");
  fitBtn.type = "button";
  setBtnIconLabel(fitBtn, "maximize-2", "Вписать", 13);
  fitBtn.addEventListener("click", fitToAll);

  if (hostLeafContent) {
    const fsToggleBtn = el("button", top, "d3n-ref-pill-btn");
    fsToggleBtn.type = "button";
    const paintFsBtn = () => {
      if (isFullscreen) {
        setBtnIconLabel(fsToggleBtn, "minimize-2", "В окне", 13);
        fsToggleBtn.title = "Свернуть во вкладку, чтобы переключаться между вкладками";
      } else {
        setBtnIconLabel(fsToggleBtn, "expand", "Весь экран", 13);
        fsToggleBtn.title = "Развернуть на весь экран";
      }
    };
    paintFsBtn();
    fsToggleBtn.addEventListener("click", () => {
      const prevRect = viewport.getBoundingClientRect();
      const centerWorldX = (prevRect.width / 2 - panX) / scale;
      const centerWorldY = (prevRect.height / 2 - panY) / scale;

      isFullscreen = !isFullscreen;
      try { localStorage.setItem(FS_KEY, isFullscreen ? "1" : "0"); } catch {}

      overlay.classList.toggle("is-windowed", !isFullscreen);
      (isFullscreen ? document.body : hostLeafContent).appendChild(overlay);
      paintFsBtn();

      const nextRect = viewport.getBoundingClientRect();
      panX = nextRect.width / 2 - centerWorldX * scale;
      panY = nextRect.height / 2 - centerWorldY * scale;
      applyTransform();
      overlay.focus({ preventScroll: true });
    });
  }

  const addBtn = el("button", dock, "d3n-ref-pill-btn is-primary");
  addBtn.type = "button";
  setBtnIconLabel(addBtn, "plus", "Картинка", 13);

  const delBtn = el("button", dock, "d3n-ref-pill-btn is-danger");
  delBtn.type = "button";
  setBtnIconLabel(delBtn, "trash-2", "Удалить", 13);
  delBtn.disabled = true;

  const updateDockState = () => {
    delBtn.disabled = !selectedId;
  };

  const syncSelectionUI = () => {
    for (const [id, box] of itemBoxes.entries()) {
      box.classList.toggle("is-selected", id === selectedId);
    }
    updateDockState();
  };

  const clearGuides = () => {
    guidesLayer.replaceChildren();
  };

  const showGuide = (isVert, pos, from, to) => {
    const g = el("div", guidesLayer, "d3n-ref-guide");
    const thick = 1.5;
    if (isVert) {
      g.style.left = (panX + pos * scale) + "px";
      g.style.top = (panY + from * scale) + "px";
      g.style.width = thick + "px";
      g.style.height = Math.max(1, (to - from) * scale) + "px";
    } else {
      g.style.left = (panX + from * scale) + "px";
      g.style.top = (panY + pos * scale) + "px";
      g.style.width = Math.max(1, (to - from) * scale) + "px";
      g.style.height = thick + "px";
    }
  };

  const renderItems = () => {
    layer.replaceChildren();
    itemBoxes.clear();
    emptyHint.style.display = items.length === 0 ? "block" : "none";
    for (const it of items) {
      const box = el("div", layer, "d3n-ref-item" + (it.id === selectedId ? " is-selected" : ""));
      box.dataset.id = it.id;

      const img = el("img", box);
      img.decoding = "async";
      img.src = app.vault.adapter.getResourcePath(it.path);

      for (const h of ["nw", "ne", "sw", "se"]) {
        const handle = el("div", box, "d3n-ref-handle");
        handle.dataset.h = h;
      }
      itemBoxes.set(it.id, box);
      positionItemEl(box, it);
    }
    updateDockState();
  };

  const deleteSelected = () => {
    if (!selectedId) return;
    const idx = items.findIndex(it => it.id === selectedId);
    if (idx !== -1) {
      items.splice(idx, 1);
      const oldBox = itemBoxes.get(selectedId);
      if (oldBox) oldBox.remove();
      itemBoxes.delete(selectedId);
      selectedId = null;
      emptyHint.style.display = items.length === 0 ? "block" : "none";
      updateDockState();
      saveRefItems(items);
    }
  };
  delBtn.addEventListener("click", deleteSelected);

  const screenToWorld = (cx, cy) => {
    const rect = viewport.getBoundingClientRect();
    return { x: (cx - rect.left - panX) / scale, y: (cy - rect.top - panY) / scale };
  };

  const addImageByPath = async (vaultPath, worldPt = null) => {
    const resUrl = app.vault.adapter.getResourcePath(vaultPath);
    const probe = new Image();
    await new Promise(resolve => {
      probe.onload = resolve;
      probe.onerror = resolve;
      probe.src = resUrl;
    });
    const nw = probe.naturalWidth || 480;
    const nh = probe.naturalHeight || 320;
    const w = nw > 460 ? 460 : nw;
    const h = Math.max(40, Math.round(w * (nh / Math.max(1, nw))));

    const rect = viewport.getBoundingClientRect();
    const center = worldPt || screenToWorld(rect.left + rect.width / 2, rect.top + rect.height / 2);
    const newItem = {
      id: "ref_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
      path: vaultPath,
      x: Math.round(center.x - w / 2),
      y: Math.round(center.y - h / 2),
      w,
      h
    };
    items.push(newItem);
    selectedId = newItem.id;
    renderItems();
    saveRefItems(items);
  };

  const saveBinaryImage = async file => {
    const dashFile = getCurrentDashboardFile();
    const folder = dashFile?.parent?.path ? dashFile.parent.path + "/" : "";
    const ext = (file.name?.split(".").pop() || "png").toLowerCase().replace(/[^a-z0-9]/g, "") || "png";
    const targetPath = normalizePath(folder + "ref-" + Date.now() + "." + ext);
    await app.vault.createBinary(targetPath, await file.arrayBuffer());
    return targetPath;
  };

  // Поповер выбора картинки из хранилища
  addBtn.addEventListener("click", e => {
    e.stopPropagation();
    const isOpen = pickerPop.style.display === "flex";
    if (isOpen) {
      pickerPop.style.display = "none";
      return;
    }
    pickerPop.replaceChildren();
    const search = el("input", pickerPop, "d3n-ref-picker-search");
    search.type = "text";
    search.placeholder = "Поиск картинки (или Ctrl+V)…";
    const listWrap = el("div", pickerPop, "d3n-ref-picker-list");

    const allImgs = app.vault.getFiles().filter(f => IMAGE_EXTENSIONS.has(f.extension.toLowerCase()));
    const drawList = q => {
      listWrap.replaceChildren();
      const needle = q.trim().toLowerCase();
      const filtered = (needle ? allImgs.filter(f => f.path.toLowerCase().includes(needle)) : allImgs).slice(0, 30);
      for (const f of filtered) {
        const row = el("button", listWrap, "d3n-ref-picker-row");
        row.type = "button";
        const th = el("img", row, "d3n-ref-picker-thumb");
        th.src = app.vault.adapter.getResourcePath(f.path);
        el("span", row, "d3n-ref-picker-label", f.basename);
        row.addEventListener("click", () => {
          pickerPop.style.display = "none";
          void addImageByPath(f.path);
        });
      }
    };
    search.addEventListener("input", () => drawList(search.value));
    drawList("");
    pickerPop.style.display = "flex";
    window.setTimeout(() => search.focus(), 10);
  });

  // Взаимодействие с холстом: панорама, перетаскивание + элайнмент, угловой ресайз
  let mode = "none";
  let panStart = { x: 0, y: 0, px: 0, py: 0 };
  let dragStart = { wx: 0, wy: 0, x: 0, y: 0, w: 0, h: 0, handle: "" };

  viewport.addEventListener("pointerdown", e => {
    overlay.focus({ preventScroll: true });
    pickerPop.style.display = "none";
    const handleEl = e.target.closest(".d3n-ref-handle");
    const itemEl = e.target.closest(".d3n-ref-item");

    if (handleEl && itemEl) {
      e.preventDefault();
      viewport.setPointerCapture(e.pointerId);
      const it = items.find(x => x.id === itemEl.dataset.id);
      if (!it) return;
      selectedId = it.id;
      syncSelectionUI();
      mode = "resize";
      const w = screenToWorld(e.clientX, e.clientY);
      dragStart = { wx: w.x, wy: w.y, x: it.x, y: it.y, w: it.w, h: it.h, handle: handleEl.dataset.h || "se" };
      return;
    }

    if (itemEl && e.button === 0) {
      e.preventDefault();
      viewport.setPointerCapture(e.pointerId);
      const it = items.find(x => x.id === itemEl.dataset.id);
      if (!it) return;
      selectedId = it.id;
      // Поднимаем выбранную картинку наверх без пересоздания DOM
      const idx = items.indexOf(it);
      if (idx !== items.length - 1) {
        items.splice(idx, 1);
        items.push(it);
        const box = itemBoxes.get(it.id);
        if (box) layer.appendChild(box);
      }
      syncSelectionUI();
      mode = "move";
      const w = screenToWorld(e.clientX, e.clientY);
      dragStart = { wx: w.x, wy: w.y, x: it.x, y: it.y, w: it.w, h: it.h, handle: "" };
      return;
    }

    if (selectedId !== null) {
      selectedId = null;
      syncSelectionUI();
    }
    if (e.button !== 0 && e.button !== 1) return;
    viewport.setPointerCapture(e.pointerId);
    mode = "pan";
    viewport.classList.add("is-panning");
    panStart = { x: e.clientX, y: e.clientY, px: panX, py: panY };
  });

  viewport.addEventListener("pointermove", e => {
    if (mode === "pan") {
      panX = panStart.px + (e.clientX - panStart.x);
      panY = panStart.py + (e.clientY - panStart.y);
      applyTransform();
      return;
    }

    const it = items.find(x => x.id === selectedId);
    if (!it) return;
    const box = itemBoxes.get(it.id);
    if (!box) return;
    const w = screenToWorld(e.clientX, e.clientY);
    const dx = w.x - dragStart.wx;
    const dy = w.y - dragStart.wy;

    if (mode === "move") {
      let nx = dragStart.x + dx;
      let ny = dragStart.y + dy;
      clearGuides();

      const snapTol = 7 / Math.max(0.15, scale);
      let bestDx = snapTol, bestDy = snapTol;
      let gx = null, gy = null;
      const myXs = [nx, nx + it.w / 2, nx + it.w];
      const myYs = [ny, ny + it.h / 2, ny + it.h];

      for (const other of items) {
        if (other.id === it.id) continue;
        for (const mx of myXs) {
          for (const tx of [other.x, other.x + other.w / 2, other.x + other.w]) {
            const d = tx - mx;
            if (Math.abs(d) < Math.abs(bestDx)) {
              bestDx = d;
              gx = { pos: tx, from: Math.min(ny, other.y) - 16, to: Math.max(ny + it.h, other.y + other.h) + 16 };
            }
          }
        }
        for (const my of myYs) {
          for (const ty of [other.y, other.y + other.h / 2, other.y + other.h]) {
            const d = ty - my;
            if (Math.abs(d) < Math.abs(bestDy)) {
              bestDy = d;
              gy = { pos: ty, from: Math.min(nx, other.x) - 16, to: Math.max(nx + it.w, other.x + other.w) + 16 };
            }
          }
        }
      }
      if (gx) { nx += bestDx; showGuide(true, gx.pos, gx.from, gx.to); }
      if (gy) { ny += bestDy; showGuide(false, gy.pos, gy.from, gy.to); }

      it.x = Math.round(nx);
      it.y = Math.round(ny);
      positionItemEl(box, it);
      return;
    }

    if (mode === "resize") {
      const hName = dragStart.handle;
      const ratio = dragStart.w / Math.max(1, dragStart.h);
      let nextW = hName.includes("e") ? dragStart.w + dx : dragStart.w - dx;
      nextW = Math.max(60, nextW);
      const nextH = Math.max(40, Math.round(nextW / ratio));
      nextW = Math.round(nextH * ratio);

      it.x = hName.includes("w") ? Math.round(dragStart.x + dragStart.w - nextW) : dragStart.x;
      it.y = hName.includes("n") ? Math.round(dragStart.y + dragStart.h - nextH) : dragStart.y;
      it.w = nextW;
      it.h = nextH;
      positionItemEl(box, it);
    }
  });

  const stopAction = () => {
    if (mode === "move" || mode === "resize") {
      clearGuides();
      saveRefItems(items);
    }
    mode = "none";
    viewport.classList.remove("is-panning");
  };
  viewport.addEventListener("pointerup", stopAction);
  viewport.addEventListener("pointercancel", stopAction);

  // Drag & Drop картинок прямо на холст
  viewport.addEventListener("dragover", e => {
    e.preventDefault();
    viewport.classList.add("is-drag-over");
  });
  viewport.addEventListener("dragleave", () => viewport.classList.remove("is-drag-over"));
  viewport.addEventListener("drop", e => {
    e.preventDefault();
    viewport.classList.remove("is-drag-over");
    const pt = screenToWorld(e.clientX, e.clientY);
    const files = Array.from(e.dataTransfer?.files || []).filter(f => f.type.startsWith("image/"));
    files.forEach((f, i) => {
      void saveBinaryImage(f).then(p => addImageByPath(p, { x: pt.x + i * 24, y: pt.y + i * 24 }));
    });
  });

  // Вставка из буфера обмена Ctrl+V
  const onPaste = e => {
    if (!isOverlayActive()) return;
    if (["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName || "")) return;
    const imgItem = Array.from(e.clipboardData?.items || []).find(it => it.kind === "file" && it.type.startsWith("image/"));
    const file = imgItem?.getAsFile();
    if (!file) return;
    e.preventDefault();
    e.stopPropagation();
    void saveBinaryImage(file)
      .then(p => addImageByPath(p))
      .catch(err => notify("Ошибка вставки: " + (err?.message || err)));
  };
  document.addEventListener("paste", onPaste, true);

  viewport.addEventListener("wheel", e => {
    e.preventDefault();
    const rect = viewport.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    const nextScale = Math.max(0.05, Math.min(20, scale * factor));
    const ratio = nextScale / scale;
    panX = sx - (sx - panX) * ratio;
    panY = sy - (sy - panY) * ratio;
    scale = nextScale;
    applyTransform();
  }, { passive: false });

  const onKeyDown = e => {
    if (!isOverlayActive()) return;
    if (["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName || "")) return;
    if (e.key === "Escape") {
      e.preventDefault();
      closeOverlay();
    } else if ((e.key === "Delete" || e.key === "Backspace") && selectedId) {
      e.preventDefault();
      deleteSelected();
    }
  };
  window.addEventListener("keydown", onKeyDown);

  renderItems();
  fitToAll();
  overlay.focus({ preventScroll: true });
}

const results = el("div", root, "d3n-groups");

function renderNoteRow(parentList, note, currentTopicContext = "", rootTopic = "") {
  const row = el("div", parentList, "d3n-note-row");
  bindHoverPreview(row, note.path);

  row.addEventListener("click", e => {
    if (e.target.closest("button, a")) return;
    app.workspace.openLinkText(note.path, CURRENT, e.ctrlKey || e.metaKey);
  });
  row.addEventListener("auxclick", e => {
    if (e.button !== 1 || e.target.closest("button, a")) return;
    e.preventDefault();
    app.workspace.openLinkText(note.path, CURRENT, true);
  });

  const main = el("div", row, "d3n-note-main");
  const link = el("a", main, "d3n-note-link", note.title);
  link.title = note.title;
  openLink(link, note.path);

  const right = el("div", row, "d3n-note-right");

  const extraTopics = (rootTopic ? note.topics.filter(t => topicParts(t)[0] !== rootTopic) : note.topics)
    .filter(t => t !== currentTopicContext);

  for (const t of extraTopics.slice(0, 1)) {
    el("span", right, "d3n-mini-tag", t);
  }

  showSourceBadge(right, note.source);

  if (note.hasImages) {
    const inspectBtn = iconButton(right, "workflow", "", e => {
      e.stopPropagation();
      openNodeInspector(note.file);
    }, "d3n-inspect-btn", 14);
    inspectBtn.title = "Открыть схему заметки в 3D Spatial Hub";
    inspectBtn.setAttribute("aria-label", "Открыть схему заметки");
  }
}

function renderTopicTree(parentBox, allTopicNotes, rootTopic, progKey) {
  const tree = { path: rootTopic, name: rootTopic, direct: new Map(), all: new Map(), children: new Map() };

  for (const note of allTopicNotes) {
    const paths = note.topicPaths.filter(p => p === rootTopic || p.startsWith(rootTopic + "/"));
    const leaves = paths.filter(p => !paths.some(other => other.startsWith(p + "/")));
    for (const path of leaves) {
      let node = tree;
      node.all.set(note.path, note);
      const parts = topicParts(path);
      for (let idx = 1; idx < parts.length; idx++) {
        const subName = parts[idx];
        if (!node.children.has(subName)) {
          node.children.set(subName, {
            path: node.path + "/" + subName,
            name: subName,
            direct: new Map(),
            all: new Map(),
            children: new Map()
          });
        }
        node = node.children.get(subName);
        node.all.set(note.path, note);
      }
      node.direct.set(note.path, note);
    }
  }

  function drawNode(host, node) {
    if (node.direct.size > 0) {
      const listHost = el("div", host, "d3n-note-list");
      for (const note of node.direct.values()) {
        renderNoteRow(listHost, note, node.path, rootTopic);
      }
    }

    const children = [...node.children.values()].sort((a, b) => b.all.size - a.all.size || compare(a.name, b.name));
    for (const child of children) {
      const details = el("details", host, "d3n-tree-folder");
      const storageKey = JSON.stringify(["topic-tree", progKey, child.path]);
      details.open = openState[storageKey] !== false;

      const summary = el("summary", details, "d3n-tree-summary");
      const sumLeft = el("span", summary, "d3n-tree-sum-left");
      renderLucideIcon(sumLeft, "folder", 13, "d3n-tree-ico");
      el("span", sumLeft, "d3n-tree-name", child.name);
      el("span", summary, "d3n-topic-cnt", child.all.size);

      details.addEventListener("toggle", () => {
        openState[storageKey] = details.open;
        persist();
      });

      const content = el("div", details, "d3n-tree-content");
      drawNode(content, child);
    }
  }

  drawNode(parentBox, tree);
}

function render() {
  const notes = readNotes().sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return b.mtime - a.mtime || compare(a.title, b.title);
  });

  const programsCount = new Set(notes.flatMap(n => n.programs)).size;
  totalLabel.textContent = notes.length + " заметок · " + programsCount + " прогр.";

  results.replaceChildren();

  if (!notes.length) {
    el("div", results, "d3n-empty", "Пока нет заметок с направлением 3D. Создай их в 3D Spatial Hub.");
    return;
  }

  const grouped = new Map();
  for (const note of notes) {
    const keys = note.programs.length ? note.programs : ["__none__"];
    for (const key of keys) {
      if (!grouped.has(key)) grouped.set(key, []);
      grouped.get(key).push(note);
    }
  }

  const keys = [...grouped.keys()].sort((a, b) => {
    if (a === "__none__") return 1;
    if (b === "__none__") return -1;
    return grouped.get(b).length - grouped.get(a).length || compare(a, b);
  });

  keys.forEach((progKey, index) => {
    const progNotes = grouped.get(progKey);
    const groupColor = progKey === "__none__" ? "var(--text-muted)" : getProgColor(progKey);
    const details = el("details", results, "d3n-group");
    details.style.setProperty("--group-color", groupColor);

    const fallbackOpen = index < 3 && (progKey !== "__none__" || keys.length === 1);
    details.open = Object.prototype.hasOwnProperty.call(openState, progKey) ? !!openState[progKey] : fallbackOpen;

    const summary = el("summary", details);
    const nameWrap = el("span", summary, "d3n-group-name");
    if (progKey !== "__none__") el("span", nameWrap, "d3n-dot");
    el("span", nameWrap, "", progKey === "__none__" ? "Без программы" : progKey);
    el("span", summary, "d3n-count", progNotes.length);

    const body = el("div", details, "d3n-group-body");
    const topicGrid = el("div", body, "d3n-topic-grid");

    const byTopic = new Map();
    const noTopicList = [];

    for (const n of progNotes) {
      if (!n.topics.length) {
        noTopicList.push(n);
        continue;
      }
      for (const t of n.topics) {
        if (!byTopic.has(t)) byTopic.set(t, []);
        byTopic.get(t).push(n);
      }
    }

    const topicKeys = [...byTopic.keys()].sort((a, b) => byTopic.get(b).length - byTopic.get(a).length || compare(a, b));

    for (const tKey of topicKeys) {
      const tNotes = byTopic.get(tKey);
      const box = el("div", topicGrid, "d3n-topic-box");
      const head = el("div", box, "d3n-topic-head");
      el("span", head, "d3n-topic-title", tKey);
      el("span", head, "d3n-topic-cnt", tNotes.length);

      renderTopicTree(box, tNotes, tKey, progKey);
    }

    if (noTopicList.length > 0) {
      const box = el("div", topicGrid, "d3n-topic-box is-untagged-box");
      const head = el("div", box, "d3n-topic-head");
      el("span", head, "d3n-topic-title", "Без темы");
      el("span", head, "d3n-topic-cnt", noTopicList.length);
      const noteList = el("div", box, "d3n-note-list");
      for (const n of noTopicList) renderNoteRow(noteList, n, "__untagged__", progKey);
    }

    details.addEventListener("toggle", () => {
      openState[progKey] = details.open;
      persist();
    });
  });
}

render();