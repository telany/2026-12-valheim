document.querySelectorAll('.atlas').forEach(panel => {
  const viewport = panel.querySelector('.atlas-window');
  const map = viewport.querySelector('img');
  const controls = document.createElement('div');
  controls.className = 'atlas-controls';
  controls.setAttribute('role', 'group');
  controls.setAttribute('aria-label', 'Kartenzoom');
  controls.innerHTML = '<button aria-label="Verkleinern">−</button><button aria-label="Gesamte Karte anzeigen">100 %</button><button aria-label="Vergrößern">+</button>';
  panel.querySelector('.atlas-bar').append(controls);
  const [minus, reset, plus] = controls.children;
  const levels = [1, 1.5, 2, 3, 4, 6, 8];
  let step = 0, x = 0, y = 0, drag;
  function draw() {
    const zoom = levels[step];
    const limit = (value, size) => {
      const bound = (zoom - 1) * size / 2;
      return Math.max(-bound, Math.min(value, bound));
    };
    x = limit(x, viewport.clientWidth);
    y = limit(y, viewport.clientHeight);
    map.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + zoom + ')';
    viewport.toggleAttribute('data-zoomed', step > 0);
    minus.disabled = reset.disabled = !step;
    plus.disabled = step === levels.length - 1;
    reset.textContent = Math.round(100 * zoom) + ' %';
  }
  function change(next) {
    const ratio = levels[next] / levels[step];
    x *= ratio;
    y *= ratio;
    step = next;
    draw();
  }
  plus.onclick = () => change(step + 1);
  minus.onclick = () => change(step - 1);
  reset.onclick = () => change(0);
  viewport.tabIndex = 0;
  viewport.setAttribute('role', 'group');
  viewport.setAttribute('aria-label', 'Mit Plus und Minus zoomen, mit Pfeiltasten bewegen, mit 0 zurücksetzen');
  viewport.onkeydown = e => {
    const moves = { ArrowLeft: [56, 0], ArrowRight: [-56, 0], ArrowUp: [0, 56], ArrowDown: [0, -56] };
    if (e.key === '+') plus.click();
    else if (e.key === '-') minus.click();
    else if (e.key === '0') reset.click();
    else if (step && moves[e.key]) {
      x += moves[e.key][0];
      y += moves[e.key][1];
      draw();
    } else return;
    e.preventDefault();
  };
  viewport.onpointerdown = e => {
    if (!step || !e.isPrimary || e.button !== 0) return;
    drag = [e.clientX - x, e.clientY - y];
    viewport.setPointerCapture(e.pointerId);
  };
  viewport.onpointermove = e => {
    if (!drag || !viewport.hasPointerCapture(e.pointerId)) return;
    x = e.clientX - drag[0];
    y = e.clientY - drag[1];
    draw();
  };
  viewport.onlostpointercapture = () => { drag = null; };
  new ResizeObserver(draw).observe(viewport);
  draw();
});
