"use strict";

const NODE_WIDTH = 800;
const NODE_HEIGHT = NODE_WIDTH * 9 / 16;
const PASTE_OFFSET = 52;
const CONNECTION_SNAP_RADIUS = 44;
const MIN_SCALE = 0.05;
const MAX_SCALE = 32;
const ZOOM_STEP = 1.2;
const KIE_SETTINGS_STORAGE_KEY = "canvas:kie-settings:v1";
const KIE_TOKEN_STORAGE_KEY = "canvas:kie-api-key:v1";
const KIE_CONFIG_FILE = "kie-image2.json";
const KIE_CREATE_TASK_PATH = "api/v1/jobs/createTask";
const KIE_TASK_DETAILS_PATH = "api/v1/jobs/recordInfo";
const KIE_FILE_UPLOAD_PATH = "api/file-stream-upload";
const KIE_POLL_INTERVAL_MS = 2000;
const KIE_POLL_TIMEOUT_MS = 15 * 60 * 1000;
const KIE_RATIOS = Object.freeze([
  "auto", "1:1", "3:2", "2:3", "4:3", "3:4", "5:4", "4:5",
  "16:9", "9:16", "2:1", "1:2", "3:1", "1:3", "21:9", "9:21",
]);
const KIE_RESOLUTIONS = Object.freeze(["1K", "2K", "4K"]);
const KIE_QUALITIES = Object.freeze(["low", "medium", "high", "xhigh", "max", "auto"]);
const MART_TOKEN_STORAGE_KEY = "canvas:mart-api-key:v1";
const MART_CONFIG_FILE = "mart-image2.json";
const MART_GENERATIONS_PATH = "v1/images/generations";
const MART_TASKS_PATH = "v1/tasks";
const MART_UPLOAD_PATH = "v1/uploads/images?retention_days=3";
const MART_POLL_INTERVAL_MS = 3000;
const MART_POLL_TIMEOUT_MS = 22 * 60 * 1000;
const MART_EXT_RATIOS = Object.freeze([
  "auto", "1:1", "3:2", "2:3", "4:3", "3:4",
  "5:4", "4:5", "16:9", "9:16", "21:9",
]);
const MART_STANDARD_RATIOS = Object.freeze([
  ...MART_EXT_RATIOS, "2:1", "1:2", "3:1", "1:3", "9:21",
]);
const MART_RESOLUTIONS = Object.freeze(["1k", "2k", "4k"]);
const MART_QUALITIES = Object.freeze(["auto", "low", "medium", "high", "xhigh", "max"]);
const MART_COMPLEXITIES = Object.freeze([
  { id: "default", label: "默认" },
  { id: "low", label: "low" },
  { id: "medium", label: "medium" },
  { id: "high", label: "high" },
]);
const MART_OUTPUT_FORMATS = Object.freeze(["png", "jpeg", "webp"]);
const MART_MODELS = Object.freeze([
  { id: "gpt-image-2.6-sunburst", label: "标准版 · Sunburst（按 Token）", model: "gpt-image-2.6-sunburst", version: null, isExt: false },
  { id: "gpt-image-2.6-ext:sunburst", label: "Ext · Sunburst（按张）", model: "gpt-image-2.6-ext", version: "sunburst", isExt: true },
]);
const DEFAULT_MART_CONFIG = Object.freeze({
  version: 1,
  baseUrl: "https://api.apimart.ai",
  uploadMode: "upload",
  defaultModelId: "gpt-image-2.6-sunburst",
  defaults: {
    resolution: "2k",
    aspectRatio: "3:4",
    quality: "high",
    complexity: "default",
    outputFormat: "png",
  },
});

const viewport = document.getElementById("canvasViewport");
const panLayer = document.getElementById("canvasPanLayer");
const surface = document.getElementById("canvasSurface");
const emptyGuide = document.getElementById("emptyGuide");
const connectionLayer = document.getElementById("connectionLayer");
const connectionList = document.getElementById("connectionList");
const connectionDraft = document.getElementById("connectionDraft");
const selectionMarquee = document.getElementById("selectionMarquee");
const contextMenu = document.getElementById("contextMenu");
const connectionContextMenu = document.getElementById("connectionContextMenu");
const deleteConnectionButton = document.getElementById("deleteConnectionButton");
const createImageNodeButton = document.getElementById("createImageNodeButton");
const createTextNodeButton = document.getElementById("createTextNodeButton");
const createKieNodeButton = document.getElementById("createKieNodeButton");
const createMartNodeButton = document.getElementById("createMartNodeButton");
const selectAllNodesButton = document.getElementById("selectAllNodesButton");
const copyNodesButton = document.getElementById("copyNodesButton");
const pasteNodesButton = document.getElementById("pasteNodesButton");
const fitButton = document.getElementById("fitButton");
const promptGuideButton = document.getElementById("promptGuideButton");
const promptGuideDialog = document.getElementById("promptGuideDialog");
const promptGuideFrame = document.getElementById("promptGuideFrame");
const settingsButton = document.getElementById("settingsButton");
const zoomOutButton = document.getElementById("zoomOutButton");
const zoomInButton = document.getElementById("zoomInButton");
const zoomResetButton = document.getElementById("zoomResetButton");
const dropOverlay = document.getElementById("dropOverlay");
const previewDialog = document.getElementById("previewDialog");
const previewImage = document.getElementById("previewImage");
const previewCaption = document.getElementById("previewCaption");
const previewCloseButton = document.getElementById("previewCloseButton");
const settingsDialog = document.getElementById("settingsDialog");
const settingsNav = document.getElementById("settingsNav");
const settingsPanels = document.getElementById("settingsPanels");
const settingsTabKie = document.getElementById("settingsTabKie");
const kieNavStatus = document.getElementById("kieNavStatus");
const settingsTabMart = document.getElementById("settingsTabMart");
const martNavStatus = document.getElementById("martNavStatus");
const settingsCloseButton = document.getElementById("settingsCloseButton");
const settingsCancelButton = document.getElementById("settingsCancelButton");
const settingsSaveButton = document.getElementById("settingsSaveButton");
const kieBaseUrl = document.getElementById("kieBaseUrl");
const kieUploadBaseUrl = document.getElementById("kieUploadBaseUrl");
const kieApiKey = document.getElementById("kieApiKey");
const kieApiKeyClear = document.getElementById("kieApiKeyClear");
const settingsMessage = document.getElementById("settingsMessage");
const kieModelGroups = document.getElementById("kieModelGroups");
const kieModelGroupTemplate = document.getElementById("kieModelGroupTemplate");
const kieAddModelGroup = document.getElementById("kieAddModelGroup");
const kieDefaultResolution = document.getElementById("kieDefaultResolution");
const kieDefaultRatio = document.getElementById("kieDefaultRatio");
const kieDefaultQuality = document.getElementById("kieDefaultQuality");
const kieConfigNotice = document.getElementById("kieConfigNotice");
const martBaseUrl = document.getElementById("martBaseUrl");
const martApiKey = document.getElementById("martApiKey");
const martApiKeyClear = document.getElementById("martApiKeyClear");
const martUploadMode = document.getElementById("martUploadMode");
const martDefaultModel = document.getElementById("martDefaultModel");
const martDefaultResolution = document.getElementById("martDefaultResolution");
const martDefaultRatio = document.getElementById("martDefaultRatio");
const martDefaultQuality = document.getElementById("martDefaultQuality");
const martDefaultComplexity = document.getElementById("martDefaultComplexity");
const martOutputFormat = document.getElementById("martOutputFormat");
const martConfigNotice = document.getElementById("martConfigNotice");
const martSettingsMessage = document.getElementById("martSettingsMessage");
const generationDetailsDialog = document.getElementById("generationDetailsDialog");
const generationDetailsProvider = document.getElementById("generationDetailsProvider");
const generationDetailsTitle = document.getElementById("generationDetailsTitle");
const generationDetailsClose = document.getElementById("generationDetailsClose");
const generationDetailsSummary = document.getElementById("generationDetailsSummary");
const generationDetailsStatus = document.getElementById("generationDetailsStatus");
const generationDetailsElapsed = document.getElementById("generationDetailsElapsed");
const generationDetailsCodeLabel = document.getElementById("generationDetailsCodeLabel");
const generationDetailsTokenNote = document.getElementById("generationDetailsTokenNote");
const generationDetailsCode = document.getElementById("generationDetailsCode");

const view = { x: 0, y: 0, scale: 1 };
const nodes = new Map();
const connections = new Map();
let nodeSequence = 0;
let connectionSequence = 0;
let highestLayer = 1;
let selectedNodeId = null;
const selectedNodeIds = new Set();
let selectedConnectionId = null;
let contextConnectionId = null;
let contextCanvasPoint = { x: 0, y: 0 };
let nodeClipboard = null;
let nodeClipboardPasteCount = 0;
let dragDepth = 0;
let kieSettings = null;
let kieConfigNoticeText = "";
let martSettings = null;
let martConfigNoticeText = "";
let activeSettingsSection = "kie";
const supportsCssZoom = typeof CSS !== "undefined" && CSS.supports("zoom", "2");

function clamp(value, minimum, maximum) {
  return Math.min(maximum, Math.max(minimum, value));
}

function cleanBaseUrl(value) {
  return String(value || "").trim().replace(/\/+$/, "");
}

function joinApiUrl(baseUrl, path) {
  return `${cleanBaseUrl(baseUrl)}/${String(path || "").replace(/^\/+/, "")}`;
}

function updateSettingsButtonState() {
  const kieConfigured = Boolean(kieSettings?.apiKey);
  const martConfigured = Boolean(martSettings?.apiKey);
  const configured = kieConfigured || martConfigured;
  settingsButton.classList.toggle("configured", configured);
  const configuredLabels = [
    kieConfigured ? "KIE" : "",
    martConfigured ? "Mart" : "",
  ].filter(Boolean);
  settingsButton.title = configuredLabels.length
    ? `节点设置（已配置：${configuredLabels.join("、")}）`
    : "节点设置（尚未配置 API Key）";
  settingsTabKie?.classList.toggle("configured", kieConfigured);
  if (kieNavStatus) {
    kieNavStatus.textContent = kieConfigured ? "已配置 API Key" : "尚未配置 API Key";
  }
  settingsTabMart?.classList.toggle("configured", martConfigured);
  if (martNavStatus) {
    martNavStatus.textContent = martConfigured ? "已配置 API Key" : "尚未配置 API Key";
  }
}

async function loadKieSettings() {
  const response = await fetch(KIE_CONFIG_FILE, { cache: "no-store" });
  if (!response.ok) throw new Error(`无法读取 ${KIE_CONFIG_FILE}（${response.status}）。`);
  let config = parseKieConfig(await response.json());
  let apiKey = "";
  try {
    const storedToken = window.localStorage.getItem(KIE_TOKEN_STORAGE_KEY);
    const legacy = JSON.parse(window.localStorage.getItem(KIE_SETTINGS_STORAGE_KEY) || "null");
    apiKey = storedToken ?? String(legacy?.apiKey || "").trim();
    if (legacy) {
      config = parseKieConfig({ ...config, ...legacy, version: 1 });
      kieConfigNoticeText = "已载入旧浏览器配置，请保存到 JSON 完成迁移。";
    }
    if (storedToken === null && apiKey) window.localStorage.setItem(KIE_TOKEN_STORAGE_KEY, apiKey);
  } catch {
    // Keep the file configuration if legacy data or browser storage is unavailable.
  }
  kieSettings = { ...config, apiKey };
  updateSettingsButtonState();
}

function validateHttpUrl(value, label) {
  let url;
  try { url = new URL(value); } catch { throw new Error(`${label} 必须是完整的 HTTP(S) 地址。`); }
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
    throw new Error(`${label} 不得包含账号、密码、查询参数或锚点。`);
  }
  return cleanBaseUrl(value);
}

function downloadConfigFile(filename, config) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(config, null, 2) + "\n"], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function saveConfigJson(saveUrl, filename, config) {
  if (!saveUrl) {
    downloadConfigFile(filename, config);
    return;
  }
  const endpoint = new URL(saveUrl, location.href);
  if (endpoint.origin !== location.origin) throw new Error("配置保存地址必须与页面同源。");
  const response = await fetch(endpoint, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(config),
  });
  if (!response.ok) throw new Error(`JSON 写入失败（${response.status}）。`);
}

function parseKieConfig(settings) {
  if (settings?.version !== 1) throw new Error("不支持的 KIE 配置版本。请选择 version 为 1 的 JSON。");
  const baseUrl = validateHttpUrl(settings.baseUrl, "baseUrl");
  const uploadBaseUrl = validateHttpUrl(settings.uploadBaseUrl, "uploadBaseUrl");
  const ids = new Set();
  const modelGroups = (Array.isArray(settings?.modelGroups) ? settings.modelGroups : [])
    .filter((group) => group && typeof group === "object")
    .map((group) => ({
      id: String(group.id || "").trim(),
      name: String(group.name || "").trim(),
      textModel: String(group.textModel || "").trim(),
      imageModel: String(group.imageModel || "").trim(),
    }))
    .filter((group) => {
      if (!group.id || !group.name || !group.textModel || !group.imageModel || ids.has(group.id)) return false;
      ids.add(group.id);
      return true;
    });
  if (!modelGroups.length || modelGroups.length !== settings.modelGroups?.length) {
    throw new Error("每组模型必须包含唯一 ID、名称、文生图模型和图生图模型。");
  }
  const resolution = settings.defaults?.resolution;
  const aspectRatio = settings.defaults?.aspectRatio;
  const quality = settings.defaults?.quality ?? "high";
  if (!KIE_RESOLUTIONS.includes(resolution) || !KIE_RATIOS.includes(aspectRatio)) {
    throw new Error("默认分辨率或比例无效。");
  }
  if (!KIE_QUALITIES.includes(quality)) throw new Error("默认质量无效。");
  const defaultGroup = modelGroups.find((group) => group.id === settings.defaultModelGroupId) || modelGroups[0];
  const defaultNode = { aspectRatio: { value: aspectRatio }, resolution: { value: resolution }, quality: { value: quality } };
  const defaultsError = validateKieRequest(defaultNode, [], "defaults", defaultGroup)
    || validateKieRequest(defaultNode, [{}], "defaults", defaultGroup);
  if (defaultsError) throw new Error(`默认参数：${defaultsError}`);
  return {
    version: 1,
    baseUrl,
    uploadBaseUrl,
    modelGroups,
    defaultModelGroupId: defaultGroup.id,
    defaults: { resolution, aspectRatio, quality },
  };
}

function getMartModelSpec(modelId) {
  return MART_MODELS.find((item) => item.id === modelId) || MART_MODELS[0];
}

function getMartAllowedRatios(modelId) {
  return getMartModelSpec(modelId).isExt ? MART_EXT_RATIOS : MART_STANDARD_RATIOS;
}

function populateMartModelSelect(select) {
  select.replaceChildren(...MART_MODELS.map((item) => new Option(item.label, item.id)));
}

function populateMartRatioSelect(select, modelId) {
  const allowed = new Set(getMartAllowedRatios(modelId));
  const previous = select.value;
  select.replaceChildren(...MART_STANDARD_RATIOS.map((ratio) => {
    const supported = allowed.has(ratio);
    const option = new Option(supported ? ratio : `${ratio}（仅标准版）`, ratio);
    option.disabled = !supported;
    return option;
  }));
  if (previous && allowed.has(previous)) select.value = previous;
  else select.value = "auto";
}

