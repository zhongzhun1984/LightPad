const THEME_PRESETS = {
  exam: {
    label: "考试 / 学习",
    prompt: "学习 考试 纸张 网格 笔记 简洁",
    palette: ["#0b1220", "#14304f", "#2a6ad9", "#7cd2ff", "#ffffff"],
    motif: "grid",
  },
  newyear: {
    label: "新年短期规划",
    prompt: "新年 红色 金色 灯笼 烟花 喜庆 手帐",
    palette: ["#1b0b0b", "#5a1414", "#d92a2a", "#f7c948", "#fff4e6"],
    motif: "confetti",
  },
  event: {
    label: "活动主题",
    prompt: "活动 海报 灯光 节奏 票根 装饰",
    palette: ["#0b0d12", "#1b1530", "#7c3aed", "#22d3ee", "#f8fafc"],
    motif: "spotlight",
  },
  custom: {
    label: "自定义提示词",
    prompt: "",
    palette: ["#0b0d12", "#111827", "#2563eb", "#22c55e", "#f8fafc"],
    motif: "abstract",
  },
};

const STORAGE_KEY = "calendar_notes_projects_v1";

const DEFAULT_CELL_STYLE = {
  cellBgColor: "#ffffff",
  cellBgOpacity: 86,
  headBgColor: "#000000",
  headBgOpacity: 6,
  textColor: "#111111",
  headTextColor: "#111111",
  fontFamily: "var(--font)",
  fontSize: 13,
};

const el = (id) => document.getElementById(id);

const dom = {
  themeSelect: el("themeSelect"),
  customPromptWrap: el("customPromptWrap"),
  customPrompt: el("customPrompt"),
  bgUpload: el("bgUpload"),
  startDate: el("startDate"),
  endDate: el("endDate"),
  generateBtn: el("generateBtn"),
  saveBtn: el("saveBtn"),
  newBtn: el("newBtn"),
  savedSelect: el("savedSelect"),
  loadBtn: el("loadBtn"),
  deleteBtn: el("deleteBtn"),
  status: el("status"),
  calendar: el("calendar"),
  bgLayer: el("bgLayer"),
  previewMeta: el("previewMeta"),
  printArea: el("printArea"),
  printBtn: el("printBtn"),
  cellBgColor: el("cellBgColor"),
  cellBgOpacity: el("cellBgOpacity"),
  cellBgOpacityValue: el("cellBgOpacityValue"),
  cellHeadBgColor: el("cellHeadBgColor"),
  cellHeadBgOpacity: el("cellHeadBgOpacity"),
  cellHeadBgOpacityValue: el("cellHeadBgOpacityValue"),
  cellTextColor: el("cellTextColor"),
  cellHeadTextColor: el("cellHeadTextColor"),
  cellFontFamily: el("cellFontFamily"),
  cellFontSize: el("cellFontSize"),
  cellFontSizeValue: el("cellFontSizeValue"),
};

const state = {
  currentId: null,
  current: null,
  autosaveTimer: null,
};

function nowIso() {
  return new Date().toISOString();
}

function uuid() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  const s4 = () => Math.floor((1 + Math.random()) * 0x10000).toString(16).slice(1);
  return `${s4()}${s4()}-${s4()}-${s4()}-${s4()}-${s4()}${s4()}${s4()}`;
}

function setStatus(message) {
  dom.status.textContent = message || "";
}

function clampNumber(value, min, max) {
  const n = Number(value);
  if (Number.isNaN(n)) return min;
  return Math.min(max, Math.max(min, n));
}

function hexToRgb(hex) {
  const s = String(hex || "").trim();
  const m = /^#?([0-9a-f]{6})$/i.exec(s);
  if (!m) return null;
  const v = m[1];
  const r = parseInt(v.slice(0, 2), 16);
  const g = parseInt(v.slice(2, 4), 16);
  const b = parseInt(v.slice(4, 6), 16);
  return { r, g, b };
}

function rgbaFromHex(hex, opacityPercent) {
  const rgb = hexToRgb(hex) || hexToRgb(DEFAULT_CELL_STYLE.cellBgColor);
  const a = clampNumber(opacityPercent, 0, 100) / 100;
  return `rgba(${rgb.r},${rgb.g},${rgb.b},${a})`;
}

