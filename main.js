const canvas = document.getElementById("stage");
const ctx = canvas.getContext("2d");

const densityValue = document.getElementById("densityValue");
const captureValue = document.getElementById("captureValue");

const freezeModal = document.getElementById("freezeModal");
const resumeButton = document.getElementById("resumeButton");
const saveButton = document.getElementById("saveButton");
const saveExitButton = document.getElementById("saveExitButton");
const exitButton = document.getElementById("exitButton");

const phraseBank = [
  "typography and literature",
  "typography and city",
  "typography and body",
  "typography and object",
  "typography and life",
  "a turtle and a crane",
  "literature signal",
  "literature surface",
  "literature archive",
  "literature rhythm",
  "city structure",
  "city corner",
  "city clock",
  "city material",
  "body gesture",
  "body fragment",
  "body pressure",
  "body rhythm",
  "object study",
  "object archive",
  "object balance",
  "object shadow",
  "life signal",
  "life sequence",
  "life weather",
  "life residue",
  "kaleidoscope field",
  "kaleidoscope rhythm",
  "polyhedron study",
  "polyhedron signal",
  "clock sequence",
  "clock pressure",
  "corner balance",
  "corner signal",
  "sundry archive",
  "sundry rhythm",
  "plant gesture",
  "plant residue",
  "poster archive",
  "poster pressure",
  "grid fragment",
  "grid residue",
  "baseline signal",
  "baseline drift",
  "counterform study",
  "counterform weather",
  "optical rhythm",
  "material gesture",
  "material shadow",
  "surface pressure",
  "surface sequence",
  "gesture archive",
  "gesture structure",
  "fragment balance",
  "fragment weather",
  "archive signal",
  "archive residue",
  "structure shadow",
  "structure sequence",
  "Bayer grid",
  "Bayer signal",
  "Tschichold order",
  "Tschichold column",
  "Muller-Brockmann grid",
  "Muller-Brockmann rhythm",
  "Aicher system",
  "Aicher field",
  "Frutiger signal",
  "Frutiger surface",
  "Zapf gesture",
  "Zapf pressure",
  "Lubalin headline",
  "Lubalin echo",
  "Bass image",
  "Bass sequence",
  "Bringhurst measure",
  "Bringhurst line",
  "Carson fracture",
  "Carson noise",
  "Bierut city",
  "Bierut object",
  "Sagmeister body",
  "Sagmeister life",
  "Hische flourish",
  "Hische shadow",
  "Spiekermann transit",
  "Spiekermann signal",
  "Crouwel grid",
  "Crouwel clock",
  "Brockmann structure",
  "Brockmann archive",
  "Bayer object",
  "Frutiger corner",
  "Aicher archive",
  "Zapf line",
  "Lubalin body",
  "Bass object",
  "Carson poster",
  "Bierut literature",
  "Sagmeister gesture",
  "Crouwel polyhedron",
  "Spiekermann city",
];

const simpleTokenBank = ["A", "E", "I", "O", "U", "S", "R", "T", "0", "1", "2", "3", "5", "7", "8", "9", "&", "?", "!", ".", ",", ":", ";", "/", "#"];

const baseAngles = [0, 90, 180, 270];
const palette = ["#111111", "#a1301d", "#1f4b44", "#8b5e3c"];

const state = {
  items: [],
  captures: 0,
  freeze: false,
  activeTargetId: null,
  density: 0,
  lastTimestamp: 0,
  spawnClock: 0,
  nextSpawnDelay: 0.95,
  limitClock: 0,
  activeLimit: 4,
  nextLimitShift: 6,
  exited: false,
};

let nextId = 1;
const REVEAL_LINE_Y = 110;
const PLAYFIELD_PADDING = 28;
const HORIZONTAL_NUDGE = 18;

function randomBetween(min, max) {
  return min + Math.random() * (max - min);
}