function syncMartNodeModelConstraints(node) {
  const spec = getMartModelSpec(node.model.value);
  populateMartRatioSelect(node.aspectRatio, spec.id);
  node.model.title = spec.isExt
    ? `model: ${spec.model}, version: ${spec.version}（按张计费，支持 10 种比例与 auto）`
    : `model: ${spec.model}（按 Token 计费，支持 15 种比例与 auto）`;
}

function parseMartConfig(settings) {
  if (settings?.version !== 1) throw new Error("不支持的 Mart 配置版本。请选择 version 为 1 的 JSON。");
  const baseUrl = validateHttpUrl(settings.baseUrl, "baseUrl");
  const uploadMode = settings.uploadMode === "data-url" ? "data-url" : settings.uploadMode === "upload" ? "upload" : "";
  if (!uploadMode) throw new Error("本地图片传入方式无效。");
  const modelSpec = MART_MODELS.find((item) => item.id === settings.defaultModelId);
  if (!modelSpec) throw new Error("默认模型版本无效。");
  const resolution = settings.defaults?.resolution;
  const aspectRatio = settings.defaults?.aspectRatio;
  const quality = settings.defaults?.quality ?? "high";
  const complexity = settings.defaults?.complexity ?? "default";
  const outputFormat = settings.defaults?.outputFormat ?? "png";
  if (!MART_RESOLUTIONS.includes(resolution)) throw new Error("默认分辨率无效。");
  if (!getMartAllowedRatios(modelSpec.id).includes(aspectRatio)) {
    throw new Error(`${modelSpec.label} 不支持默认比例 ${aspectRatio}。`);
  }
  if (!MART_QUALITIES.includes(quality)) throw new Error("默认质量无效。");
  if (!MART_COMPLEXITIES.some((item) => item.id === complexity)) throw new Error("默认规划强度无效。");
  if (!MART_OUTPUT_FORMATS.includes(outputFormat)) throw new Error("默认输出格式无效。");
  return {
    version: 1,
    baseUrl,
    uploadMode,
    defaultModelId: modelSpec.id,
    defaults: { resolution, aspectRatio, quality, complexity, outputFormat },
  };
}

async function loadMartSettings() {
  let config;
  try {
    const response = await fetch(MART_CONFIG_FILE, { cache: "no-store" });
    if (response.status === 404) {
      config = parseMartConfig(DEFAULT_MART_CONFIG);
      martConfigNoticeText = `未找到 ${MART_CONFIG_FILE}，当前使用默认配置；点击保存可生成配置文件。`;
    } else {
      if (!response.ok) throw new Error(`无法读取 ${MART_CONFIG_FILE}（${response.status}）。`);
      config = parseMartConfig(await response.json());
    }
  } catch (error) {
    if (error instanceof SyntaxError) throw error;
    config = parseMartConfig(DEFAULT_MART_CONFIG);
    martConfigNoticeText = `读取 ${MART_CONFIG_FILE} 失败（${error.message}），当前使用默认配置。`;
  }
  let apiKey = "";
  try {
    apiKey = String(window.localStorage.getItem(MART_TOKEN_STORAGE_KEY) || "").trim();
  } catch {
    // Ignore unavailable browser storage.
  }
  martSettings = { ...config, apiKey };
  updateSettingsButtonState();
}

function getKieModelGroup(node) {
  return kieSettings.modelGroups.find((group) => group.id === node.model.value)
    || kieSettings.modelGroups.find((group) => group.id === kieSettings.defaultModelGroupId)
    || kieSettings.modelGroups[0];
}

function isKie26Model(model) {
  return /^gpt-image-2-6\/(flare|sunburst)-(text-to-image|image-to-image)$/.test(model);
}

function refreshKieModelOptions(node, isImageToImage = getConnectedImageNodes(node).length > 0) {
  const selectedId = getKieModelGroup(node).id;
  node.model.replaceChildren(...kieSettings.modelGroups.map((group) => {
    const option = document.createElement("option");
    option.value = group.id;
    option.textContent = `${group.name} · ${isImageToImage ? group.imageModel : group.textModel}`;
    return option;
  }));
  node.model.value = selectedId;
  const group = getKieModelGroup(node);
  node.model.title = `${isImageToImage ? "图生图" : "文生图"}模型：${isImageToImage ? group.imageModel : group.textModel}`;
  const supportsQuality = isKie26Model(isImageToImage ? group.imageModel : group.textModel);
  node.quality.disabled = !supportsQuality;
  node.quality.title = supportsQuality ? "生成质量" : "当前模型不支持质量参数";
  node.prompt.maxLength = supportsQuality ? 32000 : 20000;
}

function updateKieModelGroupControls() {
  const rows = Array.from(kieModelGroups.children);
  rows.forEach((row) => {
    row.querySelector(".model-group-remove").disabled = rows.length === 1;
    row.classList.toggle("is-default", row.querySelector(".model-group-default").checked);
  });
}

function appendKieModelGroup(group, isDefault = false) {
  const row = kieModelGroupTemplate.content.firstElementChild.cloneNode(true);
  row.dataset.groupId = group.id;
  row.querySelector(".model-group-name").value = group.name;
  row.querySelector(".model-group-text").value = group.textModel;
  row.querySelector(".model-group-image").value = group.imageModel;
  const defaultControl = row.querySelector(".model-group-default");
  defaultControl.checked = isDefault;
  defaultControl.addEventListener("change", () => {
    // Keep exactly one default, including when the selected checkbox is clicked again.
    Array.from(kieModelGroups.children).forEach((candidate) => {
      candidate.querySelector(".model-group-default").checked = candidate === row;
    });
    updateKieModelGroupControls();
  });
  row.querySelector(".model-group-remove").addEventListener("click", () => {
    if (kieModelGroups.children.length <= 1) return;
    const wasDefault = defaultControl.checked;
    row.remove();
    if (wasDefault) kieModelGroups.firstElementChild.querySelector(".model-group-default").checked = true;
    updateKieModelGroupControls();
  });
  kieModelGroups.appendChild(row);
  updateKieModelGroupControls();
  return row;
}

function readKieModelGroupDraft() {
  const modelGroups = [];
  let defaultModelGroupId = "";
  for (const row of kieModelGroups.children) {
    const group = { id: row.dataset.groupId };
    for (const [field, selector, label] of [
      ["name", ".model-group-name", "分组名称"],
      ["textModel", ".model-group-text", "文生图模型"],
      ["imageModel", ".model-group-image", "图生图模型"],
    ]) {
      const input = row.querySelector(selector);
      if (!input.value.trim()) {
        settingsMessage.textContent = `请填写第 ${modelGroups.length + 1} 组的${label}。`;
        input.focus();
        return null;
      }
      group[field] = input.value.trim();
    }
    modelGroups.push(group);
    if (row.querySelector(".model-group-default").checked) defaultModelGroupId = group.id;
  }
  if (!modelGroups.length) {
    settingsMessage.textContent = "请至少添加一组模型。";
    return null;
  }
  return { modelGroups, defaultModelGroupId: defaultModelGroupId || modelGroups[0].id };
}

function screenToCanvas(clientX, clientY) {
  const rect = viewport.getBoundingClientRect();
  return {
    x: (clientX - rect.left - view.x) / view.scale,
    y: (clientY - rect.top - view.y) / view.scale,
  };
}

function canvasCenter() {
  const rect = viewport.getBoundingClientRect();
  return screenToCanvas(rect.left + rect.width / 2, rect.top + rect.height / 2);
}

function applyView() {
  panLayer.style.transform = `translate(${view.x}px, ${view.y}px)`;
  if (supportsCssZoom) {
    surface.style.zoom = String(view.scale);
    surface.style.transform = "none";
  } else {
    surface.style.zoom = "1";
    surface.style.transform = `scale(${view.scale})`;
  }
  viewport.style.setProperty("--grid-x", `${view.x}px`);
  viewport.style.setProperty("--grid-y", `${view.y}px`);
  viewport.style.setProperty("--grid-size", `${24 * view.scale}px`);
  zoomResetButton.textContent = `${Math.round(view.scale * 100)}%`;
}

function setScale(nextScale, clientX, clientY) {
  const rect = viewport.getBoundingClientRect();
  const anchorX = clientX ?? rect.left + rect.width / 2;
  const anchorY = clientY ?? rect.top + rect.height / 2;
  const canvasPoint = screenToCanvas(anchorX, anchorY);

  view.scale = clamp(nextScale, MIN_SCALE, MAX_SCALE);
  view.x = anchorX - rect.left - canvasPoint.x * view.scale;
  view.y = anchorY - rect.top - canvasPoint.y * view.scale;
  applyView();
}

function resetView() {
  const rect = viewport.getBoundingClientRect();
  view.scale = 1;
  view.x = rect.width / 2;
  view.y = rect.height / 2;
  applyView();
}

function updateEmptyState() {
  emptyGuide.classList.toggle("hidden", nodes.size > 0);
}

function isEditableElement(target) {
  return target instanceof HTMLInputElement
    || target instanceof HTMLTextAreaElement
    || target instanceof HTMLSelectElement
    || (target instanceof HTMLElement && target.isContentEditable);
}

function setSelectedNodes(ids, primaryId = null) {
  selectedNodeIds.clear();
  ids.forEach((id) => {
    if (nodes.has(id)) selectedNodeIds.add(id);
  });
  selectedNodeId = primaryId && selectedNodeIds.has(primaryId)
    ? primaryId
    : (selectedNodeIds.values().next().value || null);
  selectedConnectionId = null;
  connections.forEach((connection) => connection.group.classList.remove("selected"));
  nodes.forEach((node, nodeId) => {
    node.element.classList.toggle("selected", selectedNodeIds.has(nodeId));
  });
}

function selectNode(id, { additive = false, toggle = false } = {}) {
  const nextIds = additive ? new Set(selectedNodeIds) : new Set();
  if (id && nodes.has(id)) {
    if (toggle && nextIds.has(id)) nextIds.delete(id);
    else nextIds.add(id);
  }
  setSelectedNodes(nextIds, nextIds.has(id) ? id : null);
  if (id && selectedNodeIds.has(id)) {
    highestLayer += 1;
    nodes.get(id).element.style.zIndex = String(highestLayer);
  }
}

function selectConnection(id) {
  selectedConnectionId = id;
  selectedNodeId = null;
  selectedNodeIds.clear();
  nodes.forEach((node) => node.element.classList.remove("selected"));
  connections.forEach((connection, connectionId) => {
    connection.group.classList.toggle("selected", connectionId === id);
  });
}

function getPortPoint(node, side) {
  return {
    x: side === "input" ? node.x : node.x + node.width,
    y: node.y + node.height / 2,
  };
}

function makeConnectionPath(start, end) {
  const bend = Math.max(80, Math.abs(end.x - start.x) * 0.46);
  return `M ${start.x} ${start.y} C ${start.x + bend} ${start.y}, ${end.x - bend} ${end.y}, ${end.x} ${end.y}`;
}

function updateConnection(connection) {
  const source = nodes.get(connection.fromNodeId);
  const target = nodes.get(connection.toNodeId);
  if (!source || !target) return;
  const path = makeConnectionPath(getPortPoint(source, "output"), getPortPoint(target, "input"));
  connection.line.setAttribute("d", path);
  connection.hit.setAttribute("d", path);
}

function updateConnectionsForNode(nodeId) {
  connections.forEach((connection) => {
    if (connection.fromNodeId === nodeId || connection.toNodeId === nodeId) updateConnection(connection);
  });
}

function refreshPortStates() {
  nodes.forEach((node) => {
    node.inputPort?.classList.toggle(
      "connected",
      Array.from(connections.values()).some((connection) => connection.toNodeId === node.id),
    );
    node.outputPort?.classList.toggle(
      "connected",
      Array.from(connections.values()).some((connection) => connection.fromNodeId === node.id),
    );
  });
}

function isKieNode(node) {
  return node?.type === "kie";
}

function isMartNode(node) {
  return node?.type === "mart";
}

function isGenerationNode(node) {
  return isKieNode(node) || isMartNode(node);
}

function getConnectedImageNodes(targetNode) {
  const seen = new Set();
  return Array.from(connections.values())
    .filter((connection) => connection.toNodeId === targetNode.id)
    .map((connection) => nodes.get(connection.fromNodeId))
    .filter((node) => {
      if (node?.type !== "image" || !node.objectUrl || seen.has(node.id)) return false;
      seen.add(node.id);
      return true;
    });
}

function getConnectedTextNodes(targetNode) {
  const seen = new Set([targetNode.id]);
  const sources = [];
  // Post-order traversal keeps upstream text before downstream text. Map order
  // preserves connection order for branches; shared ancestors contribute once.
  function visitInputs(nodeId) {
    connections.forEach((connection) => {
      if (connection.toNodeId !== nodeId) return;
      const source = nodes.get(connection.fromNodeId);
      if (source?.type !== "text" || !source.textInput || seen.has(source.id)) return;
      seen.add(source.id);
      visitInputs(source.id);
      sources.push(source);
    });
  }
  visitInputs(targetNode.id);
  return sources;
}

function syncKiePromptFromTextNodes(node, textSources) {
  const linked = textSources.length > 0;
  if (linked) {
    if (!node.prompt.readOnly) node.localPromptValue = node.prompt.value;
    node.prompt.value = textSources.map((source) => source.textInput.value).join("\n\n");
  } else if (node.prompt.readOnly) {
    node.prompt.value = node.localPromptValue || "";
  }
  node.prompt.readOnly = linked;
  node.prompt.classList.toggle("linked-text", linked);
  node.prompt.placeholder = linked
    ? "提示词由已连接的文本节点提供。"
    : "输入图片生成提示词；连接图片后自动切换为图生图。";
}

function setKieStatus(node, message, state = "") {
  node.status.textContent = message;
  node.status.title = message;
  node.status.className = `kie-status${state ? ` ${state}` : ""}`;
}