function normalizeProject(project) {
  const p = project && typeof project === "object" ? project : {};
  const styles = p.styles && typeof p.styles === "object" ? p.styles : {};
  p.notes = p.notes && typeof p.notes === "object" ? p.notes : {};
  p.styles = {
    ...DEFAULT_CELL_STYLE,
    ...styles,
  };
  p.styles.cellBgOpacity = clampNumber(p.styles.cellBgOpacity, 0, 100);
  p.styles.headBgOpacity = clampNumber(p.styles.headBgOpacity, 0, 60);
  p.styles.fontSize = clampNumber(p.styles.fontSize, 10, 20);
  p.styles.cellBgColor = hexToRgb(p.styles.cellBgColor) ? p.styles.cellBgColor : DEFAULT_CELL_STYLE.cellBgColor;
  p.styles.headBgColor = hexToRgb(p.styles.headBgColor) ? p.styles.headBgColor : DEFAULT_CELL_STYLE.headBgColor;
  p.styles.textColor = hexToRgb(p.styles.textColor) ? p.styles.textColor : DEFAULT_CELL_STYLE.textColor;
  p.styles.headTextColor = hexToRgb(p.styles.headTextColor) ? p.styles.headTextColor : DEFAULT_CELL_STYLE.headTextColor;
  p.styles.fontFamily = String(p.styles.fontFamily || DEFAULT_CELL_STYLE.fontFamily);
  return p;
}

function applyCellStyle(project) {
  const p = normalizeProject(project);
  const s = p.styles;
  dom.printArea.style.setProperty("--cell-bg", rgbaFromHex(s.cellBgColor, s.cellBgOpacity));
  dom.printArea.style.setProperty("--cell-head-bg", rgbaFromHex(s.headBgColor, s.headBgOpacity));
  dom.printArea.style.setProperty("--cell-text", s.textColor);
  dom.printArea.style.setProperty("--cell-head-text", s.headTextColor);
  dom.printArea.style.setProperty("--cell-font-family", s.fontFamily);
  dom.printArea.style.setProperty("--cell-font-size", `${s.fontSize}px`);
}

function syncStyleControlsFromProject(project) {
  const p = normalizeProject(project);
  const s = p.styles;
  dom.cellBgColor.value = s.cellBgColor;
  dom.cellBgOpacity.value = String(s.cellBgOpacity);
  dom.cellBgOpacityValue.textContent = String(s.cellBgOpacity);
  dom.cellHeadBgColor.value = s.headBgColor;
  dom.cellHeadBgOpacity.value = String(s.headBgOpacity);
  dom.cellHeadBgOpacityValue.textContent = String(s.headBgOpacity);
  dom.cellTextColor.value = s.textColor;
  dom.cellHeadTextColor.value = s.headTextColor;
  dom.cellFontFamily.value = s.fontFamily;
  dom.cellFontSize.value = String(s.fontSize);
  dom.cellFontSizeValue.textContent = String(s.fontSize);
}

function loadAll() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return {};
    return parsed;
  } catch {
    return {};
  }
}

function saveAll(projects) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
}

function listProjects() {
  const projects = loadAll();
  const list = Object.entries(projects).map(([id, p]) => ({
    id,
    name: p?.name || id,
    updatedAt: p?.updatedAt || p?.createdAt || "",
  }));
  list.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
  return list;
}

function refreshSavedSelect() {
  const items = listProjects();
  dom.savedSelect.innerHTML = "";
  if (items.length === 0) {
    const opt = document.createElement("option");
    opt.value = "";
    opt.textContent = "暂无已保存笔记";
    dom.savedSelect.appendChild(opt);
    dom.savedSelect.disabled = true;
    return;
  }
  dom.savedSelect.disabled = false;
  for (const item of items) {
    const opt = document.createElement("option");
    opt.value = item.id;
    opt.textContent = item.name;
    dom.savedSelect.appendChild(opt);
  }
}

