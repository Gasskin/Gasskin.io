(() => {
  'use strict';

  const MAX_CANVAS_DIM = 16384;
  const MAX_CANVAS_PIXELS = 268435456; // 16384 * 16384
  const MAX_PREVIEW_DIM = 2400;

  const state = {
    images: [], // { id, name, width, height, url, img }
    nextId: 1,
    rows: 1,
    cols: 1,
    userEditedGrid: false,
    gap: 0,
    outerMargin: false,
    ratioWidth: 16,
    ratioHeight: 9,
    gapColor: '#ffffff',
    padColor: '#ffffff',
    zoomMode: 'fit', // 'fit' | 'manual'
    zoom: 1,
    panX: 0,
    panY: 0,
    lastLayout: null,
    brush: {
      tool: 'none', // 'none' | 'brush' | 'lasso' | 'erase' | 'eyedropper'
      color: '#5b8def',
      size: 40,
      opacity: 1,
      feather: 0.5,
    },
    strokes: [], // { tool: 'brush' | 'lasso' | 'erase', color, size, opacity, feather, points: [{x, y}] }
    redoStack: [],
  };

  // DOM Elements
  const dropzone = document.getElementById('dropzone');
  const fileInput = document.getElementById('fileInput');
  const imageCountBadge = document.getElementById('imageCountBadge');
  const listToolbar = document.getElementById('listToolbar');
  const sortNameBtn = document.getElementById('sortNameBtn');
  const reverseOrderBtn = document.getElementById('reverseOrderBtn');
  const clearAllBtn = document.getElementById('clearAllBtn');
  const imageList = document.getElementById('imageList');

  const modeInput = document.getElementById('modeInput');
  const rowsInput = document.getElementById('rowsInput');
  const colsInput = document.getElementById('colsInput');
  const gapInput = document.getElementById('gapInput');
  const outerMarginInput = document.getElementById('outerMarginInput');
  const preventOverlap = document.getElementById('preventOverlap');
  const lockRatio = document.getElementById('lockRatio');
  const ratioWidth = document.getElementById('ratioWidth');
  const ratioHeight = document.getElementById('ratioHeight');
  const ratioNote = document.getElementById('ratioNote');
  const gapColorPicker = document.getElementById('gapColorPicker');
  const gapColorHex = document.getElementById('gapColorHex');
  const padColorPicker = document.getElementById('padColorPicker');
  const padColorHex = document.getElementById('padColorHex');

  const downloadBtn = document.getElementById('downloadBtn');
  const copyBtn = document.getElementById('copyBtn');

  const metricOutput = document.getElementById('metricOutput');
  const metricCell = document.getElementById('metricCell');
  const metricSlots = document.getElementById('metricSlots');
  const warningBar = document.getElementById('warningBar');

  const viewport = document.getElementById('viewport');
  const emptyState = document.getElementById('emptyState');
  const canvasStage = document.getElementById('canvasStage');
  const previewCanvas = document.getElementById('previewCanvas');
  const selection = document.getElementById('selection');
  const guideX = document.getElementById('guideX');
  const guideY = document.getElementById('guideY');

  const zoomOutBtn = document.getElementById('zoomOutBtn');
  const zoomInBtn = document.getElementById('zoomInBtn');
  const zoomFitBtn = document.getElementById('zoomFitBtn');
  const zoom100Btn = document.getElementById('zoom100Btn');
  const zoomLabel = document.getElementById('zoomLabel');
  const toastEl = document.getElementById('toast');

  const strokeCountBadge = document.getElementById('strokeCountBadge');
  const toolNoneBtn = document.getElementById('toolNoneBtn');
  const toolBrushBtn = document.getElementById('toolBrushBtn');
  const toolLassoBtn = document.getElementById('toolLassoBtn');
  const toolEraseBtn = document.getElementById('toolEraseBtn');
  const brushPreviewCanvas = document.getElementById('brushPreviewCanvas');
  const brushColorRow = document.getElementById('brushColorRow');
  const brushColorPicker = document.getElementById('brushColorPicker');
  const brushColorHex = document.getElementById('brushColorHex');
  const eyedropperBtn = document.getElementById('eyedropperBtn');
  const brushSizeLabel = document.getElementById('brushSizeLabel');
  const brushSizeRange = document.getElementById('brushSizeRange');
  const brushSizeInput = document.getElementById('brushSizeInput');
  const brushOpacityRange = document.getElementById('brushOpacityRange');
  const brushOpacityValue = document.getElementById('brushOpacityValue');
  const brushFeatherRange = document.getElementById('brushFeatherRange');
  const brushFeatherValue = document.getElementById('brushFeatherValue');
  const brushUndoBtn = document.getElementById('brushUndoBtn');
  const brushRedoBtn = document.getElementById('brushRedoBtn');
  const brushClearBtn = document.getElementById('brushClearBtn');
  const brushCursor = document.getElementById('brushCursor');
  const brushCursorInner = document.getElementById('brushCursorInner');
  const eyedropperTip = document.getElementById('eyedropperTip');
  const eyedropperSwatch = document.getElementById('eyedropperSwatch');
  const eyedropperHex = document.getElementById('eyedropperHex');

  // 复用离屏画布，避免绘制时频繁分配内存
  const strokeScratchCanvas = document.createElement('canvas');
  const strokeScratchCtx = strokeScratchCanvas.getContext('2d');
  const brushLayerCanvas = document.createElement('canvas');
  const brushLayerCtx = brushLayerCanvas.getContext('2d');
  const liveBaseCanvas = document.createElement('canvas');
  const liveBaseCtx = liveBaseCanvas.getContext('2d', { alpha: false });
  const liveBrushBaseCanvas = document.createElement('canvas');
  const liveBrushBaseCtx = liveBrushBaseCanvas.getContext('2d');
  const liveBrushWorkCanvas = document.createElement('canvas');
  const liveBrushWorkCtx = liveBrushWorkCanvas.getContext('2d');

  let toastTimer = null;
  let dragSrcIndex = null;
  let drag = null;
  let activeStroke = null;
  let strokeRafId = 0;
  let cursorRafId = 0;
  let isSpaceDown = false;
  let isAltDown = false;
  let cachedViewportRect = null;
  let cachedCanvasRect = null;
  let eyedropperSnapshot = null; // { width, height, data }
  let lastCursorOuterDiam = -1;
  let lastCursorInnerDiam = -1;
  let lastCursorShowInner = null;
  let lastCursorIsErase = null;
  const lastPointer = { clientX: 0, clientY: 0, inside: false, pointerType: 'mouse' };

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, 2400);
  }

  function normalizeHex(val) {
    if (!val) return null;
    let s = val.trim();
    if (!s.startsWith('#')) s = '#' + s;
    if (/^#[0-9a-fA-F]{3}$/.test(s)) {
      s = '#' + s[1] + s[1] + s[2] + s[2] + s[3] + s[3];
    }
    if (/^#[0-9a-fA-F]{6}$/.test(s)) {
      return s.toLowerCase();
    }
    return null;
  }

  function clampInt(val, min, max, fallback) {
    const n = parseInt(val, 10);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  }

  function loadImageFile(file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        resolve({
          id: state.nextId++,
          name: file.name || `粘贴图片-${state.nextId}.png`,
          width: img.naturalWidth,
          height: img.naturalHeight,
          url,
          img,
        });
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error(`无法解析图片: ${file.name}`));
      };
      img.src = url;
    });
  }

  async function addFiles(fileList) {
    const files = Array.from(fileList || []).filter((f) => f.type && f.type.startsWith('image/'));
    if (files.length === 0) {
      if (fileList && fileList.length > 0) {
        showToast('未检测到支持的图片文件');
      }
      return;
    }

    const wasEmpty = state.images.length === 0;
    const loaded = [];
    for (const file of files) {
      try {
        loaded.push(await loadImageFile(file));
      } catch (err) {
        console.warn(err);
      }
    }

    if (loaded.length === 0) {
      showToast('图片加载失败');
      return;
    }

    state.images.push(...loaded);
    if (modeInput.value === 'free') {
      state.zoomMode = 'fit';
      placeNewImages();
    }

    // 首次添加图片且用户未手动改过行列时，自动设置合适的初始网格
    if (wasEmpty || !state.userEditedGrid) {
      const n = state.images.length;
      const cols = Math.ceil(Math.sqrt(n));
      const rows = Math.ceil(n / cols);
      state.rows = rows;
      state.cols = cols;
      rowsInput.value = String(rows);
      colsInput.value = String(cols);
    }

    renderAll();
    showToast(`已添加 ${loaded.length} 张图片`);
  }

  function removeImage(index) {
    const [removed] = state.images.splice(index, 1);
    if (removed) URL.revokeObjectURL(removed.url);
    if (modeInput.value === 'free') state.zoomMode = 'fit';
    if (state.images.length === 0) {
      state.userEditedGrid = false;
      state.rows = 1;
      state.cols = 1;
      rowsInput.value = '1';
      colsInput.value = '1';
      state.strokes = [];
      state.redoStack = [];
    }
    renderAll();
  }

  function clearAllImages() {
    for (const item of state.images) {
      URL.revokeObjectURL(item.url);
    }
    state.images = [];
    state.userEditedGrid = false;
    state.rows = 1;
    state.cols = 1;
    rowsInput.value = '1';
    colsInput.value = '1';
    state.strokes = [];
    state.redoStack = [];
    renderAll();
  }

  function freeBounds() {
    let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
    for (const item of state.images) {
      if (item.x === undefined) continue;
      left = Math.min(left, item.x);
      top = Math.min(top, item.y);
      right = Math.max(right, item.x + item.width);
      bottom = Math.max(bottom, item.y + item.height);
    }
    return { left, top, right, bottom };
  }

  // 仅排列尚未进入过自由视图的图片，已有坐标随图片保留。
  function placeNewImages() {
    const pending = state.images.filter(item => item.x === undefined);
    if (!pending.length) return;
    const columns = Math.ceil(Math.sqrt(pending.length));
    const { left, bottom } = pending.length === state.images.length ? { left: 0, bottom: 0 } : freeBounds();
    let x = left, y = bottom, rowHeight = 0;
    pending.forEach((item, i) => {
      if (i && i % columns === 0) {
        x = left;
        y += rowHeight;
        rowHeight = 0;
      }
      item.x = x;
      item.y = y;
      x += item.width;
      rowHeight = Math.max(rowHeight, item.height);
    });
  }

  // 合并相交的禁放区间。端点可以贴边，恰好容纳图片的空隙要保留。
  function nearestEdge(value, ranges) {
    ranges.sort((a, b) => a[0] - b[0]);
    let [start, end] = ranges[0];
    for (const [lo, hi] of ranges) {
      if (lo >= end) {
        if (end > value) break;
        start = lo;
      }
      end = Math.max(end, hi);
    }
    return value - start < end - value ? start : end;
  }

  function separateImage(item) {
    const horizontal = [], vertical = [];
    let overlaps = false;
    for (const other of state.images) {
      if (other === item) continue;
      const left = other.x - item.width, right = other.x + other.width;
      const top = other.y - item.height, bottom = other.y + other.height;
      const crossesX = item.x > left && item.x < right;
      const crossesY = item.y > top && item.y < bottom;
      if (crossesY) horizontal.push([left, right]);
      if (crossesX) vertical.push([top, bottom]);
      if (crossesX && crossesY) overlaps = true;
    }
    if (!overlaps) return false;

    // 只修正位移较小的方向，另一方向仍可沿边滑动。
    const x = nearestEdge(item.x, horizontal);
    const y = nearestEdge(item.y, vertical);
    if (Math.abs(x - item.x) <= Math.abs(y - item.y)) item.x = x;
    else item.y = y;
    return true;
  }

  function canvasBounds(width, height, left = 0, top = 0) {
    if (!lockRatio.checked) return { totalW: width, totalH: height, left, top };

    // 先约分，再取能容纳全部内容的最小整数倍，保证输出像素严格符合比例。
    let a = state.ratioWidth, b = state.ratioHeight;
    while (b) [a, b] = [b, a % b];
    const unitW = state.ratioWidth / a;
    const unitH = state.ratioHeight / a;
    const units = Math.ceil(Math.max(width / unitW, height / unitH));
    const totalW = units * unitW;
    const totalH = units * unitH;
    return {
      totalW, totalH,
      left: left - Math.floor((totalW - width) / 2),
      top: top - Math.floor((totalH - height) / 2),
    };
  }

  function computeLayout() {
    const totalImages = state.images.length;
    if (totalImages === 0) return null;

    if (modeInput.value === 'free') {
      const { left, top, right, bottom } = freeBounds();
      return {
        free: true,
        ...canvasBounds(right - left, bottom - top, left, top),
        activeImages: state.images, slots: totalImages, activeCount: totalImages,
      };
    }

    const rows = state.rows;
    const cols = state.cols;
    const slots = rows * cols;
    const activeImages = state.images.slice(0, slots);
    const activeCount = activeImages.length;

    let cellW = 0;
    let cellH = 0;
    for (const item of activeImages) {
      if (item.width > cellW) cellW = item.width;
      if (item.height > cellH) cellH = item.height;
    }

    const gap = state.gap;
    const outer = state.outerMargin;
    const totalW = cols * cellW + (outer ? (cols + 1) : (cols - 1)) * gap;
    const totalH = rows * cellH + (outer ? (rows + 1) : (rows - 1)) * gap;

    return {
      rows,
      cols,
      slots,
      totalImages,
      activeCount,
      excludedCount: Math.max(0, totalImages - slots),
      emptySlots: Math.max(0, slots - totalImages),
      activeImages,
      cellW,
      cellH,
      gap,
      outer,
      ...canvasBounds(totalW, totalH),
    };
  }

  function hexToRgb(hex) {
    const clean = hex.replace('#', '');
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16),
    ];
  }

  function smoothFalloff(t) {
    return 0.5 - 0.5 * Math.cos(Math.PI * t);
  }

  function buildStrokePath(points, layoutLeft, layoutTop, scaleX, scaleY) {
    const path = new Path2D();
    const n = points.length;
    const x0 = (points[0].x - layoutLeft) * scaleX;
    const y0 = (points[0].y - layoutTop) * scaleY;
    path.moveTo(x0, y0);
    if (n === 1) {
      path.lineTo(x0 + 0.01, y0);
      return path;
    }
    if (n === 2) {
      path.lineTo((points[1].x - layoutLeft) * scaleX, (points[1].y - layoutTop) * scaleY);
      return path;
    }
    for (let i = 1; i < n - 1; i++) {
      const cx = (points[i].x - layoutLeft) * scaleX;
      const cy = (points[i].y - layoutTop) * scaleY;
      const nx = (points[i + 1].x - layoutLeft) * scaleX;
      const ny = (points[i + 1].y - layoutTop) * scaleY;
      path.quadraticCurveTo(cx, cy, (cx + nx) / 2, (cy + ny) / 2);
    }
    const last = points[n - 1];
    path.lineTo((last.x - layoutLeft) * scaleX, (last.y - layoutTop) * scaleY);
    return path;
  }

  function buildLassoPath(points, layoutLeft, layoutTop, scaleX, scaleY) {
    const path = new Path2D();
    if (!points.length) return path;
    path.moveTo((points[0].x - layoutLeft) * scaleX, (points[0].y - layoutTop) * scaleY);
    for (let i = 1; i < points.length; i++) {
      path.lineTo((points[i].x - layoutLeft) * scaleX, (points[i].y - layoutTop) * scaleY);
    }
    if (points.length >= 3) path.closePath();
    return path;
  }

  function getLassoBlurPx(stroke, scaleAvg) {
    const feather = Math.min(1, Math.max(0, stroke.feather));
    if (feather <= 0) return 0;
    return Math.min(120 * scaleAvg, (stroke.size / 2) * feather * 0.6 * scaleAvg);
  }

  function computeStrokeRect(stroke, layout, scaleX, scaleY, clipX0, clipY0, clipX1, clipY1) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of stroke.points) {
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
    }
    let padPxX, padPxY;
    if (stroke.tool === 'lasso') {
      const blurPx = getLassoBlurPx(stroke, (scaleX + scaleY) / 2);
      const pad = blurPx >= 0.5 ? Math.ceil(blurPx * 3 + 4) : 2;
      padPxX = pad;
      padPxY = pad;
    } else {
      const padWorld = stroke.size / 2 + 2;
      padPxX = padWorld * scaleX;
      padPxY = padWorld * scaleY;
    }
    const x0 = Math.max(clipX0, Math.floor((minX - layout.left) * scaleX - padPxX));
    const y0 = Math.max(clipY0, Math.floor((minY - layout.top) * scaleY - padPxY));
    const x1 = Math.min(clipX1, Math.ceil((maxX - layout.left) * scaleX + padPxX));
    const y1 = Math.min(clipY1, Math.ceil((maxY - layout.top) * scaleY + padPxY));
    if (x1 <= x0 || y1 <= y0) return null;
    return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 };
  }

  // 在局部离屏画布生成单笔/选区完整不透明的羽化形状，再合成到独立涂抹层：
  // 涂抹使用 destination-out + lighter，使任意多次重叠涂抹保持 A_out = (1 - m)*A_dst + m*opacity，
  // 保证同不透明度下多次涂抹只显示一次效果、不叠色发实，同时边缘羽化自然无色偏。
  function drawSingleStroke(targetCtx, stroke, layout, scaleX, scaleY, originX, originY, clipW, clipH, isExport) {
    if (!stroke.points.length) return;
    if (stroke.tool === 'lasso' && stroke.points.length < 3) return;

    const scaleAvg = (scaleX + scaleY) / 2;
    const isErase = stroke.tool === 'erase';
    const isLasso = stroke.tool === 'lasso';
    const lassoBlurPx = isLasso ? getLassoBlurPx(stroke, scaleAvg) : 0;
    const edgeMargin = isLasso && lassoBlurPx >= 0.5 ? Math.ceil(lassoBlurPx * 3 + 4) : 0;

    // 先判断与目标绘制区域是否有交集，无交集则直接跳过
    const visibleRect = computeStrokeRect(
      stroke, layout, scaleX, scaleY,
      originX, originY, originX + clipW, originY + clipH
    );
    if (!visibleRect) return;

    // 选区带羽化时允许离屏缓冲超出画布边缘，避免高斯模糊把画布边缘向内淡化
    const rect = edgeMargin > 0
      ? computeStrokeRect(
        stroke, layout, scaleX, scaleY,
        originX - edgeMargin, originY - edgeMargin,
        originX + clipW + edgeMargin, originY + clipH + edgeMargin
      )
      : visibleRect;
    if (!rect) return;

    const { x0, y0, w: bw, h: bh } = rect;
    if (strokeScratchCanvas.width !== bw || strokeScratchCanvas.height !== bh) {
      strokeScratchCanvas.width = bw;
      strokeScratchCanvas.height = bh;
    } else {
      strokeScratchCtx.setTransform(1, 0, 0, 1, 0, 0);
      strokeScratchCtx.clearRect(0, 0, bw, bh);
    }

    const sctx = strokeScratchCtx;
    const r = Math.max(0.5, (stroke.size / 2) * scaleAvg);
    const feather = Math.min(1, Math.max(0, stroke.feather));
    const rInner = r * (1 - feather);
    const featherPx = r - rInner;

    sctx.save();
    sctx.globalCompositeOperation = 'source-over';
    sctx.globalAlpha = 1;

    if (isLasso) {
      const path = buildLassoPath(stroke.points, layout.left, layout.top, scaleX, scaleY);
      sctx.setTransform(1, 0, 0, 1, -x0, -y0);
      if (lassoBlurPx >= 0.5 && typeof sctx.filter === 'string') {
        sctx.filter = `blur(${lassoBlurPx.toFixed(2)}px)`;
        sctx.fillStyle = '#ffffff';
        sctx.fill(path, 'nonzero');
        sctx.filter = 'none';
        sctx.setTransform(1, 0, 0, 1, 0, 0);
        sctx.globalCompositeOperation = 'source-in';
        sctx.globalAlpha = 1;
        sctx.fillStyle = stroke.color;
        sctx.fillRect(0, 0, bw, bh);
      } else if (featherPx >= 0.75) {
        // 不支持 ctx.filter 的环境回退到外扩同心羽化
        const maxSteps = isExport ? 48 : 32;
        const K = Math.min(maxSteps, Math.max(6, Math.ceil(featherPx / 1.5)));
        sctx.strokeStyle = '#ffffff';
        sctx.lineCap = 'round';
        sctx.lineJoin = 'round';
        let prevTarget = 0;
        for (let i = 0; i < K; i++) {
          const frac = K === 1 ? 1 : i / (K - 1);
          const strokeW = Math.max(0.5, 2 * featherPx * (1 - frac));
          const targetA = smoothFalloff((i + 1) / K);
          const stepA = i === K - 1 ? 1 : (targetA - prevTarget) / Math.max(1e-6, 1 - prevTarget);
          prevTarget = targetA;
          if (stepA <= 0) continue;
          sctx.lineWidth = strokeW;
          sctx.globalAlpha = Math.min(1, stepA);
          sctx.stroke(path);
        }
        sctx.globalAlpha = 1;
        sctx.fillStyle = '#ffffff';
        sctx.fill(path, 'nonzero');
        sctx.setTransform(1, 0, 0, 1, 0, 0);
        sctx.globalCompositeOperation = 'source-in';
        sctx.fillStyle = stroke.color;
        sctx.fillRect(0, 0, bw, bh);
      } else {
        sctx.fillStyle = stroke.color;
        sctx.fill(path, 'nonzero');
      }
    } else if (stroke.points.length === 1) {
      const cx = (stroke.points[0].x - layout.left) * scaleX - x0;
      const cy = (stroke.points[0].y - layout.top) * scaleY - y0;
      if (featherPx < 0.75) {
        sctx.fillStyle = isErase ? '#000000' : stroke.color;
        sctx.beginPath();
        sctx.arc(cx, cy, r, 0, Math.PI * 2);
        sctx.fill();
      } else {
        const [cr, cg, cb] = isErase ? [0, 0, 0] : hexToRgb(stroke.color);
        const grad = sctx.createRadialGradient(cx, cy, rInner, cx, cy, r);
        const stops = 16;
        for (let i = 0; i <= stops; i++) {
          const pos = i / stops;
          const alpha = smoothFalloff(1 - pos);
          grad.addColorStop(pos, `rgba(${cr},${cg},${cb},${alpha.toFixed(4)})`);
        }
        sctx.fillStyle = grad;
        sctx.beginPath();
        sctx.arc(cx, cy, r, 0, Math.PI * 2);
        sctx.fill();
      }
    } else {
      const path = buildStrokePath(stroke.points, layout.left, layout.top, scaleX, scaleY);
      sctx.setTransform(1, 0, 0, 1, -x0, -y0);
      sctx.lineCap = 'round';
      sctx.lineJoin = 'round';

      if (featherPx < 0.75) {
        sctx.strokeStyle = isErase ? '#000000' : stroke.color;
        sctx.lineWidth = Math.max(0.5, r * 2);
        sctx.stroke(path);
      } else {
        const maxSteps = isExport ? 80 : 48;
        const stepPx = isExport ? 1.25 : 1.5;
        const K = Math.min(maxSteps, Math.max(6, Math.ceil(featherPx / stepPx)));
        const rEnd = Math.max(r / K, rInner);
        // 先用纯白绘制纯 Alpha 羽化遮罩，最后 source-in 一次性着色以消除预乘色偏
        sctx.strokeStyle = '#ffffff';
        let prevTarget = 0;
        for (let i = 0; i < K; i++) {
          const frac = K === 1 ? 1 : i / (K - 1);
          const ri = r - frac * (r - rEnd);
          const targetA = smoothFalloff((i + 1) / K);
          const stepA = i === K - 1 ? 1 : (targetA - prevTarget) / Math.max(1e-6, 1 - prevTarget);
          prevTarget = targetA;
          if (stepA <= 0) continue;
          sctx.lineWidth = Math.max(0.5, ri * 2);
          sctx.globalAlpha = Math.min(1, stepA);
          sctx.stroke(path);
        }
        if (!isErase) {
          sctx.setTransform(1, 0, 0, 1, 0, 0);
          sctx.globalCompositeOperation = 'source-in';
          sctx.globalAlpha = 1;
          sctx.fillStyle = stroke.color;
          sctx.fillRect(0, 0, bw, bh);
        }
      }
    }
    sctx.restore();

    targetCtx.save();
    if (isErase) {
      targetCtx.globalCompositeOperation = 'destination-out';
      targetCtx.globalAlpha = stroke.opacity;
      targetCtx.drawImage(strokeScratchCanvas, x0 - originX, y0 - originY);
    } else {
      // 两步不叠加合成：先按羽化遮罩清除旧图层比例 m，再以目标不透明度写入新色
      targetCtx.globalCompositeOperation = 'destination-out';
      targetCtx.globalAlpha = 1;
      targetCtx.drawImage(strokeScratchCanvas, x0 - originX, y0 - originY);
      targetCtx.globalCompositeOperation = 'lighter';
      targetCtx.globalAlpha = stroke.opacity;
      targetCtx.drawImage(strokeScratchCanvas, x0 - originX, y0 - originY);
    }
    targetCtx.restore();
  }

  function drawBrushStrokes(targetCtx, strokes, layout, w, h, isExport) {
    if (!strokes || strokes.length === 0) return;
    const scaleX = w / layout.totalW;
    const scaleY = h / layout.totalH;

    // 统一在独立透明涂抹层合成（按所有绘制/选区的联合包围盒裁切），
    // 确保多次涂抹不叠加、橡皮仅擦除涂抹层且不损伤底图。
    let ux0 = w, uy0 = h, ux1 = 0, uy1 = 0;
    for (const stroke of strokes) {
      if (stroke.tool === 'erase') continue;
      const r = computeStrokeRect(stroke, layout, scaleX, scaleY, 0, 0, w, h);
      if (!r) continue;
      if (r.x0 < ux0) ux0 = r.x0;
      if (r.y0 < uy0) uy0 = r.y0;
      if (r.x1 > ux1) ux1 = r.x1;
      if (r.y1 > uy1) uy1 = r.y1;
    }
    if (ux1 <= ux0 || uy1 <= uy0) return;

    const lw = ux1 - ux0;
    const lh = uy1 - uy0;
    if (brushLayerCanvas.width !== lw || brushLayerCanvas.height !== lh) {
      brushLayerCanvas.width = lw;
      brushLayerCanvas.height = lh;
    } else {
      brushLayerCtx.clearRect(0, 0, lw, lh);
    }

    for (const stroke of strokes) {
      drawSingleStroke(brushLayerCtx, stroke, layout, scaleX, scaleY, ux0, uy0, lw, lh, isExport);
    }

    targetCtx.save();
    targetCtx.globalCompositeOperation = 'source-over';
    targetCtx.globalAlpha = 1;
    targetCtx.drawImage(brushLayerCanvas, ux0, uy0);
    targetCtx.restore();
  }

  function releaseLargeScratchBuffers() {
    if (strokeScratchCanvas.width > MAX_PREVIEW_DIM || strokeScratchCanvas.height > MAX_PREVIEW_DIM) {
      strokeScratchCanvas.width = 0;
      strokeScratchCanvas.height = 0;
    }
    if (brushLayerCanvas.width > MAX_PREVIEW_DIM || brushLayerCanvas.height > MAX_PREVIEW_DIM) {
      brushLayerCanvas.width = 0;
      brushLayerCanvas.height = 0;
    }
  }

  function drawStitchedBase(ctx, layout, w, h, scale, fastQuality) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = fastQuality ? 'low' : 'high';

    if (layout.free) {
      ctx.fillStyle = state.padColor;
      ctx.fillRect(0, 0, w, h);
      for (const item of layout.activeImages) {
        const x = item.x - layout.left;
        const y = item.y - layout.top;
        // 相邻图片的公共边只舍入到同一像素，避免缩略预览出现缝隙。
        const sx = Math.round(x * w / layout.totalW);
        const sy = Math.round(y * h / layout.totalH);
        const ex = Math.round((x + item.width) * w / layout.totalW);
        const ey = Math.round((y + item.height) * h / layout.totalH);
        ctx.drawImage(item.img, sx, sy, ex - sx, ey - sy);
      }
      return;
    }

    // 1. 整体填充间距颜色（同时作为外边缘色）
    ctx.fillStyle = state.gapColor;
    ctx.fillRect(0, 0, w, h);

    const startOffset = layout.outer ? layout.gap : 0;
    const stepX = layout.cellW + layout.gap;
    const stepY = layout.cellH + layout.gap;

    // 2. 逐格绘制：先填补充像素颜色（空格子等价于 0x0 图，也填充该色），再居中绘制原图
    for (let r = 0; r < layout.rows; r++) {
      for (let c = 0; c < layout.cols; c++) {
        const cellX = startOffset + c * stepX - layout.left;
        const cellY = startOffset + r * stepY - layout.top;

        const sx = Math.round(cellX * scale);
        const sy = Math.round(cellY * scale);
        const sw = Math.round((cellX + layout.cellW) * scale) - sx;
        const sh = Math.round((cellY + layout.cellH) * scale) - sy;

        ctx.fillStyle = state.padColor;
        ctx.fillRect(sx, sy, sw, sh);

        const idx = r * layout.cols + c;
        if (idx < layout.activeCount) {
          const item = layout.activeImages[idx];
          const offsetX = Math.floor((layout.cellW - item.width) / 2);
          const offsetY = Math.floor((layout.cellH - item.height) / 2);

          if (scale === 1) {
            ctx.drawImage(item.img, cellX + offsetX, cellY + offsetY, item.width, item.height);
          } else {
            const dx = (cellX + offsetX) * scale;
            const dy = (cellY + offsetY) * scale;
            const dw = item.width * scale;
            const dh = item.height * scale;
            ctx.drawImage(item.img, dx, dy, dw, dh);
          }
        }
      }
    }
  }

  function drawStitchedCanvas(canvas, layout, scale = 1, isExport = false) {
    const w = Math.max(1, Math.round(layout.totalW * scale));
    const h = Math.max(1, Math.round(layout.totalH * scale));
    canvas.width = w;
    canvas.height = h;

    const ctx = canvas.getContext('2d', { alpha: false });
    const fastQuality = !!(drag?.item && canvas === previewCanvas);
    drawStitchedBase(ctx, layout, w, h, scale, fastQuality);
    if (state.strokes.length > 0) {
      drawBrushStrokes(ctx, state.strokes, layout, w, h, isExport);
    }
    if (isExport) {
      releaseLargeScratchBuffers();
    }
  }

  function renderImageList(layout) {
    const slots = layout ? layout.slots : state.rows * state.cols;
    imageCountBadge.textContent = `${state.images.length} 张`;
    listToolbar.hidden = state.images.length === 0;

    imageList.innerHTML = '';
    const frag = document.createDocumentFragment();

    state.images.forEach((item, index) => {
      const li = document.createElement('li');
      li.className = 'image-item' + (index >= slots ? ' excluded' : '');
      li.draggable = true;
      li.dataset.index = String(index);

      const idxSpan = document.createElement('span');
      idxSpan.className = 'item-index';
      idxSpan.textContent = String(index + 1);

      const thumb = document.createElement('img');
      thumb.className = 'item-thumb';
      thumb.src = item.url;
      thumb.alt = item.name;
      thumb.draggable = false;

      const meta = document.createElement('div');
      meta.className = 'item-meta';

      const nameEl = document.createElement('div');
      nameEl.className = 'item-name';
      nameEl.textContent = item.name;
      nameEl.title = item.name;

      const sizeEl = document.createElement('div');
      sizeEl.className = 'item-size';
      sizeEl.textContent = `${item.width} × ${item.height} px` + (index >= slots ? ' · 超出网格' : '');

      meta.appendChild(nameEl);
      meta.appendChild(sizeEl);

      const removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'item-remove';
      removeBtn.title = '删除此图';
      removeBtn.textContent = '×';
      removeBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        removeImage(index);
      });

      // 拖拽排序事件
      li.addEventListener('dragstart', (e) => {
        dragSrcIndex = index;
        li.classList.add('dragging');
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', String(index));
      });

      li.addEventListener('dragend', () => {
        dragSrcIndex = null;
        li.classList.remove('dragging');
        imageList.querySelectorAll('.drag-target').forEach((el) => el.classList.remove('drag-target'));
      });

      li.addEventListener('dragover', (e) => {
        if (dragSrcIndex === null || dragSrcIndex === index) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        li.classList.add('drag-target');
      });

      li.addEventListener('dragleave', () => {
        li.classList.remove('drag-target');
      });

      li.addEventListener('drop', (e) => {
        e.preventDefault();
        li.classList.remove('drag-target');
        if (dragSrcIndex === null || dragSrcIndex === index) return;
        const [moved] = state.images.splice(dragSrcIndex, 1);
        state.images.splice(index, 0, moved);
        dragSrcIndex = null;
        renderAll();
      });

      li.appendChild(idxSpan);
      li.appendChild(thumb);
      li.appendChild(meta);
      li.appendChild(removeBtn);
      frag.appendChild(li);
    });

    imageList.appendChild(frag);
  }

  function updateZoomTransform() {
    const layout = state.lastLayout;
    zoomFitBtn.classList.toggle('active', !!layout && state.zoomMode === 'fit');
    if (!layout) {
      zoomLabel.textContent = '—';
      viewport.classList.remove('pannable');
      return;
    }

    if (state.zoomMode === 'fit') {
      const vw = Math.max(100, viewport.clientWidth - 40);
      const vh = Math.max(100, viewport.clientHeight - 40);
      state.zoom = Math.min(vw / layout.totalW, vh / layout.totalH, 1);
      state.panX = 0;
      state.panY = 0;
    }

    zoomLabel.textContent = `${Math.round(state.zoom * 100)}%`;
    previewCanvas.style.width = `${layout.totalW * state.zoom}px`;
    previewCanvas.style.height = `${layout.totalH * state.zoom}px`;
    canvasStage.style.transform = `translate(${state.panX}px, ${state.panY}px)`;
    cachedCanvasRect = null;
    updateViewportCursorState();
    updateBrushCursorOverlay(true);
  }

  function renderPreview(layout) {
    state.lastLayout = layout;

    if (!layout) {
      emptyState.hidden = false;
      canvasStage.hidden = true;
      metricOutput.textContent = '—';
      metricCell.textContent = '—';
      metricSlots.textContent = '—';
      warningBar.hidden = true;
      downloadBtn.disabled = true;
      copyBtn.disabled = true;
      if (state.brush.tool === 'eyedropper') {
        state.brush.tool = 'brush';
      }
      updateBrushUI();
      updateZoomTransform();
      return;
    }

    emptyState.hidden = true;
    canvasStage.hidden = false;
    downloadBtn.disabled = false;
    copyBtn.disabled = false;

    metricOutput.textContent = `${layout.totalW} × ${layout.totalH} px`;
    metricCell.textContent = layout.free ? '—' : `${layout.cellW} × ${layout.cellH} px`;
    metricSlots.textContent = layout.free ? `${layout.activeCount} 张` : `${layout.activeCount} / ${layout.slots} 格`;

    const warnings = [];
    if (layout.excludedCount > 0) {
      warnings.push(`当前网格为 ${layout.rows}×${layout.cols}（共 ${layout.slots} 格），已上传 ${layout.totalImages} 张图片，末尾 ${layout.excludedCount} 张未包含在内。`);
    }
    if (Math.max(layout.totalW, layout.totalH) > MAX_CANVAS_DIM || layout.totalW * layout.totalH > MAX_CANVAS_PIXELS) {
      warnings.push('输出尺寸可能超出浏览器画布上限，请缩小拼接范围或图片尺寸。');
    }
    if (warnings.length > 0) {
      warningBar.textContent = '⚠ ' + warnings.join(' ');
      warningBar.hidden = false;
    } else {
      warningBar.hidden = true;
    }

    // 预览画布限制最大边长，确保实时交互流畅；导出时仍使用 1:1 原始像素
    const maxDim = Math.max(layout.totalW, layout.totalH);
    const previewScale = Math.min(1, MAX_PREVIEW_DIM / maxDim, drag?.item ? state.zoom : 1);

    drawStitchedCanvas(previewCanvas, layout, previewScale, false);
    eyedropperSnapshot = null;
    cachedViewportRect = null;
    cachedCanvasRect = null;
    updateBrushUI();
    updateZoomTransform();
  }

  function renderAll() {
    const layout = computeLayout();
    renderImageList(layout);
    renderPreview(layout);
  }

  function exportToBlob() {
    return new Promise((resolve, reject) => {
      const layout = computeLayout();
      if (!layout) {
        reject(new Error('请先上传图片'));
        return;
      }
      const outCanvas = document.createElement('canvas');
      try {
        drawStitchedCanvas(outCanvas, layout, 1, true);
      } catch (err) {
        reject(new Error('生成大图失败，可能超出浏览器画布内存限制'));
        return;
      }
      outCanvas.toBlob((blob) => {
        if (!blob) {
          reject(new Error('导出 PNG 失败，请检查画布尺寸是否过大'));
          return;
        }
        resolve({ blob, layout });
      }, 'image/png');
    });
  }

  async function handleDownload() {
    downloadBtn.disabled = true;
    try {
      const { blob, layout } = await exportToBlob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const now = new Date();
      const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}_${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}${String(now.getSeconds()).padStart(2, '0')}`;
      a.href = url;
      const mode = layout.free ? 'free' : `${layout.rows}x${layout.cols}`;
      a.download = `stitch_${mode}_${layout.totalW}x${layout.totalH}_${stamp}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      showToast(`已开始下载 PNG（${layout.totalW} × ${layout.totalH} px）`);
    } catch (err) {
      showToast(err.message || '下载失败');
    } finally {
      downloadBtn.disabled = state.images.length === 0;
    }
  }

  async function handleCopy() {
    if (!navigator.clipboard || typeof ClipboardItem === 'undefined') {
      showToast('当前浏览器环境不支持复制图片到剪贴板');
      return;
    }
    copyBtn.disabled = true;
    try {
      const { blob } = await exportToBlob();
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      showToast('已复制 PNG 到剪贴板');
    } catch (err) {
      showToast('复制失败：' + (err.message || '浏览器拒绝访问剪贴板'));
    } finally {
      copyBtn.disabled = state.images.length === 0;
    }
  }

  // ── 上传交互 ──
  document.getElementById('chooseBtn').addEventListener('click', () => fileInput.click());
  dropzone.addEventListener('click', () => fileInput.click());
  dropzone.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      fileInput.click();
    }
  });

  fileInput.addEventListener('change', () => {
    if (fileInput.files && fileInput.files.length > 0) {
      addFiles(fileInput.files);
      fileInput.value = '';
    }
  });

  ['dragenter', 'dragover'].forEach((evt) => {
    dropzone.addEventListener(evt, (e) => {
      if (dragSrcIndex !== null) return;
      e.preventDefault();
      dropzone.classList.add('drag-over');
    });
  });

  ['dragleave', 'drop'].forEach((evt) => {
    dropzone.addEventListener(evt, (e) => {
      if (dragSrcIndex !== null) return;
      e.preventDefault();
      dropzone.classList.remove('drag-over');
    });
  });

  dropzone.addEventListener('drop', (e) => {
    if (dragSrcIndex !== null) return;
    if (e.dataTransfer && e.dataTransfer.files) {
      addFiles(e.dataTransfer.files);
    }
  });

  // 支持直接拖拽到整个预览区上传
  viewport.addEventListener('dragover', (e) => {
    if (dragSrcIndex !== null) return;
    e.preventDefault();
  });
  viewport.addEventListener('drop', (e) => {
    if (dragSrcIndex !== null) return;
    e.preventDefault();
    if (e.dataTransfer && e.dataTransfer.files) {
      addFiles(e.dataTransfer.files);
    }
  });

  // 支持 Ctrl+V 粘贴图片
  window.addEventListener('paste', (e) => {
    const items = e.clipboardData && e.clipboardData.items;
    if (!items) return;
    const files = [];
    for (const item of items) {
      if (item.kind === 'file' && item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) files.push(file);
      }
    }
    if (files.length > 0) {
      e.preventDefault();
      addFiles(files);
    }
  });

  // ── 列表工具按钮 ──
  sortNameBtn.addEventListener('click', () => {
    state.images.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN', { numeric: true }));
    renderAll();
    showToast('已按文件名排序');
  });

  reverseOrderBtn.addEventListener('click', () => {
    state.images.reverse();
    renderAll();
    showToast('已倒序排列');
  });

  clearAllBtn.addEventListener('click', () => {
    clearAllImages();
    showToast('已清空图片列表');
  });

  // ── 参数输入事件 ──
  modeInput.addEventListener('change', () => {
    const free = modeInput.value === 'free';
    document.body.classList.toggle('free', free);
    state.zoomMode = 'fit';
    if (free) placeNewImages();
    renderAll();
  });

  rowsInput.addEventListener('input', () => {
    state.userEditedGrid = true;
    state.rows = clampInt(rowsInput.value, 1, 100, 1);
    renderAll();
  });
  rowsInput.addEventListener('blur', () => {
    rowsInput.value = String(state.rows);
  });

  colsInput.addEventListener('input', () => {
    state.userEditedGrid = true;
    state.cols = clampInt(colsInput.value, 1, 100, 1);
    renderAll();
  });
  colsInput.addEventListener('blur', () => {
    colsInput.value = String(state.cols);
  });

  gapInput.addEventListener('input', () => {
    state.gap = clampInt(gapInput.value, 0, 2000, 0);
    renderPreview(computeLayout());
  });
  gapInput.addEventListener('blur', () => {
    gapInput.value = String(state.gap);
  });

  outerMarginInput.addEventListener('change', () => {
    state.outerMargin = outerMarginInput.checked;
    renderPreview(computeLayout());
  });

  preventOverlap.addEventListener('change', () => {
    if (!preventOverlap.checked) return;
    let moved = false;
    for (let i = state.images.length - 1; i >= 0; i--) {
      if (separateImage(state.images[i])) moved = true;
    }
    if (moved) {
      state.zoomMode = 'fit';
      renderPreview(computeLayout());
      showToast('已自动分开重叠的图片');
    }
  });

  lockRatio.addEventListener('change', () => {
    ratioWidth.disabled = !lockRatio.checked;
    ratioHeight.disabled = !lockRatio.checked;
    ratioNote.hidden = !lockRatio.checked;
    state.zoomMode = 'fit';
    renderPreview(computeLayout());
  });

  for (const input of [ratioWidth, ratioHeight]) {
    input.addEventListener('input', () => {
      if (!input.validity.valid) return;
      state[input.id] = input.valueAsNumber;
      state.zoomMode = 'fit';
      renderPreview(computeLayout());
    });
    input.addEventListener('blur', () => {
      input.value = String(state[input.id]);
    });
  }

  function bindColorPair(picker, hexInput, key) {
    picker.addEventListener('input', () => {
      state[key] = picker.value.toLowerCase();
      hexInput.value = state[key];
      renderPreview(computeLayout());
    });

    hexInput.addEventListener('input', () => {
      const normalized = normalizeHex(hexInput.value);
      if (normalized) {
        state[key] = normalized;
        picker.value = normalized;
        renderPreview(computeLayout());
      }
    });

    hexInput.addEventListener('blur', () => {
      hexInput.value = state[key];
    });
  }

  bindColorPair(gapColorPicker, gapColorHex, 'gapColor');
  bindColorPair(padColorPicker, padColorHex, 'padColor');

  // ── 涂抹画笔控制与预览 ──
  let lastPaintTool = 'brush';

  function isEyedropperActive() {
    if (!state.lastLayout || isSpaceDown) return false;
    if (state.brush.tool === 'eyedropper') return true;
    return (state.brush.tool === 'brush' || state.brush.tool === 'lasso' || state.brush.tool === 'erase') && isAltDown;
  }

  function updateViewportCursorState() {
    const layout = state.lastLayout;
    const tool = state.brush.tool;
    const hasLayout = !!layout;
    const brushMode = hasLayout && (tool === 'brush' || tool === 'erase');
    const lassoMode = hasLayout && tool === 'lasso';
    const eyedropMode = hasLayout && isEyedropperActive();
    viewport.classList.toggle('pannable', hasLayout && tool === 'none' && (layout.free || state.zoomMode === 'manual'));
    viewport.classList.toggle('brush-active', brushMode && !eyedropMode);
    viewport.classList.toggle('lasso-active', lassoMode && !eyedropMode);
    viewport.classList.toggle('eyedropper-active', eyedropMode);
    viewport.classList.toggle('space-panning', hasLayout && tool !== 'none' && isSpaceDown);
  }

  function renderBrushPreviewStrip() {
    const cssW = brushPreviewCanvas.clientWidth || 280;
    const cssH = brushPreviewCanvas.clientHeight || 44;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(1, Math.round(cssW * dpr));
    const h = Math.max(1, Math.round(cssH * dpr));
    if (brushPreviewCanvas.width !== w || brushPreviewCanvas.height !== h) {
      brushPreviewCanvas.width = w;
      brushPreviewCanvas.height = h;
    }
    const ctx = brushPreviewCanvas.getContext('2d');
    ctx.clearRect(0, 0, w, h);

    const previewDiam = Math.max(4, Math.min(30, 4 + Math.sqrt(state.brush.size) * 1.15));
    const miniLayout = { left: 0, top: 0, totalW: cssW, totalH: cssH };

    if (state.brush.tool === 'lasso') {
      // 选区填充预览：展示闭合选区轮廓及当前颜色/不透明度/羽化填充效果
      const cx = cssW / 2;
      const cy = cssH / 2;
      const rx = Math.min(cssW * 0.34, 88);
      const ry = Math.min(cssH * 0.32, 13);
      const lassoPts = [];
      const segs = 28;
      for (let i = 0; i < segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        const wobble = 1 + 0.08 * Math.sin(a * 3);
        lassoPts.push({ x: cx + Math.cos(a) * rx * wobble, y: cy + Math.sin(a) * ry * wobble });
      }
      drawSingleStroke(ctx, {
        tool: 'lasso',
        color: state.brush.color,
        size: Math.min(26, previewDiam),
        opacity: state.brush.opacity,
        feather: state.brush.feather,
        points: lassoPts,
      }, miniLayout, dpr, dpr, 0, 0, w, h, false);

      const outline = buildLassoPath(lassoPts, 0, 0, dpr, dpr);
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = Math.max(1, dpr);
      ctx.setLineDash([4 * dpr, 3 * dpr]);
      ctx.stroke(outline);
      ctx.restore();
      return;
    }

    const pts = [];
    const startX = Math.max(24, previewDiam * 0.75 + 14);
    const endX = cssW - startX;
    const steps = 18;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = startX + (endX - startX) * t;
      const y = cssH / 2 + Math.sin(t * Math.PI * 2) * Math.min(6, (cssH - previewDiam) * 0.35);
      pts.push({ x, y });
    }

    if (state.brush.tool === 'erase') {
      // 先画一条半透明色带，再展示橡皮羽化擦除效果
      ctx.fillStyle = 'rgba(91, 141, 239, 0.55)';
      ctx.fillRect(0, Math.round(h * 0.2), w, Math.round(h * 0.6));
      drawSingleStroke(ctx, {
        tool: 'erase',
        color: '#000000',
        size: previewDiam,
        opacity: state.brush.opacity,
        feather: state.brush.feather,
        points: pts,
      }, miniLayout, dpr, dpr, 0, 0, w, h, false);
    } else {
      drawSingleStroke(ctx, {
        tool: 'brush',
        color: state.brush.color,
        size: previewDiam,
        opacity: state.brush.opacity,
        feather: state.brush.feather,
        points: pts,
      }, miniLayout, dpr, dpr, 0, 0, w, h, false);
    }
  }

  function updateBrushUI() {
    const tool = state.brush.tool;
    const count = state.strokes.length;
    const hasLayout = !!state.lastLayout;

    strokeCountBadge.hidden = count === 0;
    strokeCountBadge.textContent = `${count} 笔`;

    const toolButtons = [
      [toolNoneBtn, 'none'],
      [toolBrushBtn, 'brush'],
      [toolLassoBtn, 'lasso'],
      [toolEraseBtn, 'erase'],
    ];
    for (const [btn, key] of toolButtons) {
      const active = tool === key;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    }

    brushSizeLabel.textContent = tool === 'lasso' ? '羽化范围' : '画笔大小';
    eyedropperBtn.disabled = !hasLayout;
    eyedropperBtn.classList.toggle('active', tool === 'eyedropper');
    eyedropperBtn.setAttribute('aria-pressed', String(tool === 'eyedropper'));
    brushColorRow.classList.toggle('muted', tool === 'erase');

    brushUndoBtn.disabled = count === 0;
    brushRedoBtn.disabled = state.redoStack.length === 0;
    brushClearBtn.disabled = count === 0;

    updateViewportCursorState();
    updateBrushCursorOverlay();
    renderBrushPreviewStrip();
  }

  function setBrushTool(nextTool) {
    if (nextTool === 'eyedropper' && !state.lastLayout) {
      showToast('请先上传图片再吸取颜色');
      return;
    }
    if (nextTool === 'brush' || nextTool === 'lasso') {
      lastPaintTool = nextTool;
    }
    state.brush.tool = nextTool;
    updateBrushUI();
  }

  function setBrushColor(hex) {
    state.brush.color = hex;
    brushColorPicker.value = hex;
    brushColorHex.value = hex;
    renderBrushPreviewStrip();
  }

  function setBrushSize(nextSize) {
    const clamped = Math.min(2000, Math.max(1, Math.round(nextSize)));
    state.brush.size = clamped;
    brushSizeInput.value = String(clamped);
    brushSizeRange.value = String(Math.min(500, clamped));
    updateBrushCursorOverlay();
    renderBrushPreviewStrip();
  }

  function invalidateViewportRect() {
    cachedViewportRect = null;
    cachedCanvasRect = null;
  }

  function getViewportRect() {
    if (!cachedViewportRect) {
      cachedViewportRect = viewport.getBoundingClientRect();
    }
    return cachedViewportRect;
  }

  function getCanvasRect() {
    if (!cachedCanvasRect) {
      cachedCanvasRect = previewCanvas.getBoundingClientRect();
    }
    return cachedCanvasRect;
  }

  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(invalidateViewportRect).observe(viewport);
  }

  function sampleCanvasColor(clientX, clientY) {
    if (!state.lastLayout || previewCanvas.width === 0 || previewCanvas.height === 0) return null;
    const rect = getCanvasRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    if (clientX < rect.left || clientX >= rect.right || clientY < rect.top || clientY >= rect.bottom) {
      return null;
    }
    const w = previewCanvas.width;
    const h = previewCanvas.height;
    const px = Math.min(w - 1, Math.max(0, Math.floor(((clientX - rect.left) / rect.width) * w)));
    const py = Math.min(h - 1, Math.max(0, Math.floor(((clientY - rect.top) / rect.height) * h)));

    // 悬停吸色时缓存一次画布像素快照，避免每次 pointermove 触发 GPU->CPU 回读阻塞主线程
    if (!eyedropperSnapshot || eyedropperSnapshot.width !== w || eyedropperSnapshot.height !== h) {
      const ctx = previewCanvas.getContext('2d', { alpha: false });
      eyedropperSnapshot = {
        width: w,
        height: h,
        data: ctx.getImageData(0, 0, w, h).data,
      };
    }
    const offset = (py * w + px) * 4;
    const data = eyedropperSnapshot.data;
    return '#' + [data[offset], data[offset + 1], data[offset + 2]]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('');
  }

  function flushBrushCursorOverlay() {
    cursorRafId = 0;
    const layout = state.lastLayout;
    const eyedropActive = isEyedropperActive();
    if (!eyedropActive) {
      eyedropperSnapshot = null;
    }

    const canShow = !!(layout && lastPointer.inside && lastPointer.pointerType !== 'touch' && !isSpaceDown && !drag);
    if (!canShow) {
      brushCursor.hidden = true;
      eyedropperTip.hidden = true;
      return;
    }

    const vpRect = getViewportRect();
    const vx = lastPointer.clientX - vpRect.left;
    const vy = lastPointer.clientY - vpRect.top;
    if (vx < 0 || vy < 0 || vx > vpRect.width || vy > vpRect.height) {
      brushCursor.hidden = true;
      eyedropperTip.hidden = true;
      return;
    }

    if (eyedropActive) {
      brushCursor.hidden = true;
      const sampled = sampleCanvasColor(lastPointer.clientX, lastPointer.clientY);
      if (sampled) {
        eyedropperTip.hidden = false;
        const flipX = vx > vpRect.width - 120;
        const flipY = vy < 48;
        const tx = Math.round(flipX ? vx - 108 : vx + 14);
        const ty = Math.round(flipY ? vy + 16 : vy - 34);
        eyedropperTip.style.transform = `translate3d(${tx}px, ${ty}px, 0)`;
        eyedropperSwatch.style.background = sampled;
        eyedropperHex.textContent = sampled.toUpperCase();
      } else {
        eyedropperTip.hidden = true;
      }
      return;
    }

    eyedropperTip.hidden = true;
    const tool = state.brush.tool;
    if (tool !== 'brush' && tool !== 'erase') {
      brushCursor.hidden = true;
      return;
    }

    const outerDiam = Math.max(4, Math.round(state.brush.size * state.zoom * 10) / 10);
    const isErase = tool === 'erase';
    brushCursor.hidden = false;
    if (isErase !== lastCursorIsErase) {
      brushCursor.classList.toggle('eraser', isErase);
      lastCursorIsErase = isErase;
    }
    if (outerDiam !== lastCursorOuterDiam) {
      brushCursor.style.width = `${outerDiam}px`;
      brushCursor.style.height = `${outerDiam}px`;
      lastCursorOuterDiam = outerDiam;
    }
    const half = outerDiam / 2;
    brushCursor.style.transform = `translate3d(${(vx - half).toFixed(1)}px, ${(vy - half).toFixed(1)}px, 0)`;

    const feather = state.brush.feather;
    const innerDiam = Math.round(outerDiam * (1 - feather) * 10) / 10;
    const showInner = feather > 0 && feather < 1 && innerDiam >= 4 && (outerDiam - innerDiam) >= 4;
    if (showInner !== lastCursorShowInner) {
      brushCursorInner.hidden = !showInner;
      lastCursorShowInner = showInner;
    }
    if (showInner && innerDiam !== lastCursorInnerDiam) {
      brushCursorInner.style.width = `${innerDiam}px`;
      brushCursorInner.style.height = `${innerDiam}px`;
      lastCursorInnerDiam = innerDiam;
    }
  }

  function updateBrushCursorOverlay(immediate = false) {
    if (immediate) {
      if (cursorRafId) {
        cancelAnimationFrame(cursorRafId);
        cursorRafId = 0;
      }
      flushBrushCursorOverlay();
      return;
    }
    if (!cursorRafId) {
      cursorRafId = requestAnimationFrame(flushBrushCursorOverlay);
    }
  }

  function undoStroke() {
    if (state.strokes.length === 0) return;
    state.redoStack.push(state.strokes.pop());
    renderPreview(computeLayout());
  }

  function redoStroke() {
    if (state.redoStack.length === 0) return;
    state.strokes.push(state.redoStack.pop());
    renderPreview(computeLayout());
  }

  function clearAllStrokes() {
    if (state.strokes.length === 0) return;
    state.strokes = [];
    state.redoStack = [];
    renderPreview(computeLayout());
    showToast('已清空全部涂抹笔迹');
  }

  toolNoneBtn.addEventListener('click', () => setBrushTool('none'));
  toolBrushBtn.addEventListener('click', () => setBrushTool('brush'));
  toolLassoBtn.addEventListener('click', () => setBrushTool('lasso'));
  toolEraseBtn.addEventListener('click', () => setBrushTool('erase'));
  eyedropperBtn.addEventListener('click', () => {
    setBrushTool(state.brush.tool === 'eyedropper' ? lastPaintTool : 'eyedropper');
  });

  brushColorPicker.addEventListener('input', () => {
    setBrushColor(brushColorPicker.value.toLowerCase());
  });
  brushColorHex.addEventListener('input', () => {
    const normalized = normalizeHex(brushColorHex.value);
    if (normalized) {
      state.brush.color = normalized;
      brushColorPicker.value = normalized;
      renderBrushPreviewStrip();
    }
  });
  brushColorHex.addEventListener('blur', () => {
    brushColorHex.value = state.brush.color;
  });

  brushSizeRange.addEventListener('input', () => {
    setBrushSize(clampInt(brushSizeRange.value, 1, 500, 40));
  });
  brushSizeInput.addEventListener('input', () => {
    const n = parseInt(brushSizeInput.value, 10);
    if (Number.isFinite(n) && n >= 1) {
      state.brush.size = Math.min(2000, n);
      brushSizeRange.value = String(Math.min(500, state.brush.size));
      updateBrushCursorOverlay();
      renderBrushPreviewStrip();
    }
  });
  brushSizeInput.addEventListener('blur', () => {
    setBrushSize(clampInt(brushSizeInput.value, 1, 2000, state.brush.size));
  });

  brushOpacityRange.addEventListener('input', () => {
    const pct = clampInt(brushOpacityRange.value, 1, 100, 100);
    state.brush.opacity = pct / 100;
    brushOpacityValue.textContent = `${pct}%`;
    renderBrushPreviewStrip();
  });

  brushFeatherRange.addEventListener('input', () => {
    const pct = clampInt(brushFeatherRange.value, 0, 100, 50);
    state.brush.feather = pct / 100;
    brushFeatherValue.textContent = `${pct}%`;
    updateBrushCursorOverlay();
    renderBrushPreviewStrip();
  });

  brushUndoBtn.addEventListener('click', undoStroke);
  brushRedoBtn.addEventListener('click', redoStroke);
  brushClearBtn.addEventListener('click', clearAllStrokes);

  // ── 导出按钮 ──
  downloadBtn.addEventListener('click', handleDownload);
  copyBtn.addEventListener('click', handleCopy);

  // ── 缩放与拖拽平移 ──
  function setManualZoom(nextZoom) {
    if (!state.lastLayout) return;
    state.zoomMode = 'manual';
    state.zoom = Math.min(4, Math.max(0.05, nextZoom));
    updateZoomTransform();
  }

  zoomInBtn.addEventListener('click', () => setManualZoom(state.zoom * 1.25));
  zoomOutBtn.addEventListener('click', () => setManualZoom(state.zoom / 1.25));
  zoomFitBtn.addEventListener('click', () => {
    state.zoomMode = 'fit';
    updateZoomTransform();
  });
  zoom100Btn.addEventListener('click', () => {
    state.panX = 0;
    state.panY = 0;
    setManualZoom(1);
  });

  viewport.addEventListener('wheel', (e) => {
    if (!state.lastLayout) return;
    e.preventDefault();
    if (drag || activeStroke) return;
    const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
    setManualZoom(state.zoom * factor);
  }, { passive: false });

  // 阻止中键在浏览器触发默认自动滚动或辅助点击行为
  viewport.addEventListener('mousedown', (e) => {
    if (e.button === 1) {
      e.preventDefault();
    }
  });
  viewport.addEventListener('auxclick', (e) => {
    if (e.button === 1) {
      e.preventDefault();
    }
  });

  // ── 实时涂抹绘制管线 ──
  let suppressContextMenuOnce = false;

  function renderLiveLassoPreview(pctx, stroke, layout, scaleX, scaleY) {
    const pts = stroke.points;
    if (!pts.length) return;
    const path = buildLassoPath(pts, layout.left, layout.top, scaleX, scaleY);
    const pxScale = Math.max(1, ((scaleX + scaleY) / 2) / Math.max(0.05, state.zoom));

    pctx.save();
    if (pts.length >= 3) {
      pctx.fillStyle = stroke.color;
      pctx.globalAlpha = Math.min(0.28, stroke.opacity * 0.45);
      pctx.fill(path, 'nonzero');
    }
    pctx.globalAlpha = 0.85;
    pctx.strokeStyle = 'rgba(0, 0, 0, 0.78)';
    pctx.lineWidth = Math.max(2, 2.2 * pxScale);
    pctx.lineJoin = 'round';
    pctx.lineCap = 'round';
    pctx.stroke(path);

    pctx.globalAlpha = 0.95;
    pctx.strokeStyle = '#ffffff';
    pctx.lineWidth = Math.max(1.2, 1.3 * pxScale);
    pctx.setLineDash([6 * pxScale, 4 * pxScale]);
    pctx.stroke(path);
    pctx.setLineDash([]);

    const sx = (pts[0].x - layout.left) * scaleX;
    const sy = (pts[0].y - layout.top) * scaleY;
    pctx.beginPath();
    pctx.arc(sx, sy, Math.max(3, 3.2 * pxScale), 0, Math.PI * 2);
    pctx.fillStyle = '#ffffff';
    pctx.fill();
    pctx.strokeStyle = 'rgba(0, 0, 0, 0.8)';
    pctx.lineWidth = Math.max(1, 1.2 * pxScale);
    pctx.stroke();
    pctx.restore();
  }

  function renderActiveStrokeFrame() {
    strokeRafId = 0;
    if (!activeStroke) return;
    const { stroke, layout, w, h, scaleX, scaleY } = activeStroke;
    const pctx = previewCanvas.getContext('2d', { alpha: false });

    if (stroke.tool === 'lasso') {
      pctx.drawImage(liveBaseCanvas, 0, 0);
      if (liveBrushBaseCanvas.width > 0) {
        pctx.drawImage(liveBrushBaseCanvas, 0, 0);
      }
      renderLiveLassoPreview(pctx, stroke, layout, scaleX, scaleY);
      return;
    }

    liveBrushWorkCtx.clearRect(0, 0, w, h);
    if (liveBrushBaseCanvas.width > 0) {
      liveBrushWorkCtx.drawImage(liveBrushBaseCanvas, 0, 0);
    }
    drawSingleStroke(liveBrushWorkCtx, stroke, layout, scaleX, scaleY, 0, 0, w, h, false);
    pctx.drawImage(liveBaseCanvas, 0, 0);
    pctx.drawImage(liveBrushWorkCanvas, 0, 0);
  }

  function scheduleActiveStrokeRender() {
    if (!strokeRafId) {
      strokeRafId = requestAnimationFrame(renderActiveStrokeFrame);
    }
  }

  function releaseLiveStrokeBuffers() {
    liveBaseCanvas.width = 0;
    liveBaseCanvas.height = 0;
    liveBrushBaseCanvas.width = 0;
    liveBrushBaseCanvas.height = 0;
    liveBrushWorkCanvas.width = 0;
    liveBrushWorkCanvas.height = 0;
  }

  function isValidLasso(points) {
    if (points.length < 3) return false;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of points) {
      if (p.x < minX) minX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.x > maxX) maxX = p.x;
      if (p.y > maxY) maxY = p.y;
    }
    const threshold = Math.max(3, 4 / state.zoom);
    return Math.max(maxX - minX, maxY - minY) >= threshold;
  }

  function cancelActiveStroke() {
    if (!activeStroke) return;
    const pointerId = activeStroke.id;
    if (strokeRafId) {
      cancelAnimationFrame(strokeRafId);
      strokeRafId = 0;
    }
    activeStroke = null;
    if (viewport.hasPointerCapture(pointerId)) {
      viewport.releasePointerCapture(pointerId);
    }
    releaseLiveStrokeBuffers();
    renderPreview(computeLayout());
  }

  function finishActiveStroke() {
    if (!activeStroke) return;
    if (strokeRafId) {
      cancelAnimationFrame(strokeRafId);
      strokeRafId = 0;
    }
    const finished = activeStroke;
    activeStroke = null;
    const valid = finished.stroke.tool !== 'lasso' || isValidLasso(finished.stroke.points);
    if (valid) {
      state.strokes.push(finished.stroke);
      state.redoStack = [];
    }
    releaseLiveStrokeBuffers();
    renderPreview(computeLayout());
  }

  viewport.addEventListener('contextmenu', (e) => {
    if (suppressContextMenuOnce) {
      suppressContextMenuOnce = false;
      e.preventDefault();
    }
  });

  // 每个方向独立选择最近的边缘或中心线，容差按屏幕像素计算。
  function snapAxis(item, axis, size, value, guide, disabled) {
    guide.hidden = true;
    if (disabled) return value;
    let distance = 7 / state.zoom;
    let result = value, line;
    function match(target, offset) {
      const delta = Math.abs(target - offset - value);
      if (delta >= distance) return;
      distance = delta;
      result = Math.round(target - offset);
      line = target;
    }
    for (const other of state.images) {
      if (other === item) continue;
      const start = other[axis];
      const end = start + other[size];
      match(start, item[size]);
      match(end, 0);
      match(start, 0);
      match(end, item[size]);
      match((start + end) / 2, item[size] / 2);
    }
    if (line !== undefined) {
      guide.hidden = false;
      guide.style[axis === 'x' ? 'left' : 'top'] = `${(line - result) * state.zoom}px`;
    }
    return result;
  }

  viewport.addEventListener('pointerdown', (e) => {
    // 圈选过程中点击右键取消本次选区
    if (e.button === 2 && activeStroke?.stroke.tool === 'lasso') {
      e.preventDefault();
      suppressContextMenuOnce = true;
      cancelActiveStroke();
      return;
    }

    const layout = state.lastLayout;
    if (!layout || drag || activeStroke) return;

    lastPointer.clientX = e.clientX;
    lastPointer.clientY = e.clientY;
    lastPointer.inside = true;
    lastPointer.pointerType = e.pointerType || 'mouse';

    // 中键拖拽随时平移画布，不拖拽图片、不触发涂抹
    if (e.button === 1) {
      e.preventDefault();
      drag = {
        id: e.pointerId, button: 1, item: undefined, layout, startX: e.clientX, startY: e.clientY,
        panX: state.panX, panY: state.panY,
      };
      viewport.classList.add('panning');
      updateBrushCursorOverlay(true);
      viewport.setPointerCapture(e.pointerId);
      return;
    }

    if (e.button !== 0) return;

    const tool = state.brush.tool;

    // 画笔/选区/橡皮/吸管模式下按住空格临时平移画布
    if (tool !== 'none' && isSpaceDown) {
      drag = {
        id: e.pointerId, button: 0, item: undefined, layout, startX: e.clientX, startY: e.clientY,
        panX: state.panX, panY: state.panY,
      };
      viewport.classList.add('panning');
      updateBrushCursorOverlay(true);
      viewport.setPointerCapture(e.pointerId);
      return;
    }

    // 吸管模式或画笔/选区/橡皮模式下按住 Alt 点击画布吸色
    if (tool === 'eyedropper' || (tool !== 'none' && e.altKey)) {
      const sampled = sampleCanvasColor(e.clientX, e.clientY);
      if (sampled) {
        setBrushColor(sampled);
        showToast(`已吸取颜色 ${sampled.toUpperCase()}`);
        if (tool === 'eyedropper') {
          setBrushTool(lastPaintTool);
        }
      } else {
        showToast('请点击画布区域吸取颜色');
      }
      return;
    }

    // 画笔 / 选区 / 橡皮
    if (tool === 'brush' || tool === 'lasso' || tool === 'erase') {
      if (tool === 'erase' && state.strokes.length === 0) {
        showToast('当前没有可擦除的涂抹内容');
        return;
      }

      const rect = previewCanvas.getBoundingClientRect();
      const wx = layout.left + (e.clientX - rect.left) / state.zoom;
      const wy = layout.top + (e.clientY - rect.top) / state.zoom;
      const w = previewCanvas.width;
      const h = previewCanvas.height;
      const scaleX = w / layout.totalW;
      const scaleY = h / layout.totalH;

      const stroke = {
        tool,
        color: state.brush.color,
        size: state.brush.size,
        opacity: state.brush.opacity,
        feather: state.brush.feather,
        points: [{ x: wx, y: wy }],
      };

      liveBaseCanvas.width = w;
      liveBaseCanvas.height = h;
      if (state.strokes.length === 0) {
        liveBaseCtx.drawImage(previewCanvas, 0, 0);
        liveBrushBaseCanvas.width = 0;
        liveBrushBaseCanvas.height = 0;
      } else {
        const maxDim = Math.max(layout.totalW, layout.totalH);
        const previewScale = Math.min(1, MAX_PREVIEW_DIM / maxDim);
        drawStitchedBase(liveBaseCtx, layout, w, h, previewScale, false);
        liveBrushBaseCanvas.width = w;
        liveBrushBaseCanvas.height = h;
        drawBrushStrokes(liveBrushBaseCtx, state.strokes, layout, w, h, false);
      }

      if (tool !== 'lasso') {
        liveBrushWorkCanvas.width = w;
        liveBrushWorkCanvas.height = h;
      }

      activeStroke = { id: e.pointerId, stroke, layout, w, h, scaleX, scaleY, canvasRect: rect };
      viewport.setPointerCapture(e.pointerId);
      renderActiveStrokeFrame();
      return;
    }

    if (!layout.free && state.zoomMode !== 'manual') return;
    let item;
    if (layout.free && !e.shiftKey) {
      const rect = previewCanvas.getBoundingClientRect();
      const x = layout.left + (e.clientX - rect.left) / state.zoom;
      const y = layout.top + (e.clientY - rect.top) / state.zoom;
      item = state.images.findLast(img =>
        x >= img.x && x < img.x + img.width && y >= img.y && y < img.y + img.height);
    }
    drag = {
      id: e.pointerId, button: 0, item, layout, startX: e.clientX, startY: e.clientY,
      x: item?.x, y: item?.y, panX: state.panX, panY: state.panY,
    };
    viewport.classList.add('panning');
    viewport.setPointerCapture(e.pointerId);
  });

  viewport.addEventListener('pointermove', (e) => {
    lastPointer.clientX = e.clientX;
    lastPointer.clientY = e.clientY;
    lastPointer.inside = true;
    lastPointer.pointerType = e.pointerType || 'mouse';
    updateBrushCursorOverlay();

    if (activeStroke?.id === e.pointerId) {
      const { stroke, layout, canvasRect } = activeStroke;
      const wx = layout.left + (e.clientX - canvasRect.left) / state.zoom;
      const wy = layout.top + (e.clientY - canvasRect.top) / state.zoom;
      const prev = stroke.points[stroke.points.length - 1];
      const minStep = stroke.tool === 'lasso'
        ? Math.max(1.5, 2.5 / state.zoom)
        : Math.max(0.75, Math.min(stroke.size * 0.08, 2 / state.zoom));
      if (Math.hypot(wx - prev.x, wy - prev.y) >= minStep) {
        stroke.points.push({ x: wx, y: wy });
        scheduleActiveStrokeRender();
      }
      return;
    }

    if (drag?.id !== e.pointerId) return;
    const { item, layout } = drag;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    state.zoomMode = 'manual';
    if (!item) {
      state.panX = drag.panX + dx;
      state.panY = drag.panY + dy;
      updateZoomTransform();
      return;
    }

    const x = snapAxis(item, 'x', 'width', drag.x + Math.round(dx / state.zoom), guideX, e.altKey);
    const y = snapAxis(item, 'y', 'height', drag.y + Math.round(dy / state.zoom), guideY, e.altKey);
    item.x = x;
    item.y = y;
    if (preventOverlap.checked && separateImage(item)) {
      if (item.x !== x) guideX.hidden = true;
      if (item.y !== y) guideY.hidden = true;
    }
    const next = computeLayout();
    // 画布始终以中心定位，补偿包围盒中心的变化，保持其余图片不动。
    state.panX = drag.panX + (next.left - layout.left + (next.totalW - layout.totalW) / 2) * state.zoom;
    state.panY = drag.panY + (next.top - layout.top + (next.totalH - layout.totalH) / 2) * state.zoom;
    selection.hidden = false;
    selection.style.left = `${(item.x - next.left) * state.zoom}px`;
    selection.style.top = `${(item.y - next.top) * state.zoom}px`;
    selection.style.width = `${item.width * state.zoom}px`;
    selection.style.height = `${item.height * state.zoom}px`;
    renderPreview(next);
  });

  function finishDrag() {
    if (!drag) return;
    const moved = !selection.hidden;
    drag = null;
    selection.hidden = true;
    viewport.classList.remove('panning');
    updateBrushCursorOverlay();
    if (moved) renderPreview(computeLayout());
  }

  viewport.addEventListener('pointerup', (e) => {
    if (activeStroke?.id === e.pointerId && e.button === 0) {
      if (viewport.hasPointerCapture(e.pointerId)) {
        viewport.releasePointerCapture(e.pointerId);
      }
      finishActiveStroke();
      return;
    }
    if (drag?.id === e.pointerId && e.button === drag.button) {
      if (viewport.hasPointerCapture(e.pointerId)) {
        viewport.releasePointerCapture(e.pointerId);
      }
      finishDrag();
    }
  });

  viewport.addEventListener('pointerleave', () => {
    lastPointer.inside = false;
    if (cursorRafId) {
      cancelAnimationFrame(cursorRafId);
      cursorRafId = 0;
    }
    brushCursor.hidden = true;
    eyedropperTip.hidden = true;
    eyedropperSnapshot = null;
  });

  viewport.addEventListener('lostpointercapture', (e) => {
    if (activeStroke?.id === e.pointerId) {
      finishActiveStroke();
      return;
    }
    if (drag?.id === e.pointerId) {
      finishDrag();
    }
  });

  // ── 键盘快捷键 ──
  function isTextInputTarget(el) {
    if (!el) return false;
    if (el.isContentEditable) return true;
    if (el.tagName === 'TEXTAREA') return true;
    if (el.tagName === 'INPUT') {
      const t = (el.type || '').toLowerCase();
      return !['range', 'checkbox', 'radio', 'button', 'submit', 'color', 'file'].includes(t);
    }
    return false;
  }

  window.addEventListener('keydown', (e) => {
    const key = e.key.toLowerCase();
    const textEditing = isTextInputTarget(e.target);

    if ((e.ctrlKey || e.metaKey) && !textEditing) {
      if (key === 'z') {
        if (e.shiftKey) {
          if (state.redoStack.length > 0) {
            e.preventDefault();
            redoStroke();
          }
        } else if (state.strokes.length > 0) {
          e.preventDefault();
          undoStroke();
        }
        return;
      }
      if (key === 'y' && state.redoStack.length > 0) {
        e.preventDefault();
        redoStroke();
        return;
      }
    }

    if (e.key === 'Alt') {
      if (!isAltDown) {
        isAltDown = true;
        updateViewportCursorState();
        updateBrushCursorOverlay();
      }
      return;
    }

    if (textEditing || e.target?.tagName === 'SELECT') return;

    if (e.code === 'Space' && state.brush.tool !== 'none' && (lastPointer.inside || e.target?.tagName !== 'BUTTON')) {
      e.preventDefault();
      if (!isSpaceDown) {
        isSpaceDown = true;
        updateViewportCursorState();
        updateBrushCursorOverlay();
      }
      return;
    }

    if (e.key === '[' || e.key === ']') {
      const delta = state.brush.size < 20 ? 2 : state.brush.size < 100 ? 5 : 15;
      setBrushSize(state.brush.size + (e.key === ']' ? delta : -delta));
      return;
    }

    if (e.key === 'Escape') {
      if (activeStroke) {
        cancelActiveStroke();
        return;
      }
      if (state.brush.tool !== 'none') {
        setBrushTool(state.brush.tool === 'eyedropper' ? lastPaintTool : 'none');
      }
    }
  });

  window.addEventListener('keyup', (e) => {
    if (e.code === 'Space' && isSpaceDown) {
      isSpaceDown = false;
      updateViewportCursorState();
      updateBrushCursorOverlay();
    }
    if (e.key === 'Alt' && isAltDown) {
      isAltDown = false;
      updateViewportCursorState();
      updateBrushCursorOverlay();
    }
  });

  window.addEventListener('blur', () => {
    if (isSpaceDown || isAltDown) {
      isSpaceDown = false;
      isAltDown = false;
      updateViewportCursorState();
      updateBrushCursorOverlay();
    }
  });

  window.addEventListener('scroll', invalidateViewportRect, { passive: true });

  window.addEventListener('resize', () => {
    invalidateViewportRect();
    if (state.zoomMode === 'fit') {
      updateZoomTransform();
    }
    renderBrushPreviewStrip();
  });

  renderAll();
})();
