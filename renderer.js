(() => {
  'use strict';

  const screen = document.querySelector('#screen');
  const stage = document.querySelector('#stage');
  const consolePanel = document.querySelector('#console');
  const context = screen.getContext('2d');
  if (!context) return;

  const modes = Array.from(document.querySelectorAll('.mode'));
  const pauseButton = document.querySelector('#pause');
  const fullscreenButton = document.querySelector('#fullscreen');
  const status = document.querySelector('#status');
  const objectName = document.querySelector('#object-name');
  const gridSize = document.querySelector('#grid-size');
  const clock = document.querySelector('#clock');
  const signalLine = document.querySelector('#signal-line');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const glyphs = '.:-=+*#%@';
  const palette = ['#774527', '#9b5030', '#b85b30', '#db7338', '#f58d42', '#ffab5b', '#ffc077', '#ffcf9b', '#fff3d3'];
  const { tau, pointStride, buildShape } = Geometry;
  const backgroundBits = '00110101:+·';
  const fieldPoints = Array.from({ length: 28 }, (_, index) => {
    const seed = (Math.sin((index + 1) * 78.233) * 43758.5453) % 1;
    return Math.abs(seed);
  });

  const descriptions = [
    ['TORUS', 'ASCII-изображение тора'],
    ['SPHERE', 'ASCII-изображение сферы'],
    ['WAVE', 'ASCII-изображение волны']
  ];
  const initialPitch = [-.51, -.16, -.72];
  const initialRoll = [-.32, -.16, -.34];
  let activeMode = 0;
  let paused = reducedMotion.matches;
  let time = 0;
  let previousTimestamp = null;
  let nextFrame = null;
  let lastReadout = '';
  let drag = null;
  let userPitch = 0;
  let userYaw = 0;
  let pitch = initialPitch[0];
  let roll = initialRoll[0];
  let horizontalScale = .238;
  let transition = 1;
  let geometryChanged = false;
  let width = 0;
  let height = 0;
  let columns = 0;
  let rows = 0;
  let cellWidth = 0;
  let cellHeight = 0;
  let left = 0;
  let top = 0;
  let depth;
  let marks;

  const shapes = descriptions.map((_, index) => buildShape(index));
  const source = shapes[0].slice();
  const visibleShape = shapes[0].slice();

  function updateGeometry(delta) {
    const target = shapes[activeMode];
    transition = Math.min(1, transition + delta * 1.75);
    const mix = transition * transition * (3 - 2 * transition);
    const blend = paused ? 1 : Math.min(1, delta * 7);
    const targetScale = activeMode === 2 ? .205 : .238;
    pitch += (initialPitch[activeMode] - pitch) * blend;
    roll += (initialRoll[activeMode] - roll) * blend;
    horizontalScale += (targetScale - horizontalScale) * blend;
    if (transition === 1 && activeMode !== 2) {
      if (geometryChanged) visibleShape.set(target);
      geometryChanged = false;
      return;
    }
    for (let index = 0; index < target.length; index += pointStride) {
      for (let axis = 0; axis < pointStride; axis++) {
        visibleShape[index + axis] = source[index + axis] + (target[index + axis] - source[index + axis]) * mix;
      }
      if (activeMode !== 2) continue;
      const x = target[index];
      const y = target[index + 1];
      const radial = Math.hypot(x * .88, y);
      const phase = radial * 5.7 - time * 3.4;
      const ridge = Math.sin(x * 3.1 + y * 2 - time * 2);
      const slope = 1.84 * Math.cos(phase) / Math.max(.22, radial);
      visibleShape[index + 2] += mix * (.38 * Math.sin(phase) + .12 * ridge);
      visibleShape[index + 3] -= mix * (slope * x * .78 + .32 * Math.cos(x * 3.1 + y * 2 - time * 2));
      visibleShape[index + 4] -= mix * slope * y;
    }
  }

  function resize() {
    const bounds = stage.getBoundingClientRect();
    width = bounds.width;
    height = bounds.height;
    if (width < 1 || height < 1) return;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    screen.width = Math.round(width * ratio);
    screen.height = Math.round(height * ratio);
    context.setTransform(screen.width / width, 0, 0, screen.height / height, 0, 0);
    const fontSize = Math.max(7, Math.min(14, Math.min(width * .017, height * .022)));
    context.font = `${fontSize}px ${getComputedStyle(document.body).fontFamily}`;
    context.textBaseline = 'middle';
    context.textAlign = 'center';
    cellWidth = context.measureText('@').width * 1.05;
    cellHeight = fontSize * 1.01;
    columns = Math.floor(width / cellWidth);
    rows = Math.floor(height / cellHeight);
    left = (width - columns * cellWidth) / 2;
    top = (height - rows * cellHeight) / 2;
    depth = new Float32Array(columns * rows);
    marks = new Int8Array(columns * rows);
    gridSize.textContent = `${columns} × ${rows}`;
    draw();
  }

  function drawField() {
    context.save();
    const centerX = width / 2;
    const centerY = height / 2;
    const guideRadius = Math.min(width * .45, height * .40);
    context.strokeStyle = '#53301b';
    context.lineWidth = 1;
    context.globalAlpha = .35;
    context.setLineDash([2, 7]);
    for (const size of [.75, 1.07]) {
      context.beginPath();
      context.arc(centerX, centerY, guideRadius * size, 0, tau);
      context.stroke();
    }
    context.beginPath();
    context.moveTo(Math.max(33, centerX - guideRadius * 1.65), centerY);
    context.lineTo(Math.min(width - 33, centerX + guideRadius * 1.65), centerY);
    context.moveTo(centerX, centerY - guideRadius * 1.12);
    context.lineTo(centerX, centerY + guideRadius * 1.12);
    context.stroke();
    context.setLineDash([]);
    const scanY = 49 + ((time * 38 + height * .57) % Math.max(1, height - 98));
    const line = context.createLinearGradient(width * .10, 0, width * .90, 0);
    line.addColorStop(0, '#ff8e3900');
    line.addColorStop(.5, '#ff8e39');
    line.addColorStop(1, '#ff8e3900');
    context.globalAlpha = .14;
    context.strokeStyle = line;
    context.beginPath();
    context.moveTo(width * .1, scanY);
    context.lineTo(width * .9, scanY);
    context.stroke();

    context.fillStyle = '#d27d46';
    for (let index = 0; index < fieldPoints.length; index++) {
      const x = fieldPoints[index];
      if (x > .26 && x < .74) continue;
      const track = Math.max(1, rows - 13);
      const head = Math.floor((fieldPoints[(index + 9) % fieldPoints.length] * track + time * (2 + index % 4)) % track);
      const column = Math.round(3 + x * (columns - 7));
      for (let step = 0; step < 6; step++) {
        const row = (head - step + track) % track + 6;
        const offset = (index * 3 + row + Math.floor(time * 3)) % backgroundBits.length;
        context.globalAlpha = .22 * (1 - step / 6);
        context.fillText(backgroundBits[offset], left + (column + .5) * cellWidth, top + (row + .5) * cellHeight);
      }
    }
    context.restore();
  }

  function projectShape() {
    depth.fill(-Infinity);
    marks.fill(-1);
    const orbit = activeMode === 0 ? .78 * Math.sin(time * .57 + .55) : activeMode === 1 ? time * .48 : .24 * Math.sin(time * .76);
    const ax = pitch + userPitch + .12 * Math.sin(time * .84);
    const ay = userYaw + orbit;
    const az = roll + .08 * Math.sin(time * .48);
    const cx = Math.cos(ax), sx = Math.sin(ax);
    const cy = Math.cos(ay), sy = Math.sin(ay);
    const cz = Math.cos(az), sz = Math.sin(az);
    const scale = Math.min(width * horizontalScale, height * .24);
    // Rotate points and normals by the same matrix before perspective projection.
    const m00 = cz * cy, m01 = cz * sy * sx - sz * cx, m02 = cz * sy * cx + sz * sx;
    const m10 = sz * cy, m11 = sz * sy * sx + cz * cx, m12 = sz * sy * cx - cz * sx;
    const m20 = -sy, m21 = cy * sx, m22 = cy * cx;
    const scanCenter = Math.sin(time * 1.2) * 1.6;
    const lightX = -.47, lightY = .46, lightZ = .75;

    for (let index = 0; index < visibleShape.length; index += pointStride) {
      const x = visibleShape[index], y = visibleShape[index + 1], z = visibleShape[index + 2];
      const viewDepth = m20 * x + m21 * y + m22 * z;
      const perspective = scale * 5.8 / (5.8 - viewDepth);
      const column = Math.floor(((m00 * x + m01 * y + m02 * z) * perspective + width / 2 - left) / cellWidth);
      const row = Math.floor((height / 2 - (m10 * x + m11 * y + m12 * z) * perspective - top) / cellHeight);
      if (column < 0 || column >= columns || row < 0 || row >= rows) continue;
      const cell = row * columns + column;
      if (depth[cell] >= viewDepth) continue;
      depth[cell] = viewDepth;
      const nx = visibleShape[index + 3], ny = visibleShape[index + 4], nz = visibleShape[index + 5];
      const normalLength = Math.hypot(nx, ny, nz) || 1;
      const light = (
        (m00 * nx + m01 * ny + m02 * nz) * lightX +
        (m10 * nx + m11 * ny + m12 * nz) * lightY +
        (m20 * nx + m21 * ny + m22 * nz) * lightZ
      ) / normalLength;
      const texture = Math.sin(x * 19 + y * 13 + z * 11 + time * 2.4);
      const scan = Math.max(0, 1 - Math.abs(y - scanCenter) * 5);
      let luminosity = .11 + Math.max(0, light) * .82 + .055 * viewDepth + .065 * texture + .075 * scan;
      if (activeMode === 1) {
        const meridian = Math.abs(Math.sin(10 * Math.atan2(z, x)));
        const parallel = Math.abs(Math.sin(12 * Math.acos(Math.max(-1, Math.min(1, y / 1.43)))));
        const gridLine = Math.max(0, 1 - 4 * Math.min(meridian, parallel));
        luminosity += .16 * gridLine * transition;
      }
      marks[cell] = Math.max(0, Math.min(glyphs.length - 1, Math.floor(luminosity * glyphs.length)));
    }
  }

  function draw() {
    if (!marks) return;
    context.clearRect(0, 0, width, height);
    drawField();
    projectShape();
    let lastMark = -1;
    for (let row = 0; row < rows; row++) {
      const y = top + (row + .5) * cellHeight;
      for (let column = 0; column < columns; column++) {
        const mark = marks[row * columns + column];
        if (mark < 0) continue;
        if (mark !== lastMark) {
          context.fillStyle = palette[mark];
          lastMark = mark;
        }
        context.fillText(glyphs[mark], left + (column + .5) * cellWidth, y);
      }
    }
    updateReadouts();
  }

  function updateReadouts() {
    const minutes = String(Math.floor(time / 60)).padStart(2, '0');
    const seconds = (Math.floor((time % 60) * 10) / 10).toFixed(1).padStart(4, '0');
    const readout = `${minutes}:${seconds}`;
    if (lastReadout === readout) return;
    lastReadout = readout;
    clock.textContent = readout;
    let path = '';
    for (let x = 0; x <= 86; x += 2) {
      const envelope = .28 + .72 * Math.sin(Math.PI * x / 86) ** 2;
      const y = 10.5 + envelope * (5.6 * Math.sin(x * .24 - time * 5) + 2.2 * Math.sin(x * .73 + time * 7));
      path += `${x === 0 ? 'M' : 'L'}${x} ${y.toFixed(1)}`;
    }
    signalLine.setAttribute('d', path);
  }

  function run(timestamp) {
    nextFrame = null;
    if (paused || document.hidden) {
      previousTimestamp = null;
      return;
    }
    const elapsed = previousTimestamp === null ? 0 : timestamp - previousTimestamp;
    if (elapsed >= 1000 / 61 || previousTimestamp === null) {
      previousTimestamp = timestamp;
      const delta = Math.min(.08, elapsed / 1000);
      time += delta;
      updateGeometry(delta);
      draw();
    }
    schedule();
  }

  function schedule() {
    if (!paused && !document.hidden && nextFrame === null) nextFrame = requestAnimationFrame(run);
  }

  function setPaused(value) {
    paused = value;
    previousTimestamp = null;
    if (paused && nextFrame !== null) {
      cancelAnimationFrame(nextFrame);
      nextFrame = null;
    }
    status.dataset.paused = String(paused);
    status.textContent = paused ? 'Сигнал на паузе' : 'Сигнал активен';
    const label = paused ? 'Продолжить анимацию' : 'Приостановить анимацию';
    pauseButton.setAttribute('aria-label', label);
    pauseButton.title = label;
    document.querySelector('#pause-label').textContent = paused ? 'Продолжить' : 'Пауза';
    document.querySelector('#pause-icon').setAttribute('d', paused ? 'M5 3l7 5-7 5z' : 'M5.5 3v10m5-10v10');
    schedule();
  }

  function setMode(index) {
    if (index === activeMode) return;
    source.set(visibleShape);
    activeMode = index;
    geometryChanged = true;
    transition = paused ? 1 : 0;
    modes.forEach((button, mode) => button.setAttribute('aria-pressed', String(mode === index)));
    objectName.textContent = descriptions[index][0];
    screen.setAttribute('aria-label', `${descriptions[index][1]}. В фокусе используйте клавиши со стрелками для поворота.`);
    if (paused) {
      updateGeometry(0);
      draw();
    }
  }

  function rotate(dx, dy) {
    userYaw = (userYaw + dx * .013) % tau;
    userPitch = (userPitch + dy * .013) % tau;
    if (paused) draw();
  }

  modes.forEach((button, index) => button.addEventListener('click', () => setMode(index)));
  pauseButton.addEventListener('click', () => setPaused(!paused));
  reducedMotion.addEventListener('change', event => setPaused(event.matches));
  document.addEventListener('visibilitychange', () => {
    previousTimestamp = null;
    schedule();
  });
  document.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
    if (event.target.closest?.('input, textarea, select, [contenteditable]')) return;
    if (event.code === 'Space' && !event.target.closest?.('button')) {
      event.preventDefault();
      if (!event.repeat) setPaused(!paused);
    } else if (['1', '2', '3'].includes(event.key)) {
      setMode(Number(event.key) - 1);
    }
  });
  screen.addEventListener('keydown', event => {
    const directions = { ArrowLeft: [-8, 0], ArrowRight: [8, 0], ArrowUp: [0, -8], ArrowDown: [0, 8] };
    if (!Object.hasOwn(directions, event.key)) return;
    event.preventDefault();
    rotate(...directions[event.key]);
  });
  screen.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
    screen.setPointerCapture(event.pointerId);
  });
  screen.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    rotate(event.clientX - drag.x, event.clientY - drag.y);
    drag.x = event.clientX;
    drag.y = event.clientY;
  });
  screen.addEventListener('lostpointercapture', () => { drag = null; });

  if (document.fullscreenEnabled && consolePanel.requestFullscreen) {
    fullscreenButton.hidden = false;
    fullscreenButton.addEventListener('click', async () => {
      try {
        if (document.fullscreenElement === consolePanel) await document.exitFullscreen();
        else await consolePanel.requestFullscreen();
      } catch (error) {
        fullscreenButton.title = 'Браузер не разрешил полноэкранный режим';
      }
    });
    document.addEventListener('fullscreenchange', () => {
      const expanded = document.fullscreenElement === consolePanel;
      const label = expanded ? 'Выйти из полноэкранного режима' : 'Открыть на весь экран';
      fullscreenButton.title = label;
      fullscreenButton.setAttribute('aria-label', label);
      document.querySelector('#fullscreen-icon').setAttribute('d', expanded ? 'M2 6h4V2m4 0v4h4m0 4h-4v4m-4 0v-4H2' : 'M2 6V2h4m4 0h4v4m0 4v4h-4m-4 0H2v-4');
    });
  }

  new ResizeObserver(resize).observe(stage);
  resize();
  setPaused(paused);
})();