function formatDateYmd(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function parseDateInput(value) {
  if (!value) return null;
  const [y, m, d] = value.split("-").map((v) => Number(v));
  if (!y || !m || !d) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (Number.isNaN(dt.getTime())) return null;
  return dt;
}

function daysBetweenInclusive(startUtc, endUtc) {
  const ms = 24 * 60 * 60 * 1000;
  const diff = Math.floor((endUtc.getTime() - startUtc.getTime()) / ms);
  return diff + 1;
}

function addDaysUtc(d, n) {
  const ms = 24 * 60 * 60 * 1000;
  return new Date(d.getTime() + n * ms);
}

function weekdayZh(d) {
  const map = ["日", "一", "二", "三", "四", "五", "六"];
  return map[d.getUTCDay()];
}

function hashStringToSeed(input) {
  const str = String(input || "");
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(a) {
  let t = a >>> 0;
  return function () {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function pick(arr, rnd) {
  return arr[Math.floor(rnd() * arr.length)];
}

function svgBackground({ width, height, palette, motif, prompt }) {
  const seed = hashStringToSeed(`${motif}|${prompt}|${palette.join(",")}`);
  const rnd = mulberry32(seed);
  const bg1 = palette[0];
  const bg2 = palette[1] || palette[0];
  const accent1 = palette[2] || palette[0];
  const accent2 = palette[3] || accent1;
  const paper = palette[4] || "#ffffff";

  const defs = `
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="${bg2}" stop-opacity="1"/>
        <stop offset="1" stop-color="${bg1}" stop-opacity="1"/>
      </linearGradient>
      <radialGradient id="r1" cx="25%" cy="20%" r="80%">
        <stop offset="0" stop-color="${accent2}" stop-opacity=".35"/>
        <stop offset="1" stop-color="${accent2}" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="r2" cx="80%" cy="15%" r="75%">
        <stop offset="0" stop-color="${accent1}" stop-opacity=".28"/>
        <stop offset="1" stop-color="${accent1}" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="r3" cx="70%" cy="85%" r="80%">
        <stop offset="0" stop-color="${paper}" stop-opacity=".20"/>
        <stop offset="1" stop-color="${paper}" stop-opacity="0"/>
      </radialGradient>
      <filter id="blur" x="-20%" y="-20%" width="140%" height="140%">
        <feGaussianBlur stdDeviation="18"/>
      </filter>
    </defs>
  `;

  const base = `
    <rect width="${width}" height="${height}" fill="url(#g)"/>
    <rect width="${width}" height="${height}" fill="url(#r1)"/>
    <rect width="${width}" height="${height}" fill="url(#r2)"/>
    <rect width="${width}" height="${height}" fill="url(#r3)"/>
  `;

  let overlay = "";
  if (motif === "grid") {
    const step = 44;
    const lineOpacity = 0.14;
    let lines = "";
    for (let x = 0; x <= width; x += step) {
      lines += `<line x1="${x}" y1="0" x2="${x}" y2="${height}" stroke="${paper}" stroke-opacity="${lineOpacity}" stroke-width="1"/>`;
    }
    for (let y = 0; y <= height; y += step) {
      lines += `<line x1="0" y1="${y}" x2="${width}" y2="${y}" stroke="${paper}" stroke-opacity="${lineOpacity}" stroke-width="1"/>`;
    }
    overlay += `<g filter="url(#blur)" opacity=".9">${lines}</g>`;
  } else if (motif === "confetti") {
    let shapes = "";
    const n = 70;
    for (let i = 0; i < n; i++) {
      const x = Math.floor(rnd() * width);
      const y = Math.floor(rnd() * height);
      const w = 6 + Math.floor(rnd() * 16);
      const h = 4 + Math.floor(rnd() * 14);
      const rot = Math.floor(rnd() * 360);
      const c = pick([accent1, accent2, paper], rnd);
      const o = 0.35 + rnd() * 0.35;
      shapes += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="${c}" fill-opacity="${o}" transform="rotate(${rot} ${x} ${y})"/>`;
    }
    overlay += `<g>${shapes}</g>`;
    overlay += `<g opacity=".35">
      <circle cx="${Math.floor(width * 0.82)}" cy="${Math.floor(height * 0.16)}" r="140" fill="${accent2}"/>
      <circle cx="${Math.floor(width * 0.2)}" cy="${Math.floor(height * 0.1)}" r="110" fill="${accent1}"/>
    </g>`;
  } else if (motif === "spotlight") {
    const cx = Math.floor(width * (0.15 + rnd() * 0.7));
    const cy = Math.floor(height * (0.1 + rnd() * 0.25));
    const beams = `
      <g opacity=".35">
        <path d="M ${cx} ${cy} L ${Math.floor(width * 0.02)} ${height} L ${Math.floor(width * 0.30)} ${height} Z" fill="${accent2}"/>
        <path d="M ${cx} ${cy} L ${Math.floor(width * 0.25)} ${height} L ${Math.floor(width * 0.55)} ${height} Z" fill="${accent1}"/>
        <path d="M ${cx} ${cy} L ${Math.floor(width * 0.50)} ${height} L ${Math.floor(width * 0.85)} ${height} Z" fill="${paper}"/>
      </g>
    `;
    overlay += beams;
    let dots = "";
    for (let i = 0; i < 48; i++) {
      const x = Math.floor(rnd() * width);
      const y = Math.floor(rnd() * height);
      const r = 2 + Math.floor(rnd() * 10);
      const c = pick([accent1, accent2, paper], rnd);
      dots += `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" fill-opacity="${0.08 + rnd() * 0.18}"/>`;
    }
    overlay += `<g>${dots}</g>`;
  } else {
    let blobs = "";
    for (let i = 0; i < 6; i++) {
      const x = Math.floor(rnd() * width);
      const y = Math.floor(rnd() * height);
      const r = 120 + Math.floor(rnd() * 260);
      const c = pick([accent1, accent2, paper], rnd);
      blobs += `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" fill-opacity="${0.10 + rnd() * 0.16}" filter="url(#blur)"/>`;
    }
    overlay += `<g>${blobs}</g>`;
  }

  const safePrompt = String(prompt || "").slice(0, 60).replace(/[<>&"]/g, "");
  const caption = safePrompt
    ? `<text x="${width - 22}" y="${height - 18}" text-anchor="end" font-family="ui-sans-serif, system-ui" font-size="14" fill="${paper}" fill-opacity=".45">${safePrompt}</text>`
    : "";

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
      ${defs}
      ${base}
      ${overlay}
      ${caption}
    </svg>
  `.trim();

  const encoded = encodeURIComponent(svg)
    .replace(/%0A/g, "")
    .replace(/%20/g, " ")
    .replace(/%3D/g, "=")
    .replace(/%3A/g, ":")
    .replace(/%2F/g, "/")
    .replace(/%2C/g, ",");
  return `url("data:image/svg+xml,${encoded}")`;
}

function applyBackground(project) {
  if (!project) return;
  if (project.bgImageDataUrl) {
    dom.bgLayer.style.backgroundImage = `url("${project.bgImageDataUrl}")`;
    return;
  }
  const preset = THEME_PRESETS[project.theme] || THEME_PRESETS.exam;
  const prompt = project.theme === "custom" ? project.prompt : preset.prompt;
  const palette = preset.palette;
  dom.bgLayer.style.backgroundImage = svgBackground({
    width: 1400,
    height: 900,
    palette,
    motif: preset.motif,
    prompt,
  });
}

function applyAppearance(project) {
  applyBackground(project);
  applyCellStyle(project);
}

function ensureCurrentProject() {
  if (state.current) return state.current;
  const theme = dom.themeSelect.value || "exam";
  const preset = THEME_PRESETS[theme] || THEME_PRESETS.exam;
  const p = {
    name: `${preset.label} · 未命名`,
    theme,
    prompt: theme === "custom" ? String(dom.customPrompt.value || "") : "",
    startDate: dom.startDate.value || "",
    endDate: dom.endDate.value || "",
    notes: {},
    styles: { ...DEFAULT_CELL_STYLE },
    createdAt: nowIso(),
    updatedAt: nowIso(),
    bgImageDataUrl: "",
  };
  state.currentId = state.currentId || uuid();
  state.current = p;
  return p;
}

function buildProjectName(project) {
  const preset = THEME_PRESETS[project.theme] || THEME_PRESETS.exam;
  const range = project.startDate && project.endDate ? `${project.startDate}~${project.endDate}` : "未选择日期";
  const tag = project.theme === "custom" && project.prompt ? ` · ${project.prompt.slice(0, 10)}` : "";
  return `${preset.label} · ${range}${tag}`;
}

function validateRange(startUtc, endUtc) {
  if (!startUtc || !endUtc) return { ok: false, message: "请先选择开始与结束日期。" };
  if (endUtc.getTime() < startUtc.getTime()) return { ok: false, message: "结束日期不能早于开始日期。" };
  const total = daysBetweenInclusive(startUtc, endUtc);
  if (total > 370) return { ok: false, message: `日期过长（${total}天），建议控制在 370 天以内。` };
  return { ok: true, total };
}

function renderCalendar(project) {
  dom.calendar.innerHTML = "";
  dom.previewMeta.textContent = "";
  if (!project?.startDate || !project?.endDate) return;
  normalizeProject(project);
  const startUtc = parseDateInput(project.startDate);
  const endUtc = parseDateInput(project.endDate);
  const valid = validateRange(startUtc, endUtc);
  if (!valid.ok) {
    setStatus(valid.message);
    return;
  }

  const total = valid.total;
  const frag = document.createDocumentFragment();
  for (let i = 0; i < total; i++) {
    const d = addDaysUtc(startUtc, i);
    const key = formatDateYmd(d);
    const cell = document.createElement("div");
    cell.className = "cell";
    cell.dataset.date = key;

    const head = document.createElement("div");
    head.className = "cell__head";
    const left = document.createElement("div");
    left.textContent = key;
    const right = document.createElement("div");
    right.className = "cell__dow";
    right.textContent = `周${weekdayZh(d)}`;
    head.appendChild(left);
    head.appendChild(right);

    const body = document.createElement("div");
    body.className = "cell__body";
    const ta = document.createElement("textarea");
    ta.className = "cell__text";
    ta.rows = 6;
    ta.value = project.notes?.[key] || "";
    ta.addEventListener("input", () => {
      project.notes[key] = ta.value;
      scheduleAutosave();
    });
    body.appendChild(ta);

    cell.appendChild(head);
    cell.appendChild(body);
    frag.appendChild(cell);
  }

  dom.calendar.appendChild(frag);
  dom.previewMeta.textContent = `${project.startDate} ~ ${project.endDate} · ${total} 天`;
  applyAppearance(project);
  setStatus("");
}

function scheduleAutosave() {
  if (state.autosaveTimer) clearTimeout(state.autosaveTimer);
  state.autosaveTimer = setTimeout(() => {
    state.autosaveTimer = null;
    persistCurrent("已自动保存");
  }, 800);
}

function persistCurrent(successMessage) {
  const project = ensureCurrentProject();
  normalizeProject(project);
  project.theme = dom.themeSelect.value || project.theme;
  project.prompt = project.theme === "custom" ? String(dom.customPrompt.value || "") : "";
  project.startDate = dom.startDate.value || "";
  project.endDate = dom.endDate.value || "";
  project.updatedAt = nowIso();
  project.name = buildProjectName(project);
  try {
    const all = loadAll();
    all[state.currentId] = project;
    saveAll(all);
    refreshSavedSelect();
    if (successMessage) setStatus(successMessage);
  } catch {
    setStatus("保存失败：可能是浏览器存储空间不足或被禁用。");
  }
}

function resetFormTo(project) {
  normalizeProject(project);
  dom.themeSelect.value = project.theme || "exam";
  dom.customPrompt.value = project.prompt || "";
  dom.customPromptWrap.classList.toggle("is-hidden", dom.themeSelect.value !== "custom");
  dom.startDate.value = project.startDate || "";
  dom.endDate.value = project.endDate || "";
  dom.bgUpload.value = "";
  state.current = project;
  syncStyleControlsFromProject(project);
  applyAppearance(project);
  renderCalendar(project);
}

function newProject() {
  state.currentId = uuid();
  state.current = null;
  dom.bgUpload.value = "";
  dom.calendar.innerHTML = "";
  dom.previewMeta.textContent = "";
  const project = ensureCurrentProject();
  syncStyleControlsFromProject(project);
  applyAppearance(project);
  setStatus("已新建");
}

async function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("read_failed"));
    reader.onload = () => resolve(String(reader.result || ""));
    reader.readAsDataURL(file);
  });
}

function updateThemeUi() {
  dom.customPromptWrap.classList.toggle("is-hidden", dom.themeSelect.value !== "custom");
  const project = ensureCurrentProject();
  normalizeProject(project);
  project.theme = dom.themeSelect.value;
  project.prompt = project.theme === "custom" ? String(dom.customPrompt.value || "") : "";
  applyAppearance(project);
  scheduleAutosave();
}

function updateStyleFromControls() {
  const project = ensureCurrentProject();
  normalizeProject(project);
  project.styles.cellBgColor = dom.cellBgColor.value;
  project.styles.cellBgOpacity = clampNumber(dom.cellBgOpacity.value, 0, 100);
  project.styles.headBgColor = dom.cellHeadBgColor.value;
  project.styles.headBgOpacity = clampNumber(dom.cellHeadBgOpacity.value, 0, 60);
  project.styles.textColor = dom.cellTextColor.value;
  project.styles.headTextColor = dom.cellHeadTextColor.value;
  project.styles.fontFamily = String(dom.cellFontFamily.value || DEFAULT_CELL_STYLE.fontFamily);
  project.styles.fontSize = clampNumber(dom.cellFontSize.value, 10, 20);

  dom.cellBgOpacityValue.textContent = String(project.styles.cellBgOpacity);
  dom.cellHeadBgOpacityValue.textContent = String(project.styles.headBgOpacity);
  dom.cellFontSizeValue.textContent = String(project.styles.fontSize);

  applyCellStyle(project);
  scheduleAutosave();
}

function initDefaults() {
  const today = new Date();
  const y = today.getFullYear();
  const m = String(today.getMonth() + 1).padStart(2, "0");
  const d = String(today.getDate()).padStart(2, "0");
  dom.startDate.value = `${y}-${m}-${d}`;
  dom.endDate.value = `${y}-${m}-${d}`;
  const project = ensureCurrentProject();
  syncStyleControlsFromProject(project);
  applyAppearance(project);
  refreshSavedSelect();
}

dom.themeSelect.addEventListener("change", () => updateThemeUi());
dom.customPrompt.addEventListener("input", () => updateThemeUi());
dom.cellBgColor.addEventListener("input", () => updateStyleFromControls());
dom.cellBgOpacity.addEventListener("input", () => updateStyleFromControls());
dom.cellHeadBgColor.addEventListener("input", () => updateStyleFromControls());
dom.cellHeadBgOpacity.addEventListener("input", () => updateStyleFromControls());
dom.cellTextColor.addEventListener("input", () => updateStyleFromControls());
dom.cellHeadTextColor.addEventListener("input", () => updateStyleFromControls());
dom.cellFontFamily.addEventListener("change", () => updateStyleFromControls());
dom.cellFontSize.addEventListener("input", () => updateStyleFromControls());

dom.bgUpload.addEventListener("change", async () => {
  const file = dom.bgUpload.files?.[0];
  if (!file) return;
  if (file.size > 2_800_000) {
    setStatus("图片较大，可能导致保存失败；建议换小一点的图片。");
  }
  try {
    const dataUrl = await readFileAsDataUrl(file);
    const project = ensureCurrentProject();
    normalizeProject(project);
    project.bgImageDataUrl = dataUrl;
    applyAppearance(project);
    scheduleAutosave();
    setStatus("已应用自定义背景");
  } catch {
    setStatus("读取图片失败。");
  }
});

dom.generateBtn.addEventListener("click", () => {
  const project = ensureCurrentProject();
  normalizeProject(project);
  project.theme = dom.themeSelect.value || "exam";
  project.prompt = project.theme === "custom" ? String(dom.customPrompt.value || "") : "";
  project.startDate = dom.startDate.value || "";
  project.endDate = dom.endDate.value || "";
  renderCalendar(project);
});

dom.saveBtn.addEventListener("click", () => persistCurrent("已保存"));

dom.newBtn.addEventListener("click", () => newProject());

dom.loadBtn.addEventListener("click", () => {
  const id = dom.savedSelect.value;
  if (!id) return;
  const all = loadAll();
  const project = all[id];
  if (!project) {
    setStatus("找不到该笔记。");
    refreshSavedSelect();
    return;
  }
  state.currentId = id;
  resetFormTo(project);
  setStatus("已打开");
});

dom.deleteBtn.addEventListener("click", () => {
  const id = dom.savedSelect.value;
  if (!id) return;
  const all = loadAll();
  if (!all[id]) return;
  delete all[id];
  try {
    saveAll(all);
    refreshSavedSelect();
    if (state.currentId === id) {
      newProject();
      setStatus("已删除并新建");
    } else {
      setStatus("已删除");
    }
  } catch {
    setStatus("删除失败。");
  }
});

dom.printBtn.addEventListener("click", () => window.print());

initDefaults();