function refreshGeneratorInput(node) {
  if (!isGenerationNode(node)) return;
  const imageSources = getConnectedImageNodes(node);
  const textSources = getConnectedTextNodes(node);
  syncKiePromptFromTextNodes(node, textSources);
  if (isKieNode(node)) refreshKieModelOptions(node, imageSources.length > 0);
  else syncMartNodeModelConstraints(node);
  node.inputPreview.replaceChildren();

  if (imageSources.length) {
    imageSources.forEach((source, index) => {
      const thumbnail = document.createElement("div");
      thumbnail.className = "kie-input-thumb";
      thumbnail.dataset.sourceId = source.id;
      thumbnail.title = `输入图片 ${index + 1}：${source.name}（拖动调整顺序，点击预览）`;
      const previewButton = document.createElement("button");
      previewButton.type = "button";
      previewButton.className = "kie-input-preview-button";
      previewButton.setAttribute("aria-label", `预览输入图片 ${index + 1}：${source.name}`);
      const image = document.createElement("img");
      image.src = source.objectUrl;
      image.alt = source.name;
      image.draggable = false;
      const number = document.createElement("span");
      number.textContent = String(index + 1);
      const removeButton = document.createElement("button");
      removeButton.type = "button";
      removeButton.className = "kie-input-remove";
      removeButton.textContent = "×";
      removeButton.title = "断开这张图片与当前生成节点的连线";
      removeButton.setAttribute("aria-label", `断开输入图片 ${source.name}`);
      previewButton.appendChild(image);
      thumbnail.append(previewButton, number, removeButton);
      let dragged = false;
      previewButton.addEventListener("pointerdown", (event) => {
        if (event.button !== 0 || imageSources.length < 2) return;
        event.stopPropagation();
        dragged = false;
        let target = null;
        const pointerId = event.pointerId;
        previewButton.setPointerCapture(pointerId);
        const onMove = (moveEvent) => {
          if (moveEvent.pointerId !== pointerId) return;
          if (!dragged && Math.hypot(moveEvent.clientX - event.clientX, moveEvent.clientY - event.clientY) <= 4) return;
          dragged = true;
          moveEvent.preventDefault();
          thumbnail.classList.add("sorting");
          target?.classList.remove("sort-target");
          const hovered = document.elementFromPoint(moveEvent.clientX, moveEvent.clientY)?.closest(".kie-input-thumb");
          target = hovered !== thumbnail && node.inputPreview.contains(hovered) ? hovered : null;
          target?.classList.add("sort-target");
        };
        const onEnd = (endEvent) => {
          if (endEvent.pointerId !== pointerId) return;
          window.removeEventListener("pointermove", onMove);
          window.removeEventListener("pointerup", onEnd);
          window.removeEventListener("pointercancel", onEnd);
          if (previewButton.hasPointerCapture(pointerId)) previewButton.releasePointerCapture(pointerId);
          thumbnail.classList.remove("sorting");
          target?.classList.remove("sort-target");
          window.setTimeout(() => { dragged = false; }, 0);
          if (endEvent.type !== "pointerup" || !dragged || !target
              || !node.inputPreview.contains(thumbnail) || !node.inputPreview.contains(target)) return;
          const inputs = Array.from(connections.values()).filter(
            (connection) => connection.toNodeId === node.id && nodes.get(connection.fromNodeId)?.type === "image",
          );
          const from = inputs.findIndex((connection) => connection.fromNodeId === source.id);
          const to = inputs.findIndex((connection) => connection.fromNodeId === target.dataset.sourceId);
          if (from < 0 || to < 0 || from === to) return;
          inputs.splice(to, 0, ...inputs.splice(from, 1));
          // Keep the existing connections; their Map order drives preview, generation and cloning.
          inputs.forEach((connection) => connections.delete(connection.id));
          inputs.forEach((connection) => connections.set(connection.id, connection));
          refreshGeneratorInput(node);
        };
        window.addEventListener("pointermove", onMove);
        window.addEventListener("pointerup", onEnd);
        window.addEventListener("pointercancel", onEnd);
      });
      previewButton.addEventListener("click", (event) => {
        event.stopPropagation();
        if (dragged) return;
        openPreview(source);
      });
      removeButton.addEventListener("click", (event) => {
        event.stopPropagation();
        const connection = Array.from(connections.values()).find(
          (candidate) => candidate.fromNodeId === source.id && candidate.toNodeId === node.id,
        );
        if (connection) removeConnection(connection.id);
      });
      node.inputPreview.appendChild(thumbnail);
    });
  } else {
    const empty = document.createElement("span");
    empty.className = "kie-input-empty";
    empty.innerHTML = "<span>↦</span><strong>文生图模式</strong><small>连接图片后切换为图生图</small>";
    node.inputPreview.appendChild(empty);
  }

  if (!node.generateButton.disabled) {
    const mode = imageSources.length ? `图生图 · ${imageSources.length} 张图片` : "文生图";
    const textInfo = textSources.length ? ` · ${textSources.length} 个文本节点` : "";
    const usesDataUrl = isMartNode(node) && martSettings?.uploadMode === "data-url";
    const hasLocalImage = imageSources.some((source) => !/^https?:\/\//i.test(source.objectUrl || ""));
    const localNote = hasLocalImage
      ? (usesDataUrl ? " · 本地图片将转为 Data URL 发送" : " · 本地图片将在生成前自动上传")
      : "";
    setKieStatus(node, `${mode}${textInfo}${localNote}`);
  }
}

function refreshNodeInput(nodeId) {
  const node = nodes.get(nodeId);
  if (isGenerationNode(node)) refreshGeneratorInput(node);
  else if (node?.type === "text") refreshConsumers(nodeId);
}

function refreshConsumers(sourceNodeId, visited = new Set()) {
  if (visited.has(sourceNodeId)) return;
  visited.add(sourceNodeId);
  connections.forEach((connection) => {
    if (connection.fromNodeId !== sourceNodeId) return;
    const target = nodes.get(connection.toNodeId);
    if (target?.type === "text") refreshConsumers(target.id, visited);
    else if (isGenerationNode(target) && !visited.has(target.id)) {
      visited.add(target.id);
      refreshGeneratorInput(target);
    }
  });
}

function canConnectNodes(fromNodeId, toNodeId) {
  if (fromNodeId === toNodeId || !nodes.has(fromNodeId) || !nodes.has(toNodeId)) return false;
  if (nodes.get(fromNodeId).type !== "text" || nodes.get(toNodeId).type !== "text") return true;
  const pending = [toNodeId];
  const seen = new Set();
  while (pending.length) {
    const id = pending.pop();
    if (id === fromNodeId) return false;
    if (seen.has(id)) continue;
    seen.add(id);
    connections.forEach((connection) => {
      if (connection.fromNodeId === id && nodes.get(connection.toNodeId)?.type === "text") {
        pending.push(connection.toNodeId);
      }
    });
  }
  return true;
}

function removeConnection(id) {
  const connection = connections.get(id);
  if (!connection) return;
  if (contextConnectionId === id) hideContextMenu();
  connection.group.remove();
  connections.delete(id);
  if (selectedConnectionId === id) selectedConnectionId = null;
  refreshPortStates();
  refreshNodeInput(connection.toNodeId);
}

function connectNodes(fromNodeId, toNodeId) {
  if (!canConnectNodes(fromNodeId, toNodeId)) return;
  const duplicate = Array.from(connections.values()).some(
    (connection) => connection.fromNodeId === fromNodeId && connection.toNodeId === toNodeId,
  );
  if (duplicate) return;

  connectionSequence += 1;
  const id = `connection-${connectionSequence}`;
  const group = document.createElementNS("http://www.w3.org/2000/svg", "g");
  group.classList.add("connection-group");
  const line = document.createElementNS("http://www.w3.org/2000/svg", "path");
  line.classList.add("connection-line");
  const hit = document.createElementNS("http://www.w3.org/2000/svg", "path");
  hit.classList.add("connection-hit");
  hit.addEventListener("pointerdown", (event) => {
    event.stopPropagation();
    selectConnection(id);
  });
  hit.addEventListener("contextmenu", (event) => {
    event.preventDefault();
    event.stopPropagation();
    selectConnection(id);
    showConnectionContextMenu(id, event.clientX, event.clientY);
  });
  group.append(line, hit);
  connectionList.appendChild(group);

  const connection = { id, fromNodeId, toNodeId, group, line, hit };
  connections.set(id, connection);
  updateConnection(connection);
  refreshPortStates();
  refreshNodeInput(toNodeId);
}

function findConnectionTarget(clientX, clientY, sourceNodeIds) {
  const rect = viewport.getBoundingClientRect();
  const excludedIds = sourceNodeIds instanceof Set ? sourceNodeIds : new Set([sourceNodeIds]);
  let nearest = null;
  let nearestDistance = CONNECTION_SNAP_RADIUS;

  nodes.forEach((candidate) => {
    if (excludedIds.has(candidate.id) || !Array.from(excludedIds).some((id) => canConnectNodes(id, candidate.id))) return;
    const point = getPortPoint(candidate, "input");
    const screenX = rect.left + view.x + point.x * view.scale;
    const screenY = rect.top + view.y + point.y * view.scale;
    const distance = Math.hypot(clientX - screenX, clientY - screenY);
    if (distance <= nearestDistance) {
      nearestDistance = distance;
      nearest = { node: candidate, point };
    }
  });
  return nearest;
}

function startConnectionDrag(node, event) {
  if (event.button !== 0) return;
  event.preventDefault();
  event.stopPropagation();
  if (!selectedNodeIds.has(node.id)) selectNode(node.id);
  const sourceNodeIds = node.type === "image"
    ? new Set(Array.from(selectedNodeIds).filter((id) => nodes.get(id)?.type === "image"))
    : new Set([node.id]);
  if (!sourceNodeIds.size) sourceNodeIds.add(node.id);
  const start = getPortPoint(node, "output");
  nodes.forEach((candidate) => {
    if (!sourceNodeIds.has(candidate.id) && Array.from(sourceNodeIds).some((id) => canConnectNodes(id, candidate.id))) {
      candidate.inputPort?.classList.add("compatible");
    }
  });

  const onMove = (moveEvent) => {
    nodes.forEach((candidate) => candidate.inputPort?.classList.remove("snap-target"));
    const target = findConnectionTarget(moveEvent.clientX, moveEvent.clientY, sourceNodeIds);
    if (target) target.node.inputPort?.classList.add("snap-target");
    const end = target?.point || screenToCanvas(moveEvent.clientX, moveEvent.clientY);
    connectionDraft.setAttribute("d", makeConnectionPath(start, end));
  };
  const onUp = (upEvent) => {
    const target = findConnectionTarget(upEvent.clientX, upEvent.clientY, sourceNodeIds);
    if (target) {
      if (sourceNodeIds.size > 1 && isGenerationNode(target.node)) {
        sourceNodeIds.forEach((sourceNodeId) => connectNodes(sourceNodeId, target.node.id));
      } else {
        connectNodes(node.id, target.node.id);
      }
    }
    connectionDraft.setAttribute("d", "");
    nodes.forEach((candidate) => candidate.inputPort?.classList.remove("compatible", "snap-target"));
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onUp);
    window.removeEventListener("pointercancel", onUp);
  };
  window.addEventListener("pointermove", onMove);
  window.addEventListener("pointerup", onUp);
  window.addEventListener("pointercancel", onUp);
}

function attachConnectionPorts(node) {
  const input = document.createElement("button");
  input.type = "button";
  input.className = "node-port input";
  input.dataset.nodeId = node.id;
  input.title = "输入连接点";
  input.setAttribute("aria-label", `${node.name}输入连接点`);

  const output = document.createElement("button");
  output.type = "button";
  output.className = "node-port output";
  output.dataset.nodeId = node.id;
  output.title = "拖动以连接到其他节点";
  output.setAttribute("aria-label", `${node.name}输出连接点`);
  output.addEventListener("pointerdown", (event) => startConnectionDrag(node, event));

  node.inputPort = input;
  node.outputPort = output;
  node.element.append(input, output);
}

function removeNode(id) {
  const node = nodes.get(id);
  if (!node) return;
  Array.from(connections.values())
    .filter((connection) => connection.fromNodeId === id || connection.toNodeId === id)
    .forEach((connection) => removeConnection(connection.id));
  if (node.objectUrl && node.revokeObjectUrl) URL.revokeObjectURL(node.objectUrl);
  if (node.timerId) window.clearInterval(node.timerId);
  node.abortController?.abort();
  node.element.remove();
  nodes.delete(id);
  selectedNodeIds.delete(id);
  if (selectedNodeId === id) selectedNodeId = selectedNodeIds.values().next().value || null;
  updateEmptyState();
}

function removeNodeOrSelection(id) {
  const ids = selectedNodeIds.has(id) && selectedNodeIds.size > 1
    ? Array.from(selectedNodeIds)
    : [id];
  ids.forEach((nodeId) => removeNode(nodeId));
}

function openPreviewSource(src, name) {
  if (!src) return;
  previewImage.src = src;
  previewImage.alt = `${name} 预览`;
  previewCaption.textContent = name;
  previewDialog.showModal();
}

function openPreview(node) {
  openPreviewSource(node.objectUrl, node.name);
}

function setNodeImageSource(node, { src, name, file = null, revokeOnRemove = false }) {
  if (!src) return;
  if (node.objectUrl && node.revokeObjectUrl) URL.revokeObjectURL(node.objectUrl);

  node.file = file;
  node.objectUrl = src;
  node.revokeObjectUrl = revokeOnRemove;
  node.kieUploadUrl = "";
  node.martUploadUrl = "";
  node.name = name || file?.name || "未命名图片";
  node.title.textContent = node.name;
  node.body.replaceChildren();

  const image = document.createElement("img");
  image.className = "node-image";
  image.src = node.objectUrl;
  image.alt = node.name;
  image.draggable = false;
  image.title = "点击预览图片";
  image.addEventListener("click", (event) => {
    event.stopPropagation();
    if (node.wasDragged || node.suppressClick || event.ctrlKey || event.metaKey || event.shiftKey) return;
    selectNode(node.id);
    openPreview(node);
  });
  node.body.appendChild(image);
  refreshConsumers(node.id);
}

function setNodeImage(node, file) {
  if (!file || !file.type.startsWith("image/")) return;
  setNodeImageSource(node, {
    src: URL.createObjectURL(file),
    name: file.name,
    file,
    revokeOnRemove: true,
  });
}

function attachNodeDrag(node) {
  node.element.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    if (event.target instanceof Element && event.target.closest("button, input, textarea, select, option")) return;
    event.stopPropagation();
    viewport.focus({ preventScroll: true });
    const hasSelectionModifier = event.ctrlKey || event.metaKey || event.shiftKey;
    if (hasSelectionModifier) {
      node.suppressClick = true;
      const clearSuppressClick = () => {
        window.setTimeout(() => { node.suppressClick = false; }, 0);
        window.removeEventListener("pointerup", clearSuppressClick);
        window.removeEventListener("pointercancel", clearSuppressClick);
      };
      window.addEventListener("pointerup", clearSuppressClick);
      window.addEventListener("pointercancel", clearSuppressClick);
    }
    if (event.ctrlKey || event.metaKey) {
      selectNode(node.id, { additive: true, toggle: true });
      if (!selectedNodeIds.has(node.id)) return;
    } else if (event.shiftKey) {
      selectNode(node.id, { additive: true });
    } else if (!selectedNodeIds.has(node.id)) {
      selectNode(node.id);
    }

    const start = screenToCanvas(event.clientX, event.clientY);
    const draggedNodes = Array.from(selectedNodeIds).map((id) => nodes.get(id)).filter(Boolean);
    const origins = new Map(draggedNodes.map((selectedNode) => (
      [selectedNode.id, { x: selectedNode.x, y: selectedNode.y }]
    )));
    let moved = false;

    const onMove = (moveEvent) => {
      if (!moved && Math.hypot(moveEvent.clientX - event.clientX, moveEvent.clientY - event.clientY) > 3) {
        moved = true;
        node.wasDragged = true;
        draggedNodes.forEach((selectedNode) => selectedNode.element.classList.add("dragging"));
      }
      if (!moved) return;
      moveEvent.preventDefault();
      const point = screenToCanvas(moveEvent.clientX, moveEvent.clientY);
      const deltaX = point.x - start.x;
      const deltaY = point.y - start.y;
      draggedNodes.forEach((selectedNode) => {
        const origin = origins.get(selectedNode.id);
        selectedNode.x = origin.x + deltaX;
        selectedNode.y = origin.y + deltaY;
        selectedNode.element.style.left = `${selectedNode.x}px`;
        selectedNode.element.style.top = `${selectedNode.y}px`;
        updateConnectionsForNode(selectedNode.id);
      });
    };

    const onUp = () => {
      draggedNodes.forEach((selectedNode) => selectedNode.element.classList.remove("dragging"));
      window.setTimeout(() => { node.wasDragged = false; }, 0);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  });
}

