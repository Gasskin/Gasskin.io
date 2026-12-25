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

  let toastTimer = null;
  let dragSrcIndex = null;
  let drag = null;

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

  function drawStitchedCanvas(canvas, layout, scale = 1) {
    const w = Math.max(1, Math.round(layout.totalW * scale));
    const h = Math.max(1, Math.round(layout.totalH * scale));
    canvas.width = w;
    canvas.height = h;

    const ctx = canvas.getContext('2d', { alpha: false });
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = drag?.item && canvas === previewCanvas ? 'low' : 'high';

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
    viewport.classList.toggle('pannable', layout.free || state.zoomMode === 'manual');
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

    drawStitchedCanvas(previewCanvas, layout, previewScale);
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
        drawStitchedCanvas(outCanvas, layout, 1);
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
    if (drag) return;
    const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
    setManualZoom(state.zoom * factor);
  }, { passive: false });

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
    const layout = state.lastLayout;
    if (!layout || drag || e.button !== 0 || (!layout.free && state.zoomMode !== 'manual')) return;
    let item;
    if (layout.free && !e.shiftKey) {
      const rect = previewCanvas.getBoundingClientRect();
      const x = layout.left + (e.clientX - rect.left) / state.zoom;
      const y = layout.top + (e.clientY - rect.top) / state.zoom;
      item = state.images.findLast(img =>
        x >= img.x && x < img.x + img.width && y >= img.y && y < img.y + img.height);
    }
    drag = {
      id: e.pointerId, item, layout, startX: e.clientX, startY: e.clientY,
      x: item?.x, y: item?.y, panX: state.panX, panY: state.panY,
    };
    viewport.classList.add('panning');
    viewport.setPointerCapture(e.pointerId);
  });

  viewport.addEventListener('pointermove', (e) => {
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

  viewport.addEventListener('lostpointercapture', (e) => {
    if (drag?.id !== e.pointerId) return;
    const moved = !selection.hidden;
    drag = null;
    selection.hidden = true;
    viewport.classList.remove('panning');
    if (moved) renderPreview(computeLayout());
  });

  window.addEventListener('resize', () => {
    if (state.zoomMode === 'fit') {
      updateZoomTransform();
    }
  });

  renderAll();
})();