function pick(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function computeMetrics() {
  const area = canvas.width * canvas.height;
  const occupied = state.items.reduce((sum, item) => sum + item.fontSize * item.text.length * 14, 0);
  state.density = Math.min(1, occupied / area);
  densityValue.textContent = `Density ${state.density.toFixed(2)}`;
  captureValue.textContent = `Captures ${state.captures}`;
}

function getItemBounds(item) {
  const radians = ((item.baseAngle + item.angleOffset) * Math.PI) / 180;
  const textWidth = item.widthHint;
  const textHeight = item.fontSize * 1.4;
  const absCos = Math.abs(Math.cos(radians));
  const absSin = Math.abs(Math.sin(radians));

  return {
    width: textWidth * absCos + textHeight * absSin,
    height: textWidth * absSin + textHeight * absCos,
  };
}

function clampItemX(item) {
  const bounds = getItemBounds(item);
  const halfWidth = bounds.width / 2;
  const minX = PLAYFIELD_PADDING + halfWidth;
  const maxX = canvas.width - PLAYFIELD_PADDING - halfWidth;

  if (minX > maxX) {
    item.x = canvas.width / 2;
    return;
  }

  item.x = Math.min(maxX, Math.max(minX, item.x));
}

function spawnItem() {
  const text = Math.random() < 0.18 ? pick(simpleTokenBank) : pick(phraseBank);
  const fontSize = randomBetween(18, 96);
  const baseAngle = pick(baseAngles);
  const metricsWidth = Math.max(text.length * fontSize * 0.44, 140);
  const item = {
    id: nextId++,
    text,
    typed: "",
    x: canvas.width / 2,
    y: -160,
    fontSize,
    weight: Math.random() > 0.6 ? 700 : 500,
    fallSpeed: randomBetween(34, 72),
    drift: randomBetween(-10, 10),
    color: pick(palette),
    baseAngle,
    angleOffset: 0,
    widthHint: metricsWidth,
    settled: false,
    highlight: 0,
    mistakeFlash: 0,
    visibleSince: null,
  };

  const bounds = getItemBounds(item);
  const halfWidth = bounds.width / 2;
  const minX = PLAYFIELD_PADDING + halfWidth;
  const maxX = canvas.width - PLAYFIELD_PADDING - halfWidth;
  item.x = minX < maxX ? randomBetween(minX, maxX) : canvas.width / 2;

  state.items.push(item);
}

function getActiveItemCount() {
  return state.items.filter((item) => !item.settled).length;
}

function rerollSpawnDelay(activeCount) {
  if (activeCount <= 1) {
    state.nextSpawnDelay = randomBetween(0.55, 0.85);
    return;
  }

  if (activeCount < state.activeLimit) {
    state.nextSpawnDelay = randomBetween(0.75, 1.1);
    return;
  }

  state.nextSpawnDelay = randomBetween(1.0, 1.35);
}

function rerollActiveLimit() {
  state.activeLimit = 3 + Math.floor(Math.random() * 3);
  state.nextLimitShift = randomBetween(4.5, 8.5);
}

function isPrintableKey(event) {
  return event.key.length === 1 || event.key === "Enter" || event.key === "Backspace";
}

function normalizeKey(event) {
  if (event.key === "Enter") {
    return "\n";
  }
  return event.key;
}

function getTarget() {
  if (state.activeTargetId !== null) {
    const current = state.items.find((item) => item.id === state.activeTargetId);
    if (current && !current.settled && current.visibleSince !== null) {
      return current;
    }
  }

  const active = [...state.items]
    .filter((item) => !item.settled && item.visibleSince !== null)
    .sort((a, b) => {
      if (a.visibleSince !== b.visibleSince) {
        return a.visibleSince - b.visibleSince;
      }
      return a.y - b.y;
    });

  return active[0] || null;
}

function cycleTarget() {
  const active = [...state.items]
    .filter((item) => !item.settled && item.visibleSince !== null)
    .sort((a, b) => {
      if (a.visibleSince !== b.visibleSince) {
        return a.visibleSince - b.visibleSince;
      }
      return a.y - b.y;
    });

  if (active.length === 0) {
    state.activeTargetId = null;
    return;
  }

  if (state.activeTargetId === null) {
    state.activeTargetId = active[0].id;
    return;
  }

  const currentIndex = active.findIndex((item) => item.id === state.activeTargetId);
  const nextIndex = currentIndex === -1 ? 0 : (currentIndex + 1) % active.length;
  state.activeTargetId = active[nextIndex].id;
}

function nudgeTarget(direction) {
  const target = getTarget();
  if (!target) {
    return;
  }

  target.x += direction * HORIZONTAL_NUDGE;
  target.highlight = Math.max(target.highlight, 0.55);
  clampItemX(target);
}

function openFreezeModal() {
  if (!state.freeze) {
    return;
  }
  freezeModal.classList.remove("hidden");
  freezeModal.setAttribute("aria-hidden", "false");
}

function closeFreezeModal() {
  freezeModal.classList.add("hidden");
  freezeModal.setAttribute("aria-hidden", "true");
}

function toggleFreeze(forceValue) {
  state.freeze = typeof forceValue === "boolean" ? forceValue : !state.freeze;
  if (state.freeze) {
    openFreezeModal();
  } else {
    closeFreezeModal();
  }
}

function applyMistake(item) {
  item.mistakeFlash = 1;
  item.highlight = 0.9;
}

function completeItem(item) {
  item.settled = true;
  item.highlight = 1.2;
  item.fallSpeed *= 0.12;
  state.activeTargetId = null;
}

function handleTyping(event) {
  if (state.freeze || state.exited || !isPrintableKey(event)) {
    return;
  }

  const target = getTarget();
  if (!target) {
    return;
  }

  if (state.activeTargetId === null) {
    state.activeTargetId = target.id;
  }

  const normalized = normalizeKey(event);

  if (normalized === "Backspace") {
    event.preventDefault();
    target.typed = target.typed.slice(0, -1);
    target.highlight = 0.3;
    return;
  }

  const expected = target.text[target.typed.length];
  const actual = normalized === "\n" ? "\n" : normalized;
  const match = actual === expected;

  if (match) {
    event.preventDefault();
    target.typed += actual;
    target.highlight = 0.75;
    if (target.typed === target.text) {
      completeItem(target);
    }
    return;
  }

  event.preventDefault();
  applyMistake(target);
}

function drawBackground() {
  drawBackgroundToContext(ctx, canvas.width, canvas.height);
}

function drawBackgroundToContext(targetCtx, width, height) {
  targetCtx.clearRect(0, 0, width, height);
  targetCtx.fillStyle = "#ffffff";
  targetCtx.fillRect(0, 0, width, height);
}

function drawItem(item) {
  drawItemToContext(ctx, item, { monochrome: false });
}

function drawItemToContext(targetCtx, item, options = {}) {
  const { monochrome = false } = options;
  const typedLength = item.typed.length;
  const remainingText = item.text.slice(typedLength);
  const typedText = item.text.slice(0, typedLength);
  const angle = (item.baseAngle + item.angleOffset) * (Math.PI / 180);

  targetCtx.save();
  targetCtx.translate(item.x, item.y);
  targetCtx.rotate(angle);
  targetCtx.textBaseline = "middle";
  targetCtx.textAlign = "left";
  targetCtx.font = `${item.weight} ${item.fontSize}px "Avenir Next", "Helvetica Neue", "Arial Nova", sans-serif`;
  const isTarget = item.id === state.activeTargetId;

  if (item.mistakeFlash > 0.01) {
    targetCtx.save();
    targetCtx.globalAlpha = item.mistakeFlash * 0.28;
    targetCtx.fillStyle = "#a1301d";
    targetCtx.fillRect(-32, -item.fontSize * 0.65, item.widthHint + 72, item.fontSize * 1.2);
    targetCtx.restore();
  }

  const ghostOffset = item.mistakeFlash * 20;
  if (ghostOffset > 0.5) {
    targetCtx.save();
    targetCtx.fillStyle = "rgba(161, 48, 29, 0.26)";
    targetCtx.fillText(item.text, ghostOffset, 6);
    targetCtx.restore();
  }

  if (isTarget && !item.settled) {
    targetCtx.save();
    targetCtx.fillStyle = "rgba(161, 48, 29, 0.08)";
    targetCtx.fillRect(-22, -item.fontSize * 0.9, item.widthHint + 48, item.fontSize * 1.55);
    targetCtx.strokeStyle = "rgba(161, 48, 29, 0.7)";
    targetCtx.lineWidth = 2;
    targetCtx.strokeRect(-22, -item.fontSize * 0.9, item.widthHint + 48, item.fontSize * 1.55);
    targetCtx.restore();
  }

  targetCtx.fillStyle = monochrome ? "#111111" : item.color;
  targetCtx.fillText(item.text, 0, 0);

  if (typedText) {
    targetCtx.fillStyle = item.settled ? "rgba(255, 248, 239, 0.18)" : "rgba(255, 247, 239, 0.95)";
    targetCtx.fillText(typedText, 0, 0);
  }

  if (remainingText) {
    const typedWidth = targetCtx.measureText(typedText).width;
    targetCtx.fillStyle = item.settled ? "rgba(17, 17, 17, 0.88)" : "rgba(17, 17, 17, 0.42)";
    targetCtx.fillText(remainingText, typedWidth, 0);
  }

  if (item.settled) {
    targetCtx.save();
    targetCtx.globalAlpha = 0.24;
    targetCtx.fillStyle = "rgba(255, 248, 239, 0.12)";
    targetCtx.fillRect(-14, -item.fontSize * 0.72, item.widthHint + 28, item.fontSize * 1.18);
    targetCtx.restore();
  }

  if (item.highlight > 0.01) {
    targetCtx.strokeStyle = item.settled
      ? `rgba(17, 17, 17, ${Math.min(0.4, item.highlight * 0.35)})`
      : `rgba(255, 255, 255, ${Math.min(0.9, item.highlight)})`;
    targetCtx.lineWidth = Math.max(2, item.fontSize * 0.04);
    targetCtx.strokeText(item.text, 0, 0);
  }

  targetCtx.restore();
}

function updateItems(deltaSeconds) {
  for (const item of state.items) {
    if (!item.settled) {
      item.y += item.fallSpeed * deltaSeconds;
      item.x += Math.sin((item.y + item.id * 30) * 0.01) * item.drift * deltaSeconds;
      clampItemX(item);
      if (item.visibleSince === null && item.y >= REVEAL_LINE_Y) {
        item.visibleSince = performance.now();
      }
    }

    item.highlight *= 0.95;
    item.mistakeFlash *= 0.92;
  }

  state.items = state.items.filter((item) => {
    const bounds = getItemBounds(item);
    const stillVisible = item.y - bounds.height / 2 < canvas.height + 120;
    if (!stillVisible && state.activeTargetId === item.id) {
      state.activeTargetId = null;
    }
    return stillVisible;
  });

  if (state.activeTargetId === null || !state.items.some((item) => item.id === state.activeTargetId && !item.settled)) {
    const target = getTarget();
    state.activeTargetId = target ? target.id : null;
  }
}

function renderOverlay() {
  const target = getTarget();

  ctx.save();
  ctx.fillStyle = "rgba(255, 251, 242, 0.94)";
  ctx.fillRect(22, 20, canvas.width - 44, 74);
  ctx.strokeStyle = "rgba(17, 17, 17, 0.12)";
  ctx.strokeRect(22, 20, canvas.width - 44, 74);

  ctx.fillStyle = "rgba(161, 48, 29, 0.92)";
  ctx.font = `700 13px "Avenir Next", "Helvetica Neue", "Arial Nova", sans-serif`;
  ctx.fillText("CURRENT TARGET", 36, 44);

  ctx.fillStyle = "rgba(17, 17, 17, 0.92)";
  ctx.font = `700 28px "Avenir Next", "Helvetica Neue", "Arial Nova", sans-serif`;
  ctx.fillText(target ? target.text : "waiting for entry...", 36, 77);

  ctx.font = `400 15px "Avenir Next", "Helvetica Neue", "Arial Nova", sans-serif`;
  ctx.fillStyle = "rgba(17, 17, 17, 0.55)";
  ctx.fillText("Type to resolve. Tab changes target. Arrows move it. Esc freezes.", 30, canvas.height - 18);
  ctx.strokeStyle = "rgba(161, 48, 29, 0.24)";
  ctx.setLineDash([8, 10]);
  ctx.beginPath();
  ctx.moveTo(0, REVEAL_LINE_Y);
  ctx.lineTo(canvas.width, REVEAL_LINE_Y);
  ctx.stroke();
  ctx.setLineDash([]);

  if (state.freeze) {
    ctx.fillStyle = "rgba(161, 48, 29, 0.92)";
    ctx.font = `700 18px "Avenir Next", "Helvetica Neue", "Arial Nova", sans-serif`;
    ctx.fillText("FROZEN", canvas.width - 122, 38);
  }

  ctx.restore();
}

function frame(timestamp) {
  if (!state.lastTimestamp) {
    state.lastTimestamp = timestamp;
  }

  const deltaSeconds = Math.min(0.033, (timestamp - state.lastTimestamp) / 1000);
  state.lastTimestamp = timestamp;

  if (!state.freeze && !state.exited) {
    state.spawnClock += deltaSeconds;
    state.limitClock += deltaSeconds;
    const activeCount = getActiveItemCount();

    if (state.limitClock > state.nextLimitShift) {
      rerollActiveLimit();
      state.limitClock = 0;
    }

    if (state.spawnClock > state.nextSpawnDelay && activeCount < state.activeLimit) {
      spawnItem();
      state.spawnClock = 0;
      rerollSpawnDelay(getActiveItemCount());
    }
    updateItems(deltaSeconds);
    computeMetrics();
  }

  drawBackground();
  for (const item of state.items) {
    drawItem(item);
  }
  renderOverlay();

  requestAnimationFrame(frame);
}

function savePNG() {
  const exportCanvas = document.createElement("canvas");
  exportCanvas.width = canvas.width;
  exportCanvas.height = canvas.height;
  const exportCtx = exportCanvas.getContext("2d");

  drawBackgroundToContext(exportCtx, exportCanvas.width, exportCanvas.height);
  for (const item of state.items.filter((entry) => entry.settled)) {
    drawItemToContext(exportCtx, item, { monochrome: true });
  }

  const link = document.createElement("a");
  const timestamp = new Date()
    .toISOString()
    .replace(/[:]/g, "-")
    .replace(/\..+/, "");

  link.download = `typetetris-${timestamp}.png`;
  link.href = exportCanvas.toDataURL("image/png");
  link.click();
  state.captures += 1;
  computeMetrics();
}

function exitSession() {
  state.exited = true;
  toggleFreeze(true);
  state.items = [];
  drawBackground();
  ctx.save();
  ctx.fillStyle = "#111111";
  ctx.font = `700 52px "Avenir Next", "Helvetica Neue", "Arial Nova", sans-serif`;
  ctx.fillText("Session Ended", 64, canvas.height / 2 - 18);
  ctx.font = `400 22px "Avenir Next", "Helvetica Neue", "Arial Nova", sans-serif`;
  ctx.fillStyle = "rgba(17, 17, 17, 0.68)";
  ctx.fillText("Reload the page to start another typography stream.", 64, canvas.height / 2 + 28);
  ctx.restore();
}

window.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    event.preventDefault();
    toggleFreeze();
    return;
  }

  if (event.key === "Tab") {
    event.preventDefault();
    if (!state.freeze) {
      cycleTarget();
    }
    return;
  }

  if (event.key === "ArrowLeft") {
    event.preventDefault();
    if (!state.freeze) {
      nudgeTarget(-1);
    }
    return;
  }

  if (event.key === "ArrowRight") {
    event.preventDefault();
    if (!state.freeze) {
      nudgeTarget(1);
    }
    return;
  }

  handleTyping(event);
});

resumeButton.addEventListener("click", () => {
  toggleFreeze(false);
});

saveButton.addEventListener("click", () => {
  savePNG();
});

saveExitButton.addEventListener("click", () => {
  savePNG();
  exitSession();
});

exitButton.addEventListener("click", () => {
  exitSession();
});

spawnItem();
rerollActiveLimit();
rerollSpawnDelay(getActiveItemCount());
computeMetrics();
requestAnimationFrame(frame);