function createImageNode({ x, y, file = null, source = null, openPicker = false } = {}) {
  nodeSequence += 1;
  const id = `image-${nodeSequence}`;
  const center = canvasCenter();
  const node = {
    id,
    type: "image",
    x: Number.isFinite(x) ? x : center.x - NODE_WIDTH / 2,
    y: Number.isFinite(y) ? y : center.y - NODE_HEIGHT / 2,
    width: NODE_WIDTH,
    height: NODE_HEIGHT,
    name: source?.name || file?.name || `图片节点 ${nodeSequence}`,
    file: null,
    objectUrl: null,
    revokeObjectUrl: false,
    wasDragged: false,
    element: document.createElement("article"),
    title: document.createElement("span"),
    body: document.createElement("div"),
  };

  node.element.className = "canvas-node image-node";
  node.element.dataset.nodeId = id;
  node.element.style.left = `${node.x}px`;
  node.element.style.top = `${node.y}px`;
  node.element.style.zIndex = String(++highestLayer);
  node.element.setAttribute("aria-label", node.name);

  const header = document.createElement("header");
  header.className = "node-header";
  const titleWrap = document.createElement("div");
  titleWrap.className = "node-title";
  const typeDot = document.createElement("span");
  typeDot.className = "node-type-dot";
  node.title.className = "node-title-text";
  node.title.textContent = node.name;
  titleWrap.append(typeDot, node.title);

  const deleteButton = document.createElement("button");
  deleteButton.className = "node-delete";
  deleteButton.type = "button";
  deleteButton.textContent = "×";
  deleteButton.title = "删除节点（多选时批量删除）";
  deleteButton.setAttribute("aria-label", `删除${node.name}`);
  deleteButton.addEventListener("pointerdown", (event) => event.stopPropagation());
  deleteButton.addEventListener("click", (event) => {
    event.stopPropagation();
    removeNodeOrSelection(id);
  });

  const headerActions = document.createElement("div");
  headerActions.className = "node-header-actions";
  headerActions.appendChild(deleteButton);
  header.append(titleWrap, headerActions);

  node.body.className = "node-body";
  const placeholder = document.createElement("button");
  placeholder.className = "node-placeholder";
  placeholder.type = "button";
  placeholder.innerHTML = `
    <span class="placeholder-icon" aria-hidden="true">＋</span>
    <strong>点击上传图片</strong>
    <small>图片将按原始比例完整显示</small>
  `;

  const input = document.createElement("input");
  input.type = "file";
  input.accept = "image/*";
  input.hidden = true;
  input.addEventListener("change", () => {
    const selectedFile = input.files?.[0];
    if (selectedFile) setNodeImage(node, selectedFile);
    input.value = "";
  });
  placeholder.addEventListener("click", (event) => {
    event.stopPropagation();
    if (event.ctrlKey || event.metaKey || event.shiftKey) {
      viewport.focus({ preventScroll: true });
      selectNode(id, { additive: true, toggle: event.ctrlKey || event.metaKey });
      return;
    }
    selectNode(id);
    input.click();
  });
  node.body.append(placeholder, input);
  node.element.append(header, node.body);
  attachConnectionPorts(node);
  attachNodeDrag(node);
  surface.appendChild(node.element);
  nodes.set(id, node);
  selectNode(id);
  updateEmptyState();

  if (file) setNodeImage(node, file);
  if (source) setNodeImageSource(node, source);
  if (openPicker) window.setTimeout(() => input.click(), 0);
  return node;
}

function createTextNode({ x, y, text = "", autoFocus = true } = {}) {
  nodeSequence += 1;
  const id = `text-${nodeSequence}`;
  const center = canvasCenter();
  const node = {
    id,
    type: "text",
    x: Number.isFinite(x) ? x : center.x - NODE_WIDTH / 2,
    y: Number.isFinite(y) ? y : center.y - NODE_HEIGHT / 2,
    width: NODE_WIDTH,
    height: NODE_HEIGHT,
    name: `文本节点 ${nodeSequence}`,
    wasDragged: false,
    element: document.createElement("article"),
    title: document.createElement("span"),
    body: document.createElement("div"),
  };

  node.element.className = "canvas-node text-node";
  node.element.dataset.nodeId = id;
  node.element.style.left = `${node.x}px`;
  node.element.style.top = `${node.y}px`;
  node.element.style.zIndex = String(++highestLayer);
  node.element.setAttribute("aria-label", node.name);

  const header = document.createElement("header");
  header.className = "node-header";
  const titleWrap = document.createElement("div");
  titleWrap.className = "node-title";
  const typeDot = document.createElement("span");
  typeDot.className = "node-type-dot";
  node.title.className = "node-title-text";
  node.title.textContent = node.name;
  titleWrap.append(typeDot, node.title);

  const deleteButton = document.createElement("button");
  deleteButton.className = "node-delete";
  deleteButton.type = "button";
  deleteButton.textContent = "×";
  deleteButton.title = "删除节点（多选时批量删除）";
  deleteButton.setAttribute("aria-label", `删除${node.name}`);
  deleteButton.addEventListener("pointerdown", (event) => event.stopPropagation());
  deleteButton.addEventListener("click", (event) => {
    event.stopPropagation();
    removeNodeOrSelection(id);
  });

  const headerActions = document.createElement("div");
  headerActions.className = "node-header-actions";
  headerActions.appendChild(deleteButton);
  header.append(titleWrap, headerActions);

  node.body.className = "node-body text-node-body";
  const contentHeader = document.createElement("div");
  contentHeader.className = "text-node-content-header";
  const contentTitle = document.createElement("strong");
  contentTitle.textContent = "文本内容";
  const dragHint = document.createElement("span");
  dragHint.textContent = "拖动此处移动节点";
  contentHeader.append(contentTitle, dragHint);
  node.textInput = document.createElement("textarea");
  node.textInput.className = "text-node-input";
  node.textInput.value = text;
  node.textInput.placeholder = "在这里输入本节点的文本。可串联多个 TEXT 节点，生图时按上游到下游顺序合并，段落间以空行分隔。";
  node.textInput.setAttribute("aria-label", `${node.name}文本内容`);
  node.textInput.spellcheck = true;
  node.textInput.addEventListener("pointerdown", () => {
    if (!selectedNodeIds.has(id)) selectNode(id);
  });
  node.textInput.addEventListener("input", () => refreshConsumers(id));
  node.textInput.addEventListener("wheel", (event) => event.stopPropagation());
  node.body.append(contentHeader, node.textInput);

  node.element.append(header, node.body);
  attachConnectionPorts(node);
  attachNodeDrag(node);
  surface.appendChild(node.element);
  nodes.set(id, node);
  selectNode(id);
  updateEmptyState();
  if (autoFocus) {
    window.setTimeout(() => {
      if (!nodes.has(id) || selectedNodeIds.size !== 1 || !selectedNodeIds.has(id)) return;
      if (isEditableElement(document.activeElement)) return;
      node.textInput.focus();
    }, 0);
  }
  return node;
}

function formatGenerationElapsed(milliseconds) {
  return `${Math.floor(Math.max(0, milliseconds) / 1000)} 秒`;
}

function quoteShellArgument(value) {
  return `'${String(value).replace(/'/g, `'"'"'`)}'`;
}

function buildGenerationCurl(callDetails) {
  if (!callDetails?.endpoint) return "暂无调用信息";
  return [
    `curl -X POST ${quoteShellArgument(callDetails.endpoint)}`,
    `  -H ${quoteShellArgument("Authorization: Bearer ***")}`,
    `  -H ${quoteShellArgument("Content-Type: application/json")}`,
    `  --data-raw ${quoteShellArgument(JSON.stringify(callDetails.body || {}, null, 2))}`,
  ].join(" \\\n");
}

function getKiePrompt(node, textSources) {
  return textSources.length
    ? textSources.map((source) => source.textInput.value.trim()).filter(Boolean).join("\n\n")
    : node.prompt.value.trim();
}

function buildKieRequest(node, imageSources, textSources, inputUrls = null) {
  const isImageToImage = imageSources.length > 0;
  const group = getKieModelGroup(node);
  const model = isImageToImage ? group.imageModel : group.textModel;
  const input = {
    prompt: getKiePrompt(node, textSources),
    aspect_ratio: node.aspectRatio.value,
    resolution: node.resolution.value,
  };
  if (isKie26Model(model)) input.quality = node.quality.value;
  if (isImageToImage) {
    input.input_urls = inputUrls || imageSources.map((source) => (
      /^https?:\/\//i.test(source.objectUrl || "")
        ? source.objectUrl
        : `[上传后生成的 URL：${source.name}]`
    ));
  }
  return {
    model,
    input,
  };
}

function buildKieCallPreview(node) {
  const imageSources = getConnectedImageNodes(node);
  const textSources = getConnectedTextNodes(node);
  return {
    endpoint: joinApiUrl(kieSettings.baseUrl, KIE_CREATE_TASK_PATH),
    body: buildKieRequest(node, imageSources, textSources),
  };
}

function openGenerationDetails(node, errorOnly = false, preview = false) {
  const callDetails = preview
    ? (isMartNode(node) ? buildMartCallPreview(node) : buildKieCallPreview(node))
    : node.callDetails;
  if (generationDetailsProvider) {
    generationDetailsProvider.textContent = isMartNode(node) ? "Mart Image2" : "KIE Image2";
  }
  generationDetailsTitle.textContent = errorOnly ? "错误信息" : preview ? "调用预览" : "调用详情";
  generationDetailsCodeLabel.textContent = errorOnly ? "错误内容" : "cURL";
  generationDetailsSummary.hidden = preview;
  generationDetailsTokenNote.hidden = errorOnly;
  generationDetailsStatus.textContent = preview ? "尚未调用" : (node.callStatus || "—");
  generationDetailsElapsed.textContent = preview
    ? "—"
    : node.elapsedMs == null
      ? formatGenerationElapsed(performance.now() - node.startedAt)
      : formatGenerationElapsed(node.elapsedMs);
  generationDetailsCode.textContent = errorOnly
    ? (node.lastError || "无错误信息")
    : buildGenerationCurl(callDetails);
  generationDetailsDialog.showModal();
}

function setKieRunActions(node, { details = false, error = false } = {}) {
  node.detailsButton.classList.toggle("hidden", !details);
  node.errorButton.classList.toggle("hidden", !error);
}

function stopKieTimer(node) {
  if (node.timerId) window.clearInterval(node.timerId);
  node.timerId = null;
  node.elapsedMs = performance.now() - node.startedAt;
}

function createGenerationResults(node, urls, labelPrefix) {
  urls.forEach((url, index) => {
    const column = index % 2;
    const row = Math.floor(index / 2);
    const imageNode = createImageNode({
      x: node.x + node.width + 140 + column * (NODE_WIDTH + 100),
      y: node.y + row * (NODE_HEIGHT + 70),
      source: {
        src: url,
        name: `${labelPrefix} 生成图片 ${index + 1}`,
        file: null,
        revokeOnRemove: false,
      },
    });
    connectNodes(node.id, imageNode.id);
  });
}

