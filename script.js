'use strict';

// ===== STATE =====
let tool = 'pencil';
let color = '#000000';
let brushSize = 4;
let isDrawing = false;
let startX = 0;
let startY = 0;
let lastX = 0;
let lastY = 0;
let history = [];        // array of ImageData for undo
let snapshot = null;     // captured at mousedown for shape preview
let filledShapes = false; // whether rect/circle are filled
let prevMouseX = 0;
let prevMouseY = 0;

const MAX_HISTORY = 20;

// ===== CANVAS SETUP =====
const canvas = document.getElementById('drawingCanvas');
const ctx = canvas.getContext('2d', { willReadFrequently: true });

function initCanvas() {
  const wrapper = document.getElementById('canvasWrapper');
  const wrapperW = wrapper.clientWidth - 48;  // padding 24px each side
  const wrapperH = wrapper.clientHeight - 48;

  const W = Math.max(800, Math.min(1200, wrapperW));
  const H = Math.max(500, Math.min(700, wrapperH));

  canvas.width = W;
  canvas.height = H;

  fillWhite();
  updateStatusSize();
}

function fillWhite() {
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}

// ===== HISTORY (UNDO) =====
function saveHistory() {
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  history.push(imageData);
  if (history.length > MAX_HISTORY) {
    history.shift();
  }
}

function undo() {
  if (history.length === 0) return;
  const imageData = history.pop();
  ctx.putImageData(imageData, 0, 0);
}

// ===== DRAWING UTILITIES =====
function getCanvasPos(e) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  let clientX, clientY;
  if (e.touches && e.touches.length > 0) {
    clientX = e.touches[0].clientX;
    clientY = e.touches[0].clientY;
  } else if (e.changedTouches && e.changedTouches.length > 0) {
    clientX = e.changedTouches[0].clientX;
    clientY = e.changedTouches[0].clientY;
  } else {
    clientX = e.clientX;
    clientY = e.clientY;
  }
  return {
    x: Math.round((clientX - rect.left) * scaleX),
    y: Math.round((clientY - rect.top) * scaleY)
  };
}

function setupDrawingContext() {
  ctx.lineWidth = brushSize;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (tool === 'eraser') {
    ctx.strokeStyle = '#ffffff';
    ctx.fillStyle = '#ffffff';
  } else {
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
  }
}

// ===== PENCIL =====
function pencilStart(x, y) {
  setupDrawingContext();
  ctx.beginPath();
  ctx.moveTo(x, y);
  lastX = x;
  lastY = y;
}

function pencilMove(x, y) {
  setupDrawingContext();
  ctx.beginPath();
  ctx.moveTo(lastX, lastY);
  // smooth curve via midpoint
  const midX = (lastX + x) / 2;
  const midY = (lastY + y) / 2;
  ctx.quadraticCurveTo(lastX, lastY, midX, midY);
  ctx.stroke();
  lastX = x;
  lastY = y;
}