async function waitForPollInterval(signal, delayMs) {
  if (signal.aborted) throw new DOMException("Aborted", "AbortError");
  await new Promise((resolve, reject) => {
    const onAbort = () => {
      window.clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    };
    const timer = window.setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, delayMs);
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

async function fetchKieJson(url, options) {
  const response = await fetch(url, options);
  const text = await response.text();
  let payload = null;
  try { payload = text ? JSON.parse(text) : null; } catch { payload = null; }
  const apiFailed = payload?.success === false || (
    Number.isFinite(Number(payload?.code))
    && Number(payload.code) !== 200
    && !(String(payload?.msg || "").toLowerCase() === "success" && payload?.data)
  );
  if (!response.ok || apiFailed) {
    throw new Error(payload?.msg || text || `${response.status} ${response.statusText}`);
  }
  return payload;
}

async function getImageSourceBlob(source, signal) {
  if (source.file) return source.file;
  const response = await fetch(source.objectUrl, { signal });
  if (!response.ok) throw new Error(`无法读取本地图片：${response.status} ${response.statusText}`);
  const blob = await response.blob();
  if (!blob.type.startsWith("image/")) throw new Error(`${source.name} 不是有效图片。`);
  return blob;
}

async function uploadKieImage(source, requestConfig, signal) {
  if (/^https?:\/\//i.test(source.objectUrl || "")) return source.objectUrl;
  if (/^https?:\/\//i.test(source.kieUploadUrl || "")) return source.kieUploadUrl;

  const originalObjectUrl = source.objectUrl;
  const blob = await getImageSourceBlob(source, signal);
  const originalName = source.file?.name || source.name || "canvas-image.png";
  const safeName = originalName.replace(/[^a-zA-Z0-9._-]+/g, "-");
  const uniqueName = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}-${safeName}`;
  const form = new FormData();
  form.append("file", blob, originalName);
  form.append("uploadPath", "images/user-uploads");
  form.append("fileName", uniqueName);

  const payload = await fetchKieJson(
    joinApiUrl(requestConfig.uploadBaseUrl, KIE_FILE_UPLOAD_PATH),
    {
      method: "POST",
      headers: { Authorization: `Bearer ${requestConfig.apiKey}` },
      body: form,
      signal,
    },
  );
  const uploadUrl = String(
    payload?.data?.downloadUrl
    || payload?.data?.fileUrl
    || payload?.data?.url
    || "",
  ).trim();
  if (!/^https?:\/\//i.test(uploadUrl)) {
    throw new Error(`KIE 已上传 ${source.name}，但响应中没有可用的图片 URL。`);
  }
  if (source.objectUrl === originalObjectUrl) source.kieUploadUrl = uploadUrl;
  return uploadUrl;
}

async function prepareKieInputUrls(node, imageSources, requestConfig) {
  const urls = [];
  const uploaded = [];
  for (let index = 0; index < imageSources.length; index += 1) {
    const source = imageSources[index];
    const isLocal = !/^https?:\/\//i.test(source.objectUrl || "");
    if (isLocal) node.progressLabel = `正在上传图片 ${index + 1}/${imageSources.length}`;
    const url = await uploadKieImage(source, requestConfig, node.abortController.signal);
    urls.push(url);
    if (isLocal) uploaded.push({ node: source.name, url });
  }
  return { urls, uploaded };
}

function extractKieTaskId(payload) {
  return String(payload?.data?.taskId || payload?.taskId || "").trim();
}

function extractKieResultUrls(payload) {
  let result = payload?.data?.resultJson;
  if (typeof result === "string") {
    try { result = JSON.parse(result); } catch { result = null; }
  }
  return Array.isArray(result?.resultUrls)
    ? result.resultUrls.map((url) => String(url || "").trim()).filter(Boolean)
    : [];
}

async function pollKieTask(node, taskId, requestConfig) {
  const endpoint = joinApiUrl(requestConfig.baseUrl, KIE_TASK_DETAILS_PATH);
  const queryEndpoint = `${endpoint}?taskId=${encodeURIComponent(taskId)}`;

  while (true) {
    if (performance.now() - node.startedAt > KIE_POLL_TIMEOUT_MS) {
      throw new Error("任务查询超时，请稍后通过任务 ID 查询结果。");
    }
    const payload = await fetchKieJson(queryEndpoint, {
      method: "GET",
      headers: { Authorization: `Bearer ${requestConfig.apiKey}` },
      signal: node.abortController.signal,
    });
    const state = String(payload?.data?.state || "unknown").toLowerCase();
    node.progressLabel = state === "generating" ? "生成中" : `任务 ${state}`;
    node.callDetails.task = { id: taskId, state, query_endpoint: queryEndpoint };

    if (state === "success") return { payload, urls: extractKieResultUrls(payload) };
    if (state === "fail") {
      throw new Error(payload?.data?.failMsg || payload?.msg || "KIE 图片生成任务失败。");
    }
    await waitForPollInterval(node.abortController.signal, KIE_POLL_INTERVAL_MS);
  }
}

function validateKieRequest(node, imageSources, prompt, group = getKieModelGroup(node)) {
  const is26 = isKie26Model(imageSources.length ? group.imageModel : group.textModel);
  const promptLimit = is26 ? 32000 : 20000;
  if (!prompt) return "请在本节点或已连接的文本节点中填写提示词。";
  if (prompt.length > promptLimit) return `提示词不能超过 ${promptLimit.toLocaleString("en-US")} 个字符。`;
  if (imageSources.length > 16) return "KIE 图生图最多支持 16 张输入图片。";

  const ratio = node.aspectRatio.value;
  const resolution = node.resolution.value;
  if (!KIE_RATIOS.includes(ratio) || !KIE_RESOLUTIONS.includes(resolution)) return "分辨率或比例无效。";
  if (is26) return KIE_QUALITIES.includes(node.quality.value) ? "" : "质量参数无效。";
  if (ratio === "auto" && resolution !== "1K") return "自动比例仅支持 1K 分辨率。";
  if (ratio === "1:1" && resolution === "4K") return "1:1 比例不支持 4K 分辨率。";
  if (imageSources.length && ["5:4", "4:5"].includes(ratio) && resolution !== "1K") {
    return `${ratio} 图生图仅支持 1K 分辨率。`;
  }
  if (!imageSources.length && resolution !== "1K" && ["5:4", "4:5", "3:1", "1:3", "9:21"].includes(ratio)) {
    return `${ratio} 文生图不支持 ${resolution} 分辨率。`;
  }
  return "";
}

async function generateWithKie(node) {
  const imageSources = getConnectedImageNodes(node);
  const textSources = getConnectedTextNodes(node);
  const prompt = getKiePrompt(node, textSources);
  const validationError = validateKieRequest(node, imageSources, prompt);
  if (validationError) {
    setKieStatus(node, validationError, "error");
    return;
  }
  if (!kieSettings.apiKey) {
    setKieStatus(node, "请先配置 KIE API Key。", "error");
    openSettings("kie");
    return;
  }

  node.generateButton.disabled = true;
  node.abortController?.abort();
  node.abortController = new AbortController();
  const requestConfig = { ...kieSettings };
  const endpoint = joinApiUrl(requestConfig.baseUrl, KIE_CREATE_TASK_PATH);
  const previewBody = buildKieRequest(node, imageSources, textSources);

  node.startedAt = performance.now();
  node.elapsedMs = null;
  node.callStatus = "提交中";
  node.lastError = "";
  node.progressLabel = imageSources.length ? "正在准备输入图片" : "正在提交任务";
  node.callDetails = { endpoint, body: previewBody, uploads: [] };
  node.hasRun = true;
  node.detailsButton.textContent = "调用详情";
  setKieRunActions(node, { details: true });
  setKieStatus(node, "正在提交任务 · 0 秒");
  node.timerId = window.setInterval(() => {
    setKieStatus(node, `${node.progressLabel} · ${formatGenerationElapsed(performance.now() - node.startedAt)}`);
  }, 250);

  try {
    const { urls: inputUrls, uploaded } = await prepareKieInputUrls(node, imageSources, requestConfig);
    // Freeze the selected group and inputs at submission time, before asynchronous uploads.
    const requestBody = { ...previewBody, input: { ...previewBody.input } };
    if (imageSources.length) requestBody.input.input_urls = inputUrls;
    node.callDetails.body = requestBody;
    node.callDetails.uploads = uploaded;
    node.progressLabel = "正在提交任务";
    const submitPayload = await fetchKieJson(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${requestConfig.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(requestBody),
      signal: node.abortController.signal,
    });
    const taskId = extractKieTaskId(submitPayload);
    if (!taskId) throw new Error("KIE 创建任务接口未返回 taskId。");

    node.callDetails.submit_response = submitPayload;
    node.callStatus = "查询中";
    node.progressLabel = "任务已提交";
    const { payload, urls } = await pollKieTask(node, taskId, requestConfig);
    if (!urls.length) throw new Error("KIE 任务成功，但未返回图片 URL。");

    stopKieTimer(node);
    node.callStatus = "生成成功";
    node.callDetails.response = {
      state: payload?.data?.state || null,
      costTime: payload?.data?.costTime || null,
      creditsConsumed: payload?.data?.creditsConsumed || null,
      resultUrls: urls,
    };
    setKieStatus(node, `生成完成 · ${formatGenerationElapsed(node.elapsedMs)}`, "done");
    setKieRunActions(node, { details: true });
    if (nodes.has(node.id)) createGenerationResults(node, urls, "KIE");
  } catch (error) {
    stopKieTimer(node);
    const failureMessage = error?.name === "AbortError"
      ? "生成已停止。"
      : error instanceof TypeError
        ? "请求失败，请检查网络、Base URL 或 CORS 设置。"
        : (error.message || String(error));
    node.callStatus = "生成失败";
    node.lastError = failureMessage;
    node.callDetails = { ...node.callDetails, error: failureMessage };
    setKieStatus(node, `生成失败 · ${formatGenerationElapsed(node.elapsedMs)}`, "error");
    setKieRunActions(node, { details: true, error: true });
  } finally {
    node.generateButton.disabled = false;
    node.abortController = null;
  }
}

function cloneKieNode(node) {
  const inputSourceIds = Array.from(connections.values())
    .filter((connection) => connection.toNodeId === node.id)
    .map((connection) => connection.fromNodeId);
  const clone = createKieNode({ x: node.x + 52, y: node.y + 52 });
  clone.localPromptValue = node.localPromptValue ?? (node.prompt.readOnly ? "" : node.prompt.value);
  clone.prompt.value = clone.localPromptValue;
  clone.model.value = node.model.value;
  refreshKieModelOptions(clone);
  clone.resolution.value = node.resolution.value;
  clone.aspectRatio.value = node.aspectRatio.value;
  clone.quality.value = node.quality.value;
  inputSourceIds.forEach((sourceNodeId) => connectNodes(sourceNodeId, clone.id));
  selectNode(clone.id);
  return clone;
}

function createKieNode({ x, y } = {}) {
  if (!kieSettings) return null;
  nodeSequence += 1;
  const id = `kie-${nodeSequence}`;
  const center = canvasCenter();
  const node = {
    id,
    type: "kie",
    x: Number.isFinite(x) ? x : center.x - NODE_WIDTH / 2,
    y: Number.isFinite(y) ? y : center.y - NODE_HEIGHT / 2,
    width: NODE_WIDTH,
    height: NODE_HEIGHT,
    name: `KIE Image2 ${nodeSequence}`,
    wasDragged: false,
    element: document.createElement("article"),
    title: document.createElement("span"),
    body: document.createElement("div"),
  };

  node.element.className = "canvas-node kie-node";
  node.element.dataset.nodeId = id;
  node.element.style.left = `${node.x}px`;
  node.element.style.top = `${node.y}px`;
  node.element.style.zIndex = String(++highestLayer);
  node.element.setAttribute("aria-label", node.name);

  const header = document.createElement("header");
  header.className = "node-header";
  const titleWrap = document.createElement("div");
  titleWrap.className = "node-title";
  const typeDot = document.createElement("span");
  typeDot.className = "node-type-dot";
  node.title.className = "node-title-text";
  node.title.textContent = node.name;
  titleWrap.append(typeDot, node.title);

  const cloneButton = document.createElement("button");
  cloneButton.className = "node-tool-button";
  cloneButton.type = "button";
  cloneButton.textContent = "克隆";
  cloneButton.addEventListener("pointerdown", (event) => event.stopPropagation());
  cloneButton.addEventListener("click", (event) => {
    event.stopPropagation();
    cloneKieNode(node);
  });
  const deleteButton = document.createElement("button");
  deleteButton.className = "node-delete";
  deleteButton.type = "button";
  deleteButton.textContent = "×";
  deleteButton.addEventListener("pointerdown", (event) => event.stopPropagation());
  deleteButton.addEventListener("click", (event) => {
    event.stopPropagation();
    removeNodeOrSelection(id);
  });
  const headerActions = document.createElement("div");
  headerActions.className = "node-header-actions";
  headerActions.append(cloneButton, deleteButton);
  header.append(titleWrap, headerActions);

  const ratioOptions = KIE_RATIOS.map((ratio) => `<option value="${ratio}">${ratio}</option>`).join("");
  const resolutionOptions = KIE_RESOLUTIONS.map((resolution) => `<option value="${resolution}">${resolution}</option>`).join("");
  const qualityOptions = KIE_QUALITIES.map((quality) => `<option value="${quality}">${quality}</option>`).join("");
  node.body.className = "node-body kie-body";
  node.body.innerHTML = `
    <div class="kie-input-preview" aria-label="输入图片预览"></div>
    <textarea class="kie-prompt" maxlength="20000" placeholder="输入图片生成提示词；连接图片后自动切换为图生图。" aria-label="KIE 提示词"></textarea>
    <div class="kie-config">
      <label class="kie-field wide">模型分组<select class="kie-model"></select></label>
      <label class="kie-field">分辨率<select class="kie-resolution">${resolutionOptions}</select></label>
      <label class="kie-field">图片比例<select class="kie-aspect">${ratioOptions}</select></label>
      <label class="kie-field">质量<select class="kie-quality">${qualityOptions}</select></label>
    </div>
    <div class="kie-generate-row">
      <div class="kie-run-summary">
        <span class="kie-status">文生图</span>
        <div class="kie-run-actions">
          <button class="kie-run-action kie-details" type="button">调用预览</button>
          <button class="kie-run-action kie-error-info hidden" type="button">错误信息</button>
        </div>
      </div>
      <button class="kie-generate" type="button">生成图片</button>
    </div>
  `;

  node.inputPreview = node.body.querySelector(".kie-input-preview");
  node.prompt = node.body.querySelector(".kie-prompt");
  node.localPromptValue = "";
  node.model = node.body.querySelector(".kie-model");
  node.resolution = node.body.querySelector(".kie-resolution");
  node.aspectRatio = node.body.querySelector(".kie-aspect");
  node.quality = node.body.querySelector(".kie-quality");
  node.resolution.value = kieSettings.defaults.resolution;
  node.aspectRatio.value = kieSettings.defaults.aspectRatio;
  node.quality.value = kieSettings.defaults.quality;
  node.status = node.body.querySelector(".kie-status");
  node.detailsButton = node.body.querySelector(".kie-details");
  node.errorButton = node.body.querySelector(".kie-error-info");
  node.generateButton = node.body.querySelector(".kie-generate");
  node.prompt.addEventListener("input", () => {
    if (!node.prompt.readOnly) node.localPromptValue = node.prompt.value;
  });
  node.model.addEventListener("change", () => refreshKieModelOptions(node));
  node.detailsButton.addEventListener("click", (event) => {
    event.stopPropagation();
    openGenerationDetails(node, false, !node.hasRun);
  });
  node.errorButton.addEventListener("click", (event) => {
    event.stopPropagation();
    openGenerationDetails(node, true);
  });
  node.generateButton.addEventListener("click", () => void generateWithKie(node));

  node.element.append(header, node.body);
  attachConnectionPorts(node);
  attachNodeDrag(node);
  surface.appendChild(node.element);
  nodes.set(id, node);
  refreshGeneratorInput(node);
  selectNode(id);
  updateEmptyState();
  return node;
}

async function fetchMartJson(url, options) {
  const response = await fetch(url, options);
  const text = await response.text();
  let payload = null;
  try { payload = text ? JSON.parse(text) : null; } catch { payload = null; }
  const code = Number(payload?.code);
  const apiFailed = payload?.error || (Number.isFinite(code) && code >= 400);
  if (!response.ok || apiFailed) {
    throw new Error(
      payload?.error?.message
      || payload?.message
      || payload?.msg
      || text
      || `${response.status} ${response.statusText}`,
    );
  }
  return payload;
}

function readBlobAsDataUrl(blob, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Aborted", "AbortError"));
      return;
    }
    const reader = new FileReader();
    const cleanup = () => signal?.removeEventListener("abort", onAbort);
    const onAbort = () => {
      reader.abort();
      cleanup();
      reject(new DOMException("Aborted", "AbortError"));
    };
    reader.onload = () => {
      cleanup();
      resolve(String(reader.result || ""));
    };
    reader.onerror = () => {
      cleanup();
      reject(reader.error || new Error("无法将图片转换为 Data URL。"));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
    reader.readAsDataURL(blob);
  });
}

function isDisallowedExtReferenceFormat(source, blob) {
  const mime = String(blob?.type || "").toLowerCase();
  const name = String(source.file?.name || source.name || "").toLowerCase();
  return mime === "image/gif" || mime === "image/bmp" || /\.(gif|bmp)$/.test(name);
}

async function uploadMartImage(source, requestConfig, signal, { isExt, resolution }) {
  if (/^https?:\/\//i.test(source.objectUrl || "")) {
    if (isExt && ["2k", "4k"].includes(resolution) && isDisallowedExtReferenceFormat(source, null)) {
      throw new Error(`Ext 版本在 ${resolution} 分辨率下不支持 GIF / BMP 参考图（${source.name}）。`);
    }
    return source.objectUrl;
  }
  if (requestConfig.uploadMode === "upload" && /^https?:\/\//i.test(source.martUploadUrl || "")) {
    return source.martUploadUrl;
  }

  const originalObjectUrl = source.objectUrl;
  const blob = await getImageSourceBlob(source, signal);
  if (isExt) {
    if (blob.size > 20 * 1024 * 1024) {
      throw new Error(`Ext 版本参考图单张不能超过 20 MB（${source.name}）。`);
    }
    if (["2k", "4k"].includes(resolution) && isDisallowedExtReferenceFormat(source, blob)) {
      throw new Error(`Ext 版本在 ${resolution} 分辨率下不支持 GIF / BMP 参考图（${source.name}）。`);
    }
  }

  if (requestConfig.uploadMode === "data-url") {
    return readBlobAsDataUrl(blob, signal);
  }

  const originalName = source.file?.name || source.name || "canvas-image.png";
  const form = new FormData();
  form.append("file", blob, originalName);
  const payload = await fetchMartJson(
    joinApiUrl(requestConfig.baseUrl, MART_UPLOAD_PATH),
    {
      method: "POST",
      headers: { Authorization: `Bearer ${requestConfig.apiKey}` },
      body: form,
      signal,
    },
  );
  const uploadUrl = String(
    payload?.url
    || payload?.data?.url
    || payload?.data?.downloadUrl
    || payload?.data?.fileUrl
    || "",
  ).trim();
  if (!/^https?:\/\//i.test(uploadUrl)) {
    throw new Error(`APIMart 已上传 ${source.name}，但响应中没有可用的图片 URL。`);
  }
  if (source.objectUrl === originalObjectUrl) source.martUploadUrl = uploadUrl;
  return uploadUrl;
}

async function prepareMartInputUrls(node, imageSources, requestConfig, modelSpec) {
  const urls = [];
  const uploaded = [];
  const resolution = node.resolution.value;
  for (let index = 0; index < imageSources.length; index += 1) {
    const source = imageSources[index];
    const isLocal = !/^https?:\/\//i.test(source.objectUrl || "");
    if (isLocal) {
      node.progressLabel = requestConfig.uploadMode === "data-url"
        ? `正在编码图片 ${index + 1}/${imageSources.length}`
        : `正在上传图片 ${index + 1}/${imageSources.length}`;
    }
    const url = await uploadMartImage(source, requestConfig, node.abortController.signal, {
      isExt: modelSpec.isExt,
      resolution,
    });
    urls.push(url);
    if (isLocal) uploaded.push({ node: source.name, url: requestConfig.uploadMode === "data-url" ? "[Data URL]" : url });
  }
  return { urls, uploaded };
}

function buildMartRequest(node, imageSources, textSources, inputUrls = null, outputFormat = martSettings?.defaults?.outputFormat || "png") {
  const spec = getMartModelSpec(node.model.value);
  const body = {
    model: spec.model,
    prompt: getKiePrompt(node, textSources),
    size: node.aspectRatio.value,
    resolution: node.resolution.value,
    output_format: outputFormat,
    n: 1,
  };
  if (spec.isExt) body.version = spec.version;
  if (!spec.isExt || node.quality.value !== "auto") body.quality = node.quality.value;
  if (node.complexity.value !== "default") body.complexity = node.complexity.value;
  if (imageSources.length) {
    body.image_urls = inputUrls || imageSources.map((source) => (
      /^https?:\/\//i.test(source.objectUrl || "")
        ? source.objectUrl
        : martSettings?.uploadMode === "data-url"
          ? `[Data URL：${source.name}]`
          : `[上传后生成的 URL：${source.name}]`
    ));
  }
  return body;
}

function buildMartCallPreview(node) {
  const imageSources = getConnectedImageNodes(node);
  const textSources = getConnectedTextNodes(node);
  return {
    endpoint: joinApiUrl(martSettings.baseUrl, MART_GENERATIONS_PATH),
    body: buildMartRequest(node, imageSources, textSources),
  };
}

function validateMartRequest(node, imageSources, prompt) {
  if (!prompt) return "请在本节点或已连接的文本节点中填写提示词。";
  if (prompt.length > 32000) return "提示词不能超过 32,000 个字符。";
  if (imageSources.length > 16) return "Mart Image2 图生图最多支持 16 张参考图。";
  const spec = getMartModelSpec(node.model.value);
  if (!MART_RESOLUTIONS.includes(node.resolution.value)) return "分辨率无效。";
  if (!getMartAllowedRatios(spec.id).includes(node.aspectRatio.value)) {
    return `${spec.label} 不支持比例 ${node.aspectRatio.value}。`;
  }
  if (!MART_QUALITIES.includes(node.quality.value)) return "质量参数无效。";
  if (!MART_COMPLEXITIES.some((item) => item.id === node.complexity.value)) return "规划强度无效。";
  return "";
}

function extractMartTaskId(payload) {
  if (Array.isArray(payload?.data)) return String(payload.data[0]?.task_id || payload.data[0]?.id || "").trim();
  return String(payload?.data?.task_id || payload?.task_id || "").trim();
}

function extractMartResultUrls(task) {
  const images = task?.result?.images;
  if (!Array.isArray(images)) return [];
  return images
    .flatMap((item) => (Array.isArray(item?.url) ? item.url : [item?.url]))
    .map((url) => String(url || "").trim())
    .filter(Boolean);
}

async function pollMartTask(node, taskId, requestConfig) {
  const queryEndpoint = joinApiUrl(requestConfig.baseUrl, `${MART_TASKS_PATH}/${encodeURIComponent(taskId)}`);
  while (true) {
    if (performance.now() - node.startedAt > MART_POLL_TIMEOUT_MS) {
      throw new Error("任务查询超时，请稍后通过任务 ID 查询结果。");
    }
    const payload = await fetchMartJson(queryEndpoint, {
      method: "GET",
      headers: { Authorization: `Bearer ${requestConfig.apiKey}` },
      signal: node.abortController.signal,
    });
    const task = payload?.data ?? payload;
    const status = String(task?.status || "unknown").toLowerCase();
    const progress = Number.isFinite(Number(task?.progress)) ? ` ${task.progress}%` : "";
    node.progressLabel = status === "processing" ? `生成中${progress}` : `任务 ${status}${progress}`;
    node.callDetails.task = { id: taskId, status, query_endpoint: queryEndpoint };

    if (status === "completed") return { task, urls: extractMartResultUrls(task) };
    if (status === "failed") {
      throw new Error(task?.error?.message || payload?.error?.message || "Mart 图片生成任务失败。");
    }
    await waitForPollInterval(node.abortController.signal, MART_POLL_INTERVAL_MS);
  }
}

async function generateWithMart(node) {
  const imageSources = getConnectedImageNodes(node);
  const textSources = getConnectedTextNodes(node);
  const prompt = getKiePrompt(node, textSources);
  const validationError = validateMartRequest(node, imageSources, prompt);
  if (validationError) {
    setKieStatus(node, validationError, "error");
    return;
  }
  if (!martSettings.apiKey) {
    setKieStatus(node, "请先配置 Mart API Key。", "error");
    openSettings("mart");
    return;
  }

  node.generateButton.disabled = true;
  node.abortController?.abort();
  node.abortController = new AbortController();
  const requestConfig = { ...martSettings, defaults: { ...martSettings.defaults } };
  const modelSpec = getMartModelSpec(node.model.value);
  const endpoint = joinApiUrl(requestConfig.baseUrl, MART_GENERATIONS_PATH);
  const previewBody = buildMartRequest(node, imageSources, textSources, null, requestConfig.defaults.outputFormat);

  node.startedAt = performance.now();
  node.elapsedMs = null;
  node.callStatus = "提交中";
  node.lastError = "";
  node.progressLabel = imageSources.length ? "正在准备输入图片" : "正在提交任务";
  node.callDetails = { endpoint, body: previewBody, uploads: [] };
  node.hasRun = true;
  node.detailsButton.textContent = "调用详情";
  setKieRunActions(node, { details: true });
  setKieStatus(node, "正在提交任务 · 0 秒");
  node.timerId = window.setInterval(() => {
    setKieStatus(node, `${node.progressLabel} · ${formatGenerationElapsed(performance.now() - node.startedAt)}`);
  }, 250);

  try {
    const { urls: inputUrls, uploaded } = await prepareMartInputUrls(node, imageSources, requestConfig, modelSpec);
    const requestBody = { ...previewBody };
    if (imageSources.length) requestBody.image_urls = inputUrls;
    node.callDetails.body = requestBody;
    node.callDetails.uploads = uploaded;
    node.progressLabel = "正在提交任务";
    const submitPayload = await fetchMartJson(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${requestConfig.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(requestBody),
      signal: node.abortController.signal,
    });
    const taskId = extractMartTaskId(submitPayload);
    if (!taskId) throw new Error("APIMart 创建任务接口未返回 task_id。");

    node.callDetails.submit_response = submitPayload;
    node.callStatus = "查询中";
    node.progressLabel = "任务已提交";
    const { task, urls } = await pollMartTask(node, taskId, requestConfig);
    if (!urls.length) throw new Error("APIMart 任务完成，但未返回图片 URL。");

    stopKieTimer(node);
    node.callStatus = "生成成功";
    node.callDetails.response = {
      status: task?.status || null,
      cost: task?.cost ?? null,
      credits_cost: task?.credits_cost ?? null,
      usage: task?.usage || null,
      resultUrls: urls,
    };
    setKieStatus(node, `生成完成 · ${formatGenerationElapsed(node.elapsedMs)}`, "done");
    setKieRunActions(node, { details: true });
    if (nodes.has(node.id)) createGenerationResults(node, urls, "Mart");
  } catch (error) {
    stopKieTimer(node);
    const failureMessage = error?.name === "AbortError"
      ? "生成已停止。"
      : error instanceof TypeError
        ? "请求失败，请检查网络、Base URL 或 CORS 设置。"
        : (error.message || String(error));
    node.callStatus = "生成失败";
    node.lastError = failureMessage;
    node.callDetails = { ...node.callDetails, error: failureMessage };
    setKieStatus(node, `生成失败 · ${formatGenerationElapsed(node.elapsedMs)}`, "error");
    setKieRunActions(node, { details: true, error: true });
  } finally {
    node.generateButton.disabled = false;
    node.abortController = null;
  }
}

function cloneMartNode(node) {
  const inputSourceIds = Array.from(connections.values())
    .filter((connection) => connection.toNodeId === node.id)
    .map((connection) => connection.fromNodeId);
  const clone = createMartNode({ x: node.x + 52, y: node.y + 52 });
  clone.localPromptValue = node.localPromptValue ?? (node.prompt.readOnly ? "" : node.prompt.value);
  clone.prompt.value = clone.localPromptValue;
  clone.model.value = node.model.value;
  syncMartNodeModelConstraints(clone);
  clone.resolution.value = node.resolution.value;
  clone.aspectRatio.value = node.aspectRatio.value;
  clone.quality.value = node.quality.value;
  clone.complexity.value = node.complexity.value;
  inputSourceIds.forEach((sourceNodeId) => connectNodes(sourceNodeId, clone.id));
  selectNode(clone.id);
  return clone;
}

function createMartNode({ x, y } = {}) {
  if (!martSettings) return null;
  nodeSequence += 1;
  const id = `mart-${nodeSequence}`;
  const center = canvasCenter();
  const node = {
    id,
    type: "mart",
    x: Number.isFinite(x) ? x : center.x - NODE_WIDTH / 2,
    y: Number.isFinite(y) ? y : center.y - NODE_HEIGHT / 2,
    width: NODE_WIDTH,
    height: NODE_HEIGHT,
    name: `Mart Image2 ${nodeSequence}`,
    wasDragged: false,
    element: document.createElement("article"),
    title: document.createElement("span"),
    body: document.createElement("div"),
  };

  node.element.className = "canvas-node mart-node";
  node.element.dataset.nodeId = id;
  node.element.style.left = `${node.x}px`;
  node.element.style.top = `${node.y}px`;
  node.element.style.zIndex = String(++highestLayer);
  node.element.setAttribute("aria-label", node.name);

  const header = document.createElement("header");
  header.className = "node-header";
  const titleWrap = document.createElement("div");
  titleWrap.className = "node-title";
  const typeDot = document.createElement("span");
  typeDot.className = "node-type-dot";
  node.title.className = "node-title-text";
  node.title.textContent = node.name;
  titleWrap.append(typeDot, node.title);

  const cloneButton = document.createElement("button");
  cloneButton.className = "node-tool-button";
  cloneButton.type = "button";
  cloneButton.textContent = "克隆";
  cloneButton.addEventListener("pointerdown", (event) => event.stopPropagation());
  cloneButton.addEventListener("click", (event) => {
    event.stopPropagation();
    cloneMartNode(node);
  });
  const deleteButton = document.createElement("button");
  deleteButton.className = "node-delete";
  deleteButton.type = "button";
  deleteButton.textContent = "×";
  deleteButton.addEventListener("pointerdown", (event) => event.stopPropagation());
  deleteButton.addEventListener("click", (event) => {
    event.stopPropagation();
    removeNodeOrSelection(id);
  });
  const headerActions = document.createElement("div");
  headerActions.className = "node-header-actions";
  headerActions.append(cloneButton, deleteButton);
  header.append(titleWrap, headerActions);

  const resolutionOptions = MART_RESOLUTIONS.map((value) => `<option value="${value}">${value}</option>`).join("");
  const qualityOptions = MART_QUALITIES.map((value) => `<option value="${value}">${value}</option>`).join("");
  const complexityOptions = MART_COMPLEXITIES.map((item) => `<option value="${item.id}">${item.label}</option>`).join("");
  node.body.className = "node-body kie-body";
  node.body.innerHTML = `
    <div class="kie-input-preview" aria-label="输入图片预览"></div>
    <textarea class="kie-prompt" maxlength="32000" placeholder="输入图片生成提示词；连接图片后自动切换为图生图。" aria-label="Mart 提示词"></textarea>
    <div class="kie-config mart-config">
      <label class="kie-field">模型版本<select class="mart-model"></select></label>
      <label class="kie-field">分辨率<select class="mart-resolution">${resolutionOptions}</select></label>
      <label class="kie-field">图片比例<select class="mart-aspect"></select></label>
      <label class="kie-field">质量<select class="mart-quality">${qualityOptions}</select></label>
      <label class="kie-field">规划强度<select class="mart-complexity">${complexityOptions}</select></label>
    </div>
    <div class="kie-generate-row">
      <div class="kie-run-summary">
        <span class="kie-status">文生图</span>
        <div class="kie-run-actions">
          <button class="kie-run-action kie-details" type="button">调用预览</button>
          <button class="kie-run-action kie-error-info hidden" type="button">错误信息</button>
        </div>
      </div>
      <button class="kie-generate" type="button">生成图片</button>
    </div>
  `;

  node.inputPreview = node.body.querySelector(".kie-input-preview");
  node.prompt = node.body.querySelector(".kie-prompt");
  node.localPromptValue = "";
  node.model = node.body.querySelector(".mart-model");
  node.resolution = node.body.querySelector(".mart-resolution");
  node.aspectRatio = node.body.querySelector(".mart-aspect");
  node.quality = node.body.querySelector(".mart-quality");
  node.complexity = node.body.querySelector(".mart-complexity");
  populateMartModelSelect(node.model);
  node.model.value = martSettings.defaultModelId;
  syncMartNodeModelConstraints(node);
  node.resolution.value = martSettings.defaults.resolution;
  node.aspectRatio.value = martSettings.defaults.aspectRatio;
  node.quality.value = martSettings.defaults.quality;
  node.complexity.value = martSettings.defaults.complexity;
  node.status = node.body.querySelector(".kie-status");
  node.detailsButton = node.body.querySelector(".kie-details");
  node.errorButton = node.body.querySelector(".kie-error-info");
  node.generateButton = node.body.querySelector(".kie-generate");
  node.prompt.addEventListener("input", () => {
    if (!node.prompt.readOnly) node.localPromptValue = node.prompt.value;
  });
  node.model.addEventListener("change", () => syncMartNodeModelConstraints(node));
  node.detailsButton.addEventListener("click", (event) => {
    event.stopPropagation();
    openGenerationDetails(node, false, !node.hasRun);
  });
  node.errorButton.addEventListener("click", (event) => {
    event.stopPropagation();
    openGenerationDetails(node, true);
  });
  node.generateButton.addEventListener("click", () => void generateWithMart(node));

  node.element.append(header, node.body);
  attachConnectionPorts(node);
  attachNodeDrag(node);
  surface.appendChild(node.element);
  nodes.set(id, node);
  refreshGeneratorInput(node);
  selectNode(id);
  updateEmptyState();
  return node;
}

function createNodesFromFiles(files, origin) {
  const imageFiles = Array.from(files).filter((file) => file.type.startsWith("image/"));
  imageFiles.forEach((file, index) => {
    const column = index % 3;
    const row = Math.floor(index / 3);
    createImageNode({
      x: origin.x + column * 38,
      y: origin.y + row * 38 + column * 24,
      file,
    });
  });
}

function fitToNodes() {
  if (!nodes.size) {
    resetView();
    return;
  }

  const values = Array.from(nodes.values());
  const minX = Math.min(...values.map((node) => node.x));
  const minY = Math.min(...values.map((node) => node.y));
  const maxX = Math.max(...values.map((node) => node.x + node.width));
  const maxY = Math.max(...values.map((node) => node.y + node.height));
  const boundsWidth = Math.max(1, maxX - minX);
  const boundsHeight = Math.max(1, maxY - minY);
  const rect = viewport.getBoundingClientRect();
  const padding = Math.min(180, rect.width * 0.16);

  view.scale = clamp(
    Math.min((rect.width - padding * 2) / boundsWidth, (rect.height - padding * 2) / boundsHeight, 1.5),
    MIN_SCALE,
    MAX_SCALE,
  );
  view.x = rect.width / 2 - ((minX + maxX) / 2) * view.scale;
  view.y = rect.height / 2 - ((minY + maxY) / 2) * view.scale;
  applyView();
}

function getSettingsNavItems() {
  return Array.from(settingsNav.querySelectorAll("[data-settings-section]"));
}

function selectSettingsSection(sectionId) {
  const targetId = settingsSections.has(sectionId) ? sectionId : "kie";
  activeSettingsSection = targetId;
  getSettingsNavItems().forEach((item) => {
    const isActive = item.dataset.settingsSection === targetId;
    item.classList.toggle("active", isActive);
    item.setAttribute("aria-selected", String(isActive));
  });
  settingsPanels.querySelectorAll("[data-settings-panel]").forEach((panel) => {
    const isActive = panel.dataset.settingsPanel === targetId;
    panel.classList.toggle("active", isActive);
    panel.hidden = !isActive;
  });
  settingsPanels.scrollTop = 0;
}

function openKieSettingsPanel() {
  if (!kieSettings) return false;
  kieBaseUrl.value = kieSettings.baseUrl;
  kieUploadBaseUrl.value = kieSettings.uploadBaseUrl;
  kieApiKey.value = kieSettings.apiKey;
  kieDefaultResolution.value = kieSettings.defaults.resolution;
  kieDefaultRatio.value = kieSettings.defaults.aspectRatio;
  kieDefaultQuality.value = kieSettings.defaults.quality;
  kieConfigNotice.textContent = kieConfigNoticeText || (globalThis.__CANVAS_CONFIG_SAVE_URL__
    ? "保存将写入 canvas/kie-image2.json，API Key 仅保存在浏览器。"
    : "保存将下载 kie-image2.json。请将文件放入项目 canvas 目录并发布；当前页面立即生效，重新加载时读取项目文件。API Key 不包含在文件中。");
  kieModelGroups.replaceChildren();
  kieSettings.modelGroups.forEach((group) => {
    appendKieModelGroup(group, group.id === kieSettings.defaultModelGroupId);
  });
  settingsMessage.textContent = "";
  return true;
}

async function saveKieSettingsPanel() {
  const baseUrl = cleanBaseUrl(kieBaseUrl.value);
  const uploadBaseUrl = cleanBaseUrl(kieUploadBaseUrl.value);
  const apiKey = kieApiKey.value.trim();
  if (!baseUrl) {
    settingsMessage.textContent = "请输入 KIE Base URL。";
    kieBaseUrl.focus();
    return;
  }
  if (!uploadBaseUrl) {
    settingsMessage.textContent = "请输入 KIE Upload Base URL。";
    kieUploadBaseUrl.focus();
    return;
  }
  const modelSettings = readKieModelGroupDraft();
  if (!modelSettings) return;
  let config;
  try {
    config = parseKieConfig({
      version: 1, baseUrl, uploadBaseUrl, ...modelSettings,
      defaults: { resolution: kieDefaultResolution.value, aspectRatio: kieDefaultRatio.value, quality: kieDefaultQuality.value },
    });
  } catch (error) {
    settingsMessage.textContent = error.message;
    return;
  }
  settingsSaveButton.disabled = true;
  try {
    window.localStorage.setItem(KIE_TOKEN_STORAGE_KEY, apiKey);
    await saveConfigJson(globalThis.__CANVAS_CONFIG_SAVE_URL__, KIE_CONFIG_FILE, config);
    kieSettings = { ...config, apiKey };
    try { window.localStorage.removeItem(KIE_SETTINGS_STORAGE_KEY); } catch { /* Token and JSON are already saved. */ }
    kieConfigNoticeText = "";
    nodes.forEach((node) => {
      if (isKieNode(node)) refreshKieModelOptions(node);
    });
    updateSettingsButtonState();
    closeSettings();
  } catch (error) {
    settingsMessage.textContent = error.message || "配置保存失败。";
  } finally {
    settingsSaveButton.disabled = false;
  }
}

function openMartSettingsPanel() {
  if (!martSettings) return false;
  martBaseUrl.value = martSettings.baseUrl;
  martApiKey.value = martSettings.apiKey;
  martUploadMode.value = martSettings.uploadMode;
  martDefaultModel.value = martSettings.defaultModelId;
  populateMartRatioSelect(martDefaultRatio, martDefaultModel.value);
  martDefaultResolution.value = martSettings.defaults.resolution;
  martDefaultRatio.value = martSettings.defaults.aspectRatio;
  martDefaultQuality.value = martSettings.defaults.quality;
  martDefaultComplexity.value = martSettings.defaults.complexity;
  martOutputFormat.value = martSettings.defaults.outputFormat;
  martConfigNotice.textContent = martConfigNoticeText || (globalThis.__CANVAS_MART_CONFIG_SAVE_URL__
    ? "保存将写入 canvas/mart-image2.json，API Key 仅保存在浏览器。"
    : "保存将下载 mart-image2.json。请将文件放入项目 canvas 目录并发布；当前页面立即生效，重新加载时读取项目文件。API Key 不包含在文件中。");
  martSettingsMessage.textContent = "";
  return true;
}

async function saveMartSettingsPanel() {
  const baseUrl = cleanBaseUrl(martBaseUrl.value);
  const apiKey = martApiKey.value.trim();
  if (!baseUrl) {
    martSettingsMessage.textContent = "请输入 APIMart Base URL。";
    martBaseUrl.focus();
    return;
  }
  let config;
  try {
    config = parseMartConfig({
      version: 1,
      baseUrl,
      uploadMode: martUploadMode.value,
      defaultModelId: martDefaultModel.value,
      defaults: {
        resolution: martDefaultResolution.value,
        aspectRatio: martDefaultRatio.value,
        quality: martDefaultQuality.value,
        complexity: martDefaultComplexity.value,
        outputFormat: martOutputFormat.value,
      },
    });
  } catch (error) {
    martSettingsMessage.textContent = error.message;
    return;
  }
  settingsSaveButton.disabled = true;
  try {
    window.localStorage.setItem(MART_TOKEN_STORAGE_KEY, apiKey);
    await saveConfigJson(globalThis.__CANVAS_MART_CONFIG_SAVE_URL__, MART_CONFIG_FILE, config);
    martSettings = { ...config, apiKey };
    martConfigNoticeText = "";
    nodes.forEach((node) => {
      if (isMartNode(node)) refreshGeneratorInput(node);
    });
    updateSettingsButtonState();
    closeSettings();
  } catch (error) {
    martSettingsMessage.textContent = error.message || "配置保存失败。";
  } finally {
    settingsSaveButton.disabled = false;
  }
}

// Register each configurable node's open/save handlers here as new node settings panels are added.
const settingsSections = new Map([
  ["kie", { open: openKieSettingsPanel, save: saveKieSettingsPanel }],
  ["mart", { open: openMartSettingsPanel, save: saveMartSettingsPanel }],
]);

function openSettings(sectionId) {
  const readySections = [];
  settingsSections.forEach((section, id) => {
    const tab = settingsNav.querySelector(`[data-settings-section="${id}"]`);
    const ready = section.open();
    if (tab) tab.disabled = !ready;
    if (ready) readySections.push(id);
  });
  if (!readySections.length) return;
  const requested = typeof sectionId === "string" ? sectionId : activeSettingsSection;
  const targetSection = readySections.includes(requested) ? requested : readySections[0];
  selectSettingsSection(targetSection);
  settingsDialog.showModal();
}

function closeSettings() {
  settingsDialog.close();
}

async function saveSettings() {
  if (settingsSaveButton.disabled) return;
  await settingsSections.get(activeSettingsSection)?.save();
}

function hideContextMenu() {
  contextMenu.classList.remove("open");
  contextMenu.setAttribute("aria-hidden", "true");
  connectionContextMenu.classList.remove("open");
  connectionContextMenu.setAttribute("aria-hidden", "true");
  contextConnectionId = null;
}

function selectAllNodes() {
  if (!nodes.size) return false;
  hideContextMenu();
  setSelectedNodes(nodes.keys());
  viewport.focus({ preventScroll: true });
  return true;
}

function copySelectedNodes() {
  if (!selectedNodeIds.size) return false;
  const copiedIds = new Set(selectedNodeIds);
  const copiedNodes = [];
  copiedIds.forEach((id) => {
    const node = nodes.get(id);
    if (!node) return;
    if (node.type === "image") {
      copiedNodes.push({
        id: node.id,
        type: "image",
        x: node.x,
        y: node.y,
        name: node.name,
        file: node.file || null,
        objectUrl: node.objectUrl || null,
        revokeObjectUrl: Boolean(node.revokeObjectUrl),
      });
    } else if (node.type === "text") {
      copiedNodes.push({
        id: node.id,
        type: "text",
        x: node.x,
        y: node.y,
        text: node.textInput.value,
      });
    } else if (node.type === "kie") {
      copiedNodes.push({
        id: node.id,
        type: "kie",
        x: node.x,
        y: node.y,
        localPromptValue: node.localPromptValue ?? (node.prompt.readOnly ? "" : node.prompt.value),
        model: node.model.value,
        resolution: node.resolution.value,
        aspectRatio: node.aspectRatio.value,
        quality: node.quality.value,
      });
    } else if (node.type === "mart") {
      copiedNodes.push({
        id: node.id,
        type: "mart",
        x: node.x,
        y: node.y,
        localPromptValue: node.localPromptValue ?? (node.prompt.readOnly ? "" : node.prompt.value),
        model: node.model.value,
        resolution: node.resolution.value,
        aspectRatio: node.aspectRatio.value,
        quality: node.quality.value,
        complexity: node.complexity.value,
      });
    }
  });
  if (!copiedNodes.length) return false;

  const copiedConnections = Array.from(connections.values())
    .filter((connection) => copiedIds.has(connection.fromNodeId) && copiedIds.has(connection.toNodeId))
    .map((connection) => ({
      fromNodeId: connection.fromNodeId,
      toNodeId: connection.toNodeId,
    }));

  nodeClipboard = {
    nodes: copiedNodes,
    connections: copiedConnections,
  };
  nodeClipboardPasteCount = 0;
  return true;
}

function pasteCopiedNodes({ anchorPoint = null } = {}) {
  if (!nodeClipboard?.nodes?.length) return false;

  let deltaX = 0;
  let deltaY = 0;
  if (anchorPoint) {
    const minX = Math.min(...nodeClipboard.nodes.map((item) => item.x));
    const minY = Math.min(...nodeClipboard.nodes.map((item) => item.y));
    deltaX = anchorPoint.x - minX;
    deltaY = anchorPoint.y - minY;
  } else {
    nodeClipboardPasteCount += 1;
    deltaX = nodeClipboardPasteCount * PASTE_OFFSET;
    deltaY = nodeClipboardPasteCount * PASTE_OFFSET;
  }

  const idMap = new Map();
  const createdIds = [];

  nodeClipboard.nodes.forEach((item) => {
    const x = item.x + deltaX;
    const y = item.y + deltaY;
    let created = null;

    if (item.type === "image") {
      if (item.file) {
        created = createImageNode({ x, y, file: item.file });
        if (created && item.name && created.name !== item.name) {
          created.name = item.name;
          created.title.textContent = item.name;
          created.element.setAttribute("aria-label", item.name);
        }
      } else if (item.objectUrl) {
        created = createImageNode({
          x,
          y,
          source: {
            src: item.objectUrl,
            name: item.name,
            file: null,
            revokeOnRemove: false,
          },
        });
      } else {
        created = createImageNode({ x, y });
      }
    } else if (item.type === "text") {
      created = createTextNode({ x, y, text: item.text, autoFocus: false });
    } else if (item.type === "kie") {
      created = createKieNode({ x, y });
      if (created) {
        created.localPromptValue = item.localPromptValue;
        created.prompt.value = item.localPromptValue;
        if (Array.from(created.model.options).some((opt) => opt.value === item.model)) {
          created.model.value = item.model;
        }
        refreshKieModelOptions(created);
        created.resolution.value = item.resolution;
        created.aspectRatio.value = item.aspectRatio;
        created.quality.value = item.quality;
      }
    } else if (item.type === "mart") {
      created = createMartNode({ x, y });
      if (created) {
        created.localPromptValue = item.localPromptValue;
        created.prompt.value = item.localPromptValue;
        if (Array.from(created.model.options).some((opt) => opt.value === item.model)) {
          created.model.value = item.model;
        }
        syncMartNodeModelConstraints(created);
        created.resolution.value = item.resolution;
        created.aspectRatio.value = item.aspectRatio;
        created.quality.value = item.quality;
        created.complexity.value = item.complexity;
      }
    }

    if (created) {
      idMap.set(item.id, created.id);
      createdIds.push(created.id);
    }
  });

  nodeClipboard.connections.forEach((connection) => {
    const fromId = idMap.get(connection.fromNodeId);
    const toId = idMap.get(connection.toNodeId);
    if (fromId && toId) connectNodes(fromId, toId);
  });

  if (!createdIds.length) return false;
  setSelectedNodes(createdIds, createdIds[0]);
  viewport.focus({ preventScroll: true });
  return true;
}

function showContextMenu(clientX, clientY) {
  hideContextMenu();
  contextCanvasPoint = screenToCanvas(clientX, clientY);
  selectAllNodesButton.disabled = nodes.size === 0;
  copyNodesButton.disabled = selectedNodeIds.size === 0;
  pasteNodesButton.disabled = !nodeClipboard?.nodes?.length;
  contextMenu.classList.add("open");
  contextMenu.setAttribute("aria-hidden", "false");

  const margin = 10;
  const width = contextMenu.offsetWidth;
  const height = contextMenu.offsetHeight;
  contextMenu.style.left = `${clamp(clientX, margin, window.innerWidth - width - margin)}px`;
  contextMenu.style.top = `${clamp(clientY, margin, window.innerHeight - height - margin)}px`;
  createImageNodeButton.focus();
}

function showConnectionContextMenu(connectionId, clientX, clientY) {
  hideContextMenu();
  contextConnectionId = connectionId;
  connectionContextMenu.classList.add("open");
  connectionContextMenu.setAttribute("aria-hidden", "false");

  const margin = 10;
  const width = connectionContextMenu.offsetWidth;
  const height = connectionContextMenu.offsetHeight;
  connectionContextMenu.style.left = `${clamp(clientX, margin, window.innerWidth - width - margin)}px`;
  connectionContextMenu.style.top = `${clamp(clientY, margin, window.innerHeight - height - margin)}px`;
  deleteConnectionButton.focus();
}

viewport.addEventListener("wheel", (event) => {
  if (event.target instanceof Element && event.target.closest(".text-node-input, .kie-prompt")) return;
  event.preventDefault();
  hideContextMenu();
  const factor = Math.exp(-event.deltaY * 0.0012);
  setScale(view.scale * factor, event.clientX, event.clientY);
}, { passive: false });

viewport.addEventListener("pointerdown", (event) => {
  if (event.button === 1) {
    event.preventDefault();
    event.stopPropagation();
    hideContextMenu();
    const pointerId = event.pointerId;
    const start = { x: event.clientX, y: event.clientY };
    const origin = { x: view.x, y: view.y };
    let moved = false;
    let finished = false;

    try {
      viewport.setPointerCapture(pointerId);
    } catch {
      // Pointer capture is an enhancement; window-level listeners remain as fallback.
    }

    const onMove = (moveEvent) => {
      if (moveEvent.pointerId !== pointerId) return;
      moveEvent.preventDefault();
      moveEvent.stopPropagation();
      if (!moved && Math.hypot(moveEvent.clientX - start.x, moveEvent.clientY - start.y) > 3) {
        moved = true;
        hideContextMenu();
        viewport.classList.add("panning");
      }
      if (!moved) return;
      view.x = origin.x + moveEvent.clientX - start.x;
      view.y = origin.y + moveEvent.clientY - start.y;
      applyView();
    };

    const finishPan = (endEvent) => {
      if (finished || endEvent.pointerId !== pointerId) return;
      finished = true;
      if (endEvent.cancelable) endEvent.preventDefault();
      endEvent.stopPropagation();
      viewport.classList.remove("panning");
      try {
        if (viewport.hasPointerCapture(pointerId)) viewport.releasePointerCapture(pointerId);
      } catch {
        // The browser may already have released capture during cancellation.
      }
      window.removeEventListener("pointermove", onMove, true);
      window.removeEventListener("pointerup", onUp, true);
      window.removeEventListener("pointercancel", onCancel, true);
    };

    const onUp = (upEvent) => finishPan(upEvent);
    const onCancel = (cancelEvent) => finishPan(cancelEvent);

    window.addEventListener("pointermove", onMove, { capture: true, passive: false });
    window.addEventListener("pointerup", onUp, { capture: true, passive: false });
    window.addEventListener("pointercancel", onCancel, { capture: true, passive: false });
    return;
  }

  if (event.button !== 0) return;
  const isBackground = event.target === viewport
    || event.target === panLayer
    || event.target === surface
    || event.target === connectionLayer
    || event.target === connectionList;
  if (!isBackground) return;
  event.preventDefault();
  event.stopPropagation();
  viewport.focus({ preventScroll: true });
  hideContextMenu();

  const viewportRect = viewport.getBoundingClientRect();
  const start = { x: event.clientX, y: event.clientY };
  const initialSelection = (event.shiftKey || event.ctrlKey || event.metaKey)
    ? new Set(selectedNodeIds)
    : new Set();
  let moved = false;

  const onMove = (moveEvent) => {
    moved = moved || Math.hypot(moveEvent.clientX - start.x, moveEvent.clientY - start.y) > 3;
    const currentX = clamp(moveEvent.clientX, viewportRect.left, viewportRect.right);
    const currentY = clamp(moveEvent.clientY, viewportRect.top, viewportRect.bottom);
    const left = Math.min(start.x, currentX);
    const top = Math.min(start.y, currentY);
    const right = Math.max(start.x, currentX);
    const bottom = Math.max(start.y, currentY);
    selectionMarquee.classList.toggle("active", moved);
    selectionMarquee.style.left = `${left - viewportRect.left}px`;
    selectionMarquee.style.top = `${top - viewportRect.top}px`;
    selectionMarquee.style.width = `${right - left}px`;
    selectionMarquee.style.height = `${bottom - top}px`;

    const nextSelection = new Set(initialSelection);
    if (moved) {
      nodes.forEach((node) => {
        const rect = node.element.getBoundingClientRect();
        const intersects = rect.right >= left && rect.left <= right && rect.bottom >= top && rect.top <= bottom;
        if (intersects) nextSelection.add(node.id);
      });
    }
    setSelectedNodes(nextSelection);
  };

  const onUp = () => {
    if (!moved) setSelectedNodes(initialSelection);
    selectionMarquee.classList.remove("active");
    selectionMarquee.removeAttribute("style");
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerup", onUp);
    window.removeEventListener("pointercancel", onUp);
  };

  window.addEventListener("pointermove", onMove);
  window.addEventListener("pointerup", onUp);
  window.addEventListener("pointercancel", onUp);
}, true);

viewport.addEventListener("contextmenu", (event) => {
  event.preventDefault();
  event.stopPropagation();
  showContextMenu(event.clientX, event.clientY);
});

viewport.addEventListener("mousedown", (event) => {
  if (event.button === 1) event.preventDefault();
}, true);

viewport.addEventListener("auxclick", (event) => {
  if (event.button !== 1) return;
  event.preventDefault();
  event.stopPropagation();
});

viewport.addEventListener("dragstart", (event) => {
  event.preventDefault();
});

viewport.addEventListener("dragenter", (event) => {
  if (!Array.from(event.dataTransfer?.types || []).includes("Files")) return;
  event.preventDefault();
  dragDepth += 1;
  dropOverlay.classList.add("visible");
});

viewport.addEventListener("dragover", (event) => {
  if (!Array.from(event.dataTransfer?.types || []).includes("Files")) return;
  event.preventDefault();
  if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
});

viewport.addEventListener("dragleave", (event) => {
  event.preventDefault();
  dragDepth = Math.max(0, dragDepth - 1);
  if (!dragDepth) dropOverlay.classList.remove("visible");
});

viewport.addEventListener("drop", (event) => {
  event.preventDefault();
  dragDepth = 0;
  dropOverlay.classList.remove("visible");
  const files = event.dataTransfer?.files;
  if (!files?.length) return;
  const point = screenToCanvas(event.clientX, event.clientY);
  createNodesFromFiles(files, { x: point.x - NODE_WIDTH / 2, y: point.y - NODE_HEIGHT / 2 });
});

createImageNodeButton.addEventListener("click", () => {
  createImageNode({
    x: contextCanvasPoint.x - NODE_WIDTH / 2,
    y: contextCanvasPoint.y - NODE_HEIGHT / 2,
  });
  hideContextMenu();
});

createTextNodeButton.addEventListener("click", () => {
  createTextNode({
    x: contextCanvasPoint.x - NODE_WIDTH / 2,
    y: contextCanvasPoint.y - NODE_HEIGHT / 2,
  });
  hideContextMenu();
});

createKieNodeButton.addEventListener("click", () => {
  createKieNode({
    x: contextCanvasPoint.x - NODE_WIDTH / 2,
    y: contextCanvasPoint.y - NODE_HEIGHT / 2,
  });
  hideContextMenu();
});

createMartNodeButton.addEventListener("click", () => {
  createMartNode({
    x: contextCanvasPoint.x - NODE_WIDTH / 2,
    y: contextCanvasPoint.y - NODE_HEIGHT / 2,
  });
  hideContextMenu();
});

selectAllNodesButton.addEventListener("click", () => {
  selectAllNodes();
});

copyNodesButton.addEventListener("click", () => {
  copySelectedNodes();
  hideContextMenu();
});

pasteNodesButton.addEventListener("click", () => {
  pasteCopiedNodes({ anchorPoint: contextCanvasPoint });
  hideContextMenu();
});

zoomInButton.addEventListener("click", () => setScale(view.scale * ZOOM_STEP));
zoomOutButton.addEventListener("click", () => setScale(view.scale / ZOOM_STEP));
zoomResetButton.addEventListener("click", () => setScale(1));
fitButton.addEventListener("click", fitToNodes);
function preloadPromptGuide() {
  if (!promptGuideFrame.hasAttribute("src")) promptGuideFrame.src = "prompt-guide.html?v=20261210-1";
}
if ("requestIdleCallback" in window) window.requestIdleCallback(preloadPromptGuide, { timeout: 1500 });
else window.setTimeout(preloadPromptGuide, 300);
promptGuideButton.addEventListener("click", () => {
  hideContextMenu();
  preloadPromptGuide();
  promptGuideDialog.showModal();
  promptGuideFrame.contentWindow?.postMessage({ type: "prompt-guide:open" }, location.origin);
});
document.getElementById("promptGuideClose").addEventListener("click", () => promptGuideDialog.close());
window.addEventListener("message", (event) => {
  if (event.origin !== location.origin || event.source !== promptGuideFrame.contentWindow || !promptGuideDialog.open) return;
  if (event.data?.type === "prompt-guide:close") promptGuideDialog.close();
  if (event.data?.type === "prompt-guide:create-nodes"
      && typeof event.data.content === "string" && event.data.content.trim()) {
    const images = event.data.images || [];
    if (!Array.isArray(images) || images.some((name) => typeof name !== "string"
        || !name.trim() || /[/\\]/.test(name) || name === "." || name === "..")) return;
    promptGuideDialog.close();
    const textNode = createTextNode({ text: event.data.content, autoFocus: images.length === 0 });
    const createdIds = [textNode.id];
    images.forEach((name, index) => {
      const imageNode = createImageNode({
        x: textNode.x + (index % 3) * (NODE_WIDTH + 48),
        y: textNode.y + (Math.floor(index / 3) + 1) * (NODE_HEIGHT + 48),
        source: { src: `img/${encodeURIComponent(name)}`, name },
      });
      createdIds.push(imageNode.id);
    });
    setSelectedNodes(createdIds, textNode.id);
    if (images.length) {
      fitToNodes();
      viewport.focus({ preventScroll: true });
    }
  }
});
settingsButton.addEventListener("click", () => openSettings());
settingsNav.addEventListener("click", (event) => {
  const item = event.target.closest("[data-settings-section]");
  if (item) selectSettingsSection(item.dataset.settingsSection);
});
settingsNav.addEventListener("keydown", (event) => {
  const items = getSettingsNavItems();
  const currentIndex = items.indexOf(event.target.closest("[data-settings-section]"));
  if (currentIndex < 0) return;
  if (event.key === "ArrowDown" || event.key === "ArrowRight") {
    event.preventDefault();
    const nextItem = items[(currentIndex + 1) % items.length];
    selectSettingsSection(nextItem.dataset.settingsSection);
    nextItem.focus();
  } else if (event.key === "ArrowUp" || event.key === "ArrowLeft") {
    event.preventDefault();
    const prevItem = items[(currentIndex - 1 + items.length) % items.length];
    selectSettingsSection(prevItem.dataset.settingsSection);
    prevItem.focus();
  }
});
settingsCloseButton.addEventListener("click", closeSettings);
settingsCancelButton.addEventListener("click", closeSettings);
settingsSaveButton.addEventListener("click", saveSettings);
kieAddModelGroup.addEventListener("click", () => {
  const row = appendKieModelGroup({
    id: globalThis.crypto?.randomUUID?.() || `group-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    name: "",
    textModel: "",
    imageModel: "",
  });
  row.querySelector(".model-group-name").focus();
});
kieApiKeyClear.addEventListener("click", () => {
  kieApiKey.value = "";
  kieApiKey.focus();
});
martApiKeyClear.addEventListener("click", () => {
  martApiKey.value = "";
  martApiKey.focus();
});
martDefaultModel.addEventListener("change", () => {
  populateMartRatioSelect(martDefaultRatio, martDefaultModel.value);
});
settingsDialog.addEventListener("click", (event) => {
  if (event.target === settingsDialog) closeSettings();
});

deleteConnectionButton.addEventListener("click", () => {
  const connectionId = contextConnectionId;
  hideContextMenu();
  if (connectionId) removeConnection(connectionId);
});

document.addEventListener("pointerdown", (event) => {
  if (!contextMenu.contains(event.target) && !connectionContextMenu.contains(event.target)) {
    hideContextMenu();
  }
});

document.addEventListener("keydown", (event) => {
  if (promptGuideDialog.open) return;
  if (previewDialog.open || settingsDialog.open || generationDetailsDialog.open) return;
  const editable = isEditableElement(event.target);
  const hasModifier = (event.ctrlKey || event.metaKey) && !event.altKey;
  const key = event.key.toLowerCase();

  if (hasModifier && !editable) {
    if (key === "a") {
      event.preventDefault();
      selectAllNodes();
      return;
    }
    if (key === "c" && selectedNodeIds.size) {
      event.preventDefault();
      copySelectedNodes();
      return;
    }
    if (key === "v" && nodeClipboard?.nodes?.length) {
      event.preventDefault();
      pasteCopiedNodes();
      return;
    }
  }

  if ((event.key === "Delete" || event.key === "Backspace") && selectedNodeIds.size && !editable && !previewDialog.open) {
    event.preventDefault();
    Array.from(selectedNodeIds).forEach((nodeId) => removeNode(nodeId));
  }
  if ((event.key === "Delete" || event.key === "Backspace") && selectedConnectionId && !editable) {
    event.preventDefault();
    removeConnection(selectedConnectionId);
  }
  if (event.key === "Escape") {
    hideContextMenu();
    selectNode(null);
    if (previewDialog.open) previewDialog.close();
  }
});