// ===== LINE =====
function drawLine(x1, y1, x2, y2) {
  setupDrawingContext();
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

// ===== RECTANGLE =====
function drawRect(x1, y1, x2, y2) {
  setupDrawingContext();
  const rx = Math.min(x1, x2);
  const ry = Math.min(y1, y2);
  const rw = Math.abs(x2 - x1);
  const rh = Math.abs(y2 - y1);
  if (filledShapes) {
    ctx.fillRect(rx, ry, rw, rh);
  } else {
    ctx.strokeRect(rx, ry, rw, rh);
  }
}

// ===== CIRCLE =====
function drawCircle(x1, y1, x2, y2) {
  setupDrawingContext();
  const radius = Math.sqrt(Math.pow(x2 - x1, 2) + Math.pow(y2 - y1, 2));
  ctx.beginPath();
  ctx.arc(x1, y1, radius, 0, Math.PI * 2);
  if (filledShapes) {
    ctx.fill();
  } else {
    ctx.stroke();
  }
}

// ===== FLOOD FILL =====
function hexToRgb(hex) {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  if (!result) return { r: 0, g: 0, b: 0, a: 255 };
  return {
    r: parseInt(result[1], 16),
    g: parseInt(result[2], 16),
    b: parseInt(result[3], 16),
    a: 255
  };
}

function colorsMatch(data, idx, target, tolerance) {
  return (
    Math.abs(data[idx]     - target.r) <= tolerance &&
    Math.abs(data[idx + 1] - target.g) <= tolerance &&
    Math.abs(data[idx + 2] - target.b) <= tolerance &&
    Math.abs(data[idx + 3] - target.a) <= tolerance
  );
}

function floodFill(startPx, startPy, fillColor) {
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = imageData.data;
  const width = canvas.width;
  const height = canvas.height;
  const tolerance = 20;

  const startIdx = (startPy * width + startPx) * 4;
  const target = {
    r: data[startIdx],
    g: data[startIdx + 1],
    b: data[startIdx + 2],
    a: data[startIdx + 3]
  };

  const fill = hexToRgb(fillColor);

  // If the target color is already the fill color, do nothing
  if (
    Math.abs(target.r - fill.r) <= tolerance &&
    Math.abs(target.g - fill.g) <= tolerance &&
    Math.abs(target.b - fill.b) <= tolerance &&
    Math.abs(target.a - fill.a) <= tolerance
  ) {
    return;
  }

  // BFS flood fill
  const stack = [];
  stack.push([startPx, startPy]);

  const visited = new Uint8Array(width * height);

  while (stack.length > 0) {
    const [cx, cy] = stack.pop();

    if (cx < 0 || cx >= width || cy < 0 || cy >= height) continue;

    const idx = cy * width + cx;
    if (visited[idx]) continue;

    const dataIdx = idx * 4;
    if (!colorsMatch(data, dataIdx, target, tolerance)) continue;

    visited[idx] = 1;

    // Paint pixel
    data[dataIdx]     = fill.r;
    data[dataIdx + 1] = fill.g;
    data[dataIdx + 2] = fill.b;
    data[dataIdx + 3] = fill.a;

    stack.push([cx + 1, cy]);
    stack.push([cx - 1, cy]);
    stack.push([cx, cy + 1]);
    stack.push([cx, cy - 1]);
  }

  ctx.putImageData(imageData, 0, 0);
}

// ===== MOUSE / TOUCH EVENT HANDLERS =====
function onPointerDown(e) {
  e.preventDefault();
  const { x, y } = getCanvasPos(e);

  if (tool === 'fill') {
    saveHistory();
    floodFill(x, y, color);
    return;
  }

  isDrawing = true;
  startX = x;
  startY = y;
  lastX = x;
  lastY = y;

  saveHistory();

  if (tool === 'pencil' || tool === 'eraser') {
    pencilStart(x, y);
    // Draw a dot for single click
    setupDrawingContext();
    ctx.beginPath();
    ctx.arc(x, y, brushSize / 2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // For shape tools, capture snapshot
    snapshot = ctx.getImageData(0, 0, canvas.width, canvas.height);
  }
}

function onPointerMove(e) {
  e.preventDefault();
  const { x, y } = getCanvasPos(e);

  // Update status bar coordinates
  updateStatusCoords(x, y);

  if (!isDrawing) return;

  if (tool === 'pencil' || tool === 'eraser') {
    pencilMove(x, y);
  } else if (tool === 'line') {
    // Restore snapshot then draw preview
    ctx.putImageData(snapshot, 0, 0);
    drawLine(startX, startY, x, y);
  } else if (tool === 'rect') {
    ctx.putImageData(snapshot, 0, 0);
    drawRect(startX, startY, x, y);
  } else if (tool === 'circle') {
    ctx.putImageData(snapshot, 0, 0);
    drawCircle(startX, startY, x, y);
  }

  prevMouseX = x;
  prevMouseY = y;
}

function onPointerUp(e) {
  if (!isDrawing) return;
  e.preventDefault();
  const { x, y } = getCanvasPos(e);

  if (tool === 'line') {
    ctx.putImageData(snapshot, 0, 0);
    drawLine(startX, startY, x, y);
  } else if (tool === 'rect') {
    ctx.putImageData(snapshot, 0, 0);
    drawRect(startX, startY, x, y);
  } else if (tool === 'circle') {
    ctx.putImageData(snapshot, 0, 0);
    drawCircle(startX, startY, x, y);
  }

  isDrawing = false;
  snapshot = null;
}

function onPointerLeave(e) {
  if (isDrawing && (tool === 'pencil' || tool === 'eraser')) {
    isDrawing = false;
  }
}

// ===== CANVAS CURSOR CLASS =====
function updateCanvasCursor() {
  canvas.className = '';
  canvas.classList.add(`tool-${tool}`);
}

// ===== TOOL SELECTION =====
function selectTool(newTool) {
  tool = newTool;
  document.querySelectorAll('.tool-btn[data-tool]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tool === tool);
  });
  updateCanvasCursor();
  updateStatusTool();
}

// ===== COLOR SELECTION =====
function selectColor(newColor) {
  color = newColor;

  // Update swatches
  document.querySelectorAll('.swatch').forEach(sw => {
    sw.classList.toggle('active', sw.dataset.color === color);
  });

  // Update active color display
  document.getElementById('activeColorDisplay').style.background = color;
  document.getElementById('customColorPicker').value = color;

  // Update brush preview
  updateBrushPreview();
}

// ===== BRUSH PREVIEW =====
function updateBrushPreview() {
  const preview = document.getElementById('brushPreview');
  const size = Math.min(brushSize, 46); // cap visual to fit in preview box
  // Use a ::after pseudo approach via inline style on a child if needed
  // Instead, manipulate a real child element
  let dot = preview.querySelector('.brush-dot');
  if (!dot) {
    dot = document.createElement('div');
    dot.className = 'brush-dot';
    dot.style.borderRadius = '50%';
    dot.style.transition = 'width 0.08s, height 0.08s, background 0.08s';
    preview.innerHTML = '';
    preview.appendChild(dot);
  }
  dot.style.width = size + 'px';
  dot.style.height = size + 'px';
  dot.style.background = tool === 'eraser' ? '#ffffff' : color;
  dot.style.border = tool === 'eraser' ? '1px solid #475569' : 'none';
}

// ===== STATUS BAR =====
function updateStatusTool() {
  const names = {
    pencil: 'Pencil',
    eraser: 'Eraser',
    line: 'Line',
    rect: 'Rectangle',
    circle: 'Circle',
    fill: 'Fill (Bucket)'
  };
  document.getElementById('statusTool').textContent = names[tool] || tool;
}

function updateStatusCoords(x, y) {
  document.getElementById('statusX').textContent = x;
  document.getElementById('statusY').textContent = y;
}

function updateStatusSize() {
  document.getElementById('statusSize').textContent = `${canvas.width} × ${canvas.height}`;
}

// ===== SAVE PNG =====
function savePng() {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const filename = `drawing-${timestamp}.png`;
  const link = document.createElement('a');
  link.download = filename;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

// ===== CLEAR CANVAS =====
function clearCanvas() {
  const confirmed = window.confirm('Clear canvas? This cannot be undone.');
  if (!confirmed) return;
  history = [];
  fillWhite();
}

// ===== FILL TOGGLE =====
function toggleFillMode() {
  filledShapes = !filledShapes;
  const btn = document.getElementById('fillToggleBtn');
  btn.classList.toggle('active', filledShapes);
}

// ===== KEYBOARD SHORTCUTS =====
document.addEventListener('keydown', (e) => {
  if (e.ctrlKey && e.key === 'z') {
    e.preventDefault();
    undo();
    return;
  }
  if (e.target.tagName === 'INPUT') return;
  switch (e.key.toLowerCase()) {
    case 'p': selectTool('pencil'); break;
    case 'e': selectTool('eraser'); break;
    case 'l': selectTool('line'); break;
    case 'r': selectTool('rect'); break;
    case 'c': selectTool('circle'); break;
    case 'f': selectTool('fill'); break;
  }
});

// ===== INITIALIZE EVENT LISTENERS =====
function init() {
  initCanvas();

  // Tool buttons
  document.querySelectorAll('.tool-btn[data-tool]').forEach(btn => {
    btn.addEventListener('click', () => selectTool(btn.dataset.tool));
  });

  // Color swatches
  document.querySelectorAll('.swatch').forEach(sw => {
    sw.addEventListener('click', () => selectColor(sw.dataset.color));
  });

  // Custom color picker
  const customPicker = document.getElementById('customColorPicker');
  customPicker.addEventListener('input', (e) => {
    // Deselect all swatches
    document.querySelectorAll('.swatch').forEach(sw => sw.classList.remove('active'));
    color = e.target.value;
    document.getElementById('activeColorDisplay').style.background = color;
    updateBrushPreview();
  });
  customPicker.addEventListener('change', (e) => {
    color = e.target.value;
    document.getElementById('activeColorDisplay').style.background = color;
    updateBrushPreview();
  });

  // Make the custom-color-btn trigger the hidden input
  document.querySelector('.custom-color-btn').addEventListener('click', () => {
    customPicker.click();
  });

  // Brush size
  const slider = document.getElementById('brushSize');
  slider.addEventListener('input', (e) => {
    brushSize = parseInt(e.target.value, 10);
    document.getElementById('brushSizeValue').textContent = brushSize;
    updateBrushPreview();
  });

  // Undo
  document.getElementById('undoBtn').addEventListener('click', undo);

  // Clear
  document.getElementById('clearBtn').addEventListener('click', clearCanvas);

  // Save
  document.getElementById('saveBtn').addEventListener('click', savePng);

  // Fill toggle
  document.getElementById('fillToggleBtn').addEventListener('click', toggleFillMode);

  // Canvas mouse events
  canvas.addEventListener('mousedown', onPointerDown);
  canvas.addEventListener('mousemove', onPointerMove);
  canvas.addEventListener('mouseup', onPointerUp);
  canvas.addEventListener('mouseleave', onPointerLeave);

  // Canvas touch events
  canvas.addEventListener('touchstart', onPointerDown, { passive: false });
  canvas.addEventListener('touchmove', onPointerMove, { passive: false });
  canvas.addEventListener('touchend', onPointerUp, { passive: false });

  // Initialize UI state
  selectTool('pencil');
  selectColor('#000000');
  updateBrushPreview();
  updateStatusTool();
  updateStatusSize();
}

// Run on DOM ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