previewCloseButton.addEventListener("click", () => previewDialog.close());
previewDialog.addEventListener("click", (event) => {
  if (event.target !== previewImage && !previewCloseButton.contains(event.target)) {
    previewDialog.close();
  }
});
previewDialog.addEventListener("close", () => {
  previewImage.removeAttribute("src");
  previewCaption.textContent = "";
});

generationDetailsClose.addEventListener("click", () => generationDetailsDialog.close());
generationDetailsDialog.addEventListener("click", (event) => {
  if (event.target === generationDetailsDialog) generationDetailsDialog.close();
});

window.addEventListener("resize", hideContextMenu);
window.addEventListener("beforeunload", () => {
  nodes.forEach((node) => {
    if (node.objectUrl && node.revokeObjectUrl) URL.revokeObjectURL(node.objectUrl);
    if (node.timerId) window.clearInterval(node.timerId);
    node.abortController?.abort();
  });
});

resetView();
updateEmptyState();
kieDefaultResolution.replaceChildren(...KIE_RESOLUTIONS.map((value) => new Option(value, value)));
kieDefaultRatio.replaceChildren(...KIE_RATIOS.map((value) => new Option(value, value)));
kieDefaultQuality.replaceChildren(...KIE_QUALITIES.map((value) => new Option(value, value)));
populateMartModelSelect(martDefaultModel);
martDefaultResolution.replaceChildren(...MART_RESOLUTIONS.map((value) => new Option(value, value)));
populateMartRatioSelect(martDefaultRatio, MART_MODELS[0].id);
martDefaultQuality.replaceChildren(...MART_QUALITIES.map((value) => new Option(value, value)));
martDefaultComplexity.replaceChildren(...MART_COMPLEXITIES.map((item) => new Option(item.label, item.id)));
martOutputFormat.replaceChildren(...MART_OUTPUT_FORMATS.map((value) => new Option(value.toUpperCase(), value)));
settingsButton.disabled = true;
createKieNodeButton.disabled = true;
createMartNodeButton.disabled = true;
Promise.allSettled([loadKieSettings(), loadMartSettings()]).then(([kieResult, martResult]) => {
  if (kieResult.status === "fulfilled") {
    createKieNodeButton.disabled = false;
  } else {
    console.error(kieResult.reason?.message || kieResult.reason);
  }
  if (martResult.status === "fulfilled") {
    createMartNodeButton.disabled = false;
  } else {
    console.error(martResult.reason?.message || martResult.reason);
  }
  if (kieResult.status === "fulfilled" || martResult.status === "fulfilled") {
    settingsButton.disabled = false;
    updateSettingsButtonState();
  } else {
    settingsButton.title = `配置加载失败：${kieResult.reason?.message || "未知错误"}`;
    emptyGuide.querySelector("p").textContent = `节点配置加载失败，请检查 canvas/${KIE_CONFIG_FILE} 与 canvas/${MART_CONFIG_FILE} 后刷新。`;
  }
});

try {
  window.localStorage.removeItem("canvas:image2-settings:v1");
} catch {
  // Ignore unavailable browser storage while removing the obsolete credentials.
}
