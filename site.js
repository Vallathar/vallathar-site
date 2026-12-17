const header = document.querySelector('.header');
const menuButton = document.querySelector('.menu-toggle');
const nav = document.querySelector('#nav');
const navLinks = [...nav.querySelectorAll('a')];
const sections = navLinks.map(link => document.querySelector(link.hash));
const steps = [...document.querySelectorAll('.step')];
const diagram = document.querySelector('.method-art');
const caption = diagram.querySelector('.stage-caption');
const hero = document.querySelector('.hero');
const method = document.querySelector('.method');
const progressBars = [...document.querySelectorAll('.method-progress span')];
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const mobile = matchMedia('(max-width: 710px)');

function isPlainClick(event) {
  return event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}

function setMenu(open) {
  menuButton.setAttribute('aria-expanded', String(open));
  menuButton.textContent = open ? 'Fechar' : 'Menu';
  nav.classList.toggle('open', open);
}

header.classList.add('menu-ready');
menuButton.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
nav.addEventListener('click', event => {
  const link = event.target.closest('a');
  if (!link || !mobile.matches || !isPlainClick(event)) return;
  setMenu(false);
  if (lenis) return;
  const destination = document.querySelector(link.hash);
  destination.setAttribute('tabindex', '-1');
  destination.focus({ preventScroll: true });
});
header.addEventListener('keydown', event => {
  if (event.key === 'Escape' && nav.classList.contains('open')) {
    setMenu(false);
    menuButton.focus();
  }
});
mobile.addEventListener('change', () => setMenu(false));

let activeSection = -1;
let activeStep = 0;
let scheduled = false;

function updateScroll() {
  scheduled = false;
  const viewport = window.innerHeight;
  const maxScroll = document.documentElement.scrollHeight - viewport;
  const sectionLine = Math.max(header.offsetHeight + 8, viewport * .28);
  const stepLine = mobile.matches && !reducedMotion.matches
    ? diagram.getBoundingClientRect().bottom + 90
    : viewport * .52;
  const candidateSection = sections.findLastIndex(section => section.getBoundingClientRect().top <= sectionLine);
  let candidateStep;
  if (method.classList.contains('is-pinned')) {
    // A seção fica parada na tela; o quanto se rolou dentro dela escolhe o passo.
    const run = method.offsetHeight - (viewport - header.offsetHeight);
    const progress = run > 0
      ? Math.min(1, Math.max(0, (header.offsetHeight - method.getBoundingClientRect().top) / run))
      : 0;
    candidateStep = Math.min(steps.length - 1, Math.floor(progress * steps.length));
    progressBars.forEach((bar, index) =>
      bar.style.setProperty('--fill', Math.min(1, Math.max(0, progress * steps.length - index))));
  } else {
    candidateStep = steps.findLastIndex(step => step.getBoundingClientRect().top <= stepLine);
  }

  const nextSection = Math.max(0, candidateSection);
  const nextStep = Math.max(0, candidateStep);
  if (nextSection !== activeSection) {
    navLinks.forEach((link, index) => {
      if (index === nextSection) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
    activeSection = nextSection;
  }

  if (nextStep !== activeStep) {
    steps[activeStep].classList.remove('is-active');
    steps[nextStep].classList.add('is-active');
    diagram.dataset.active = nextStep;
    caption.textContent = steps[nextStep].dataset.caption;
    activeStep = nextStep;
    placeSteps();
  }

  header.style.setProperty('--reading', maxScroll > 0 ? Math.min(1, scrollY / maxScroll) : 0);
}

// Rolagem com inércia: rodinha e touchpad deslizam; no toque fica a rolagem nativa.
let lenis = null;
let lenisFrame = 0;

function setSmoothScroll() {
  const wanted = Boolean(window.Lenis) && !reducedMotion.matches;
  if (wanted && !lenis) {
    lenis = new Lenis({ lerp: .09, wheelMultiplier: .95, smoothWheel: true });
    const tick = time => {
      lenis?.raf(time);
      lenisFrame = requestAnimationFrame(tick);
    };
    lenisFrame = requestAnimationFrame(tick);
    if (document.body.classList.contains('site-dark')) lenis.stop();
  } else if (!wanted && lenis) {
    cancelAnimationFrame(lenisFrame);
    lenis.destroy();
    lenis = null;
  }
}

// Links do menu deslizam até a seção e desaceleram ao chegar.
document.addEventListener('click', event => {
  if (!lenis || event.defaultPrevented || !isPlainClick(event)) return;
  const link = event.target.closest('a[href^="#"]');
  const hash = link?.getAttribute('href');
  const destination = hash && hash.length > 1 && document.getElementById(hash.slice(1));
  if (!destination) return;
  event.preventDefault();
  if (location.hash !== hash) history.pushState(null, '', hash);
  if (!destination.hasAttribute('tabindex')) destination.setAttribute('tabindex', '-1');
  destination.focus({ preventScroll: true });
  lenis.scrollTo(destination, { duration: 1.2, easing: t => Math.min(1, 1.001 - Math.pow(2, -10 * t)) });
});

setSmoothScroll();
reducedMotion.addEventListener('change', setSmoothScroll);

function placeSteps() {
  steps.forEach((step, index) => {
    step.dataset.pos = index < activeStep ? 'before' : index === activeStep ? 'active' : 'after';
  });
}

function setPinned() {
  // Só fixa quando a tela tem altura para isso e a pessoa não pediu menos movimento.
  method.classList.toggle('is-pinned', !reducedMotion.matches && innerHeight >= 540);
  placeSteps();
}

function scheduleUpdate() {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(updateScroll);
}

addEventListener('scroll', scheduleUpdate, { passive: true });
addEventListener('resize', () => { setPinned(); scheduleUpdate(); });
reducedMotion.addEventListener('change', () => { setPinned(); scheduleUpdate(); });
setPinned();
document.fonts.ready.then(scheduleUpdate);
scheduleUpdate();

if ('IntersectionObserver' in window) {
  const reveal = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      reveal.unobserve(entry.target);
      if (reducedMotion.matches) continue;
      entry.target.animate(
        [{ clipPath: 'inset(0 0 80% 0)', opacity: .45, transform: 'translateY(16px)' },
         { clipPath: 'inset(0 0 -10% 0)', opacity: 1, transform: 'translateY(0)' }],
        { duration: 740, easing: 'cubic-bezier(.16,1,.3,1)' }
      );
    }
  }, { threshold: .35 });
  document.querySelectorAll('[data-reveal]').forEach(element => reveal.observe(element));
}

const lamp = document.querySelector('.lamp-switch');
const cord = lamp.querySelector('.lamp-streamer path');
const lampScene = lamp.closest('.lamp-scene');
const instruction = lamp.querySelector('.lamp-instruction');
const roomContent = document.querySelectorAll(
  '.skip, .header, .hero-copy, .scroll-link, main > :not(.hero), .footer, .whatsapp-float'
);
roomContent.forEach(element => element.setAttribute('data-room-content', ''));
const AudioEngine = window.AudioContext ?? window.webkitAudioContext;
let audio;
let pointer = null;
let suppressPointerClick = false;
let cordLength = 0;
let cordX = 0;
let cordY = 0;
let springFrame = 0;

let noiseBuffer;

function noiseFor(context) {
  if (noiseBuffer?.sampleRate === context.sampleRate) return noiseBuffer;
  noiseBuffer = context.createBuffer(1, Math.floor(context.sampleRate * .3), context.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return noiseBuffer;
}

function noiseHit(context, out, start, { duration, frequency, q, gain }) {
  const source = context.createBufferSource();
  source.buffer = noiseFor(context);
  const filter = context.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = frequency;
  filter.Q.value = q;
  const envelope = context.createGain();
  envelope.gain.setValueAtTime(gain, start);
  envelope.gain.exponentialRampToValueAtTime(.0001, start + duration);
  source.connect(filter).connect(envelope).connect(out);
  source.start(start, Math.random() * .2);
  source.stop(start + duration + .02);
}

function toneHit(context, out, start, { from, to = from, duration, gain }) {
  const tone = context.createOscillator();
  tone.frequency.setValueAtTime(from, start);
  tone.frequency.exponentialRampToValueAtTime(to, start + duration);
  const envelope = context.createGain();
  envelope.gain.setValueAtTime(.0001, start);
  envelope.gain.exponentialRampToValueAtTime(gain, start + .002);
  envelope.gain.exponentialRampToValueAtTime(.0001, start + duration);
  tone.connect(envelope).connect(out);
  tone.start(start);
  tone.stop(start + duration + .02);
}

// Som gravado da cordinha: o arquivo tem o puxão e a soltura, um depois do outro.
const SWITCH_PARTS = { pull: [.015, .27], release: [.27, .45], full: [.015, .45] };
const switchBytes = fetch('assets/cordinha.mp3')
  .then(response => (response.ok ? response.arrayBuffer() : null))
  .catch(() => null);
let switchSample;

async function loadSwitchSample() {
  if (switchSample !== undefined) return switchSample;
  const bytes = await switchBytes;
  try {
    switchSample = bytes ? await audio.decodeAudioData(bytes.slice(0)) : null;
  } catch {
    switchSample = null;
  }
  return switchSample;
}

async function warmAudio() {
  if (!AudioEngine) return;
  try {
    audio ??= new AudioEngine();
    if (audio.state !== 'running') await audio.resume();
    await loadSwitchSample();
  } catch {
    // Sem som, a luminária continua funcionando.
  }
}

async function playSwitch(part) {
  if (!AudioEngine) return;
  try {
    await warmAudio();
    const sample = await loadSwitchSample();
    if (!sample) {
      // Arquivo indisponível: usa o som gerado no navegador.
      if (part !== 'release') await playSwitchSound();
      return;
    }
    const [from, to] = SWITCH_PARTS[part];
    const length = to - from;
    const now = audio.currentTime;
    const source = audio.createBufferSource();
    source.buffer = sample;
    const envelope = audio.createGain();
    envelope.gain.setValueAtTime(.4, now);
    envelope.gain.setValueAtTime(.4, now + length - .04);
    envelope.gain.linearRampToValueAtTime(0, now + length);
    source.connect(envelope).connect(audio.destination);
    source.start(now, from, length);
  } catch {
    // Sem som, a luminária continua funcionando.
  }
}

// Interruptor de corrente sintetizado: reserva caso o arquivo não carregue.
async function playSwitchSound() {
  if (!AudioEngine) return;
  try {
    audio ??= new AudioEngine();
    if (audio.state !== 'running') await audio.resume();
    const now = audio.currentTime + .005;
    const vary = .94 + Math.random() * .12;
    const out = audio.createGain();
    out.gain.value = .3;
    out.connect(audio.destination);
    for (let i = 0; i < 3; i++) {
      noiseHit(audio, out, now + i * .012 + Math.random() * .006,
        { duration: .006, frequency: (6500 + Math.random() * 2500) * vary, q: 5, gain: .05 + Math.random() * .04 });
    }
    const snap = now + .04;
    noiseHit(audio, out, snap, { duration: .014, frequency: 3600 * vary, q: 1.4, gain: .55 });
    noiseHit(audio, out, snap, { duration: .045, frequency: 1250 * vary, q: 5, gain: .22 });
    toneHit(audio, out, snap, { from: 2850 * vary, duration: .07, gain: .035 });
    toneHit(audio, out, snap, { from: 170, to: 70, duration: .05, gain: .18 });
    noiseHit(audio, out, snap + .028, { duration: .008, frequency: 5200 * vary, q: 2, gain: .16 });
    for (let i = 0; i < 5; i++) {
      noiseHit(audio, out, snap + .11 + i * .018 + Math.random() * .01,
        { duration: .005, frequency: (5500 + Math.random() * 3500) * vary, q: 6, gain: .03 + Math.random() * .04 });
    }
  } catch {
    // The switch still works if the browser blocks audio.
  }
}

let hintTimer = 0;

function resetLampHint() {
  clearTimeout(hintTimer);
  lamp.classList.remove('show-hint');
  if (document.body.classList.contains('site-dark')) {
    hintTimer = setTimeout(() => lamp.classList.add('show-hint'), 2500);
  }
}

function setRoomLight(lit) {
  document.body.classList.toggle('site-dark', !lit);
  resetLampHint();
  hero.classList.toggle('is-lit', lit);
  roomContent.forEach(element => { element.inert = !lit; });
  lamp.setAttribute('aria-pressed', String(lit));
  if (lit) lenis?.start();
  else lenis?.stop();
  updateDust();
  updateSky();
  instruction.textContent = lit ? 'Puxe para apagar' : 'Puxe para acender';
}

let igniteTimer = 0;

function toggleLamp() {
  const lit = document.body.classList.contains('site-dark');
  setRoomLight(lit);
  if (lit) rememberLit();
  clearTimeout(igniteTimer);
  hero.classList.remove('is-igniting');
  if (lit && !reducedMotion.matches) {
    // Ao acender, a lâmpada pisca esquentando, como uma incandescente.
    void hero.offsetWidth;
    hero.classList.add('is-igniting');
    igniteTimer = setTimeout(() => hero.classList.remove('is-igniting'), 950);
  }
  if (!lit) {
    if (location.hash) {
      const address = new URL(location.href);
      address.hash = '';
      history.replaceState(history.state, '', address);
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
}

function hasSectionLink() {
  return Boolean(location.hash && location.hash !== '#inicio' && document.getElementById(location.hash.slice(1)));
}


function drawCord(x, y) {
  cordX = x;
  cordY = y;
  const end = cordLength + y;
  cord.setAttribute('d', `M0 0 C${x * .18} ${end * .34}, ${x * .65} ${end * .68}, ${x} ${end}`);
  lamp.style.setProperty('--cord-x', x + 'px');
  lamp.style.setProperty('--cord-y', y + 'px');
  lampScene.style.setProperty('--light-x', x * 2 + 'px');
  lampScene.style.setProperty('--light-y', y * .55 + 'px');
}

function measureCord() {
  cordLength = parseFloat(getComputedStyle(lamp).getPropertyValue('--cord'));
  drawCord(cordX, cordY);
}

function relaxCord(speedX = 0, speedY = 0) {
  cancelAnimationFrame(springFrame);
  if (reducedMotion.matches) {
    drawCord(0, 0);
    return;
  }

  // A damped spring preserves the release velocity and settles back to the fixture.
  const started = performance.now();
  const initialX = cordX;
  const initialY = cordY;
  const spring = (position, speed, frequency, damping, time) =>
    Math.exp(-damping * time) * (position * Math.cos(frequency * time)
      + (speed + damping * position) / frequency * Math.sin(frequency * time));

  function returnToRest(now) {
    const time = (now - started) / 1000;
    if (time >= 1.65 || reducedMotion.matches) {
      drawCord(0, 0);
      springFrame = 0;
      return;
    }
    drawCord(spring(initialX, speedX, 12, 3, time), spring(initialY, speedY, 19, 5, time));
    springFrame = requestAnimationFrame(returnToRest);
  }

  springFrame = requestAnimationFrame(returnToRest);
}

const dust = document.querySelector('.lamp-dust');
const dustContext = dust.getContext('2d');
let motes = [];
let dustFrame = 0;
let dustLast = 0;
let heroVisible = true;

function newMote(width, height, anywhere) {
  return {
    x: Math.random() * width,
    y: anywhere ? Math.random() * height : height + 4,
    r: .5 + Math.random() * 1.4,
    vx: (Math.random() - .5) * 6,
    vy: -(3 + Math.random() * 9),
    phase: Math.random() * 6.28,
    twinkle: .6 + Math.random() * 1.4,
    alpha: .25 + Math.random() * .55
  };
}

function sizeDust() {
  if (!dustContext) return;
  const box = dust.getBoundingClientRect();
  const ratio = Math.min(2, devicePixelRatio || 1);
  dust.width = Math.round(box.width * ratio);
  dust.height = Math.round(box.height * ratio);
  dustContext.setTransform(ratio, 0, 0, ratio, 0, 0);
  const count = Math.round(Math.min(70, box.width * box.height / 9000));
  motes = Array.from({ length: count }, () => newMote(box.width, box.height, true));
}

function drawDust(now) {
  const width = dust.clientWidth;
  const height = dust.clientHeight;
  const elapsed = Math.min(.05, (now - (dustLast || now)) / 1000);
  dustLast = now;
  dustContext.clearRect(0, 0, width, height);
  for (const mote of motes) {
    mote.phase += elapsed * mote.twinkle;
    mote.x += (mote.vx + Math.sin(mote.phase) * 4) * elapsed;
    mote.y += mote.vy * elapsed;
    if (mote.y < -4 || mote.x < -4 || mote.x > width + 4) Object.assign(mote, newMote(width, height, false));
    dustContext.fillStyle = `rgba(255,222,176,${mote.alpha * (.55 + .45 * Math.sin(mote.phase * 1.7))})`;
    dustContext.beginPath();
    dustContext.arc(mote.x, mote.y, mote.r, 0, 6.283);
    dustContext.fill();
  }
  dustFrame = requestAnimationFrame(drawDust);
}

function updateDust() {
  if (!dustContext) return;
  const run = hero.classList.contains('is-lit') && heroVisible && !reducedMotion.matches && !document.hidden;
  if (run && !dustFrame) {
    dustLast = 0;
    dustFrame = requestAnimationFrame(drawDust);
  } else if (!run && dustFrame) {
    cancelAnimationFrame(dustFrame);
    dustFrame = 0;
  }
}

sizeDust();
addEventListener('resize', () => requestAnimationFrame(sizeDust));
document.addEventListener('visibilitychange', updateDust);
reducedMotion.addEventListener('change', updateDust);
if ('IntersectionObserver' in window) {
  new IntersectionObserver(([entry]) => {
    heroVisible = entry.isIntersecting;
    updateDust();
  }).observe(hero);
}

// Fundo vivo, alternado: consultoria com estrelas e riscos caindo, projetos com constelação,
// rodapé com faíscas subindo. As seções entre elas ficam lisas.
const sky = document.querySelector('.starfall');
const skyContext = sky.getContext('2d');
const skyZones = [
  { element: document.querySelector('.consulting'), draw: drawFall },
  { element: document.querySelector('.projects'), draw: drawConstellation },
  { element: document.querySelector('.footer'), draw: drawEmbers }
];
const FALL = { x: -.34, y: .94 };
let streaks = [];
let skyStars = [];
let fallStars = [];
let skyLinks = [];
let embers = [];
let skyFrame = 0;
let skyLast = 0;
let skyNextStreak = 0;
let skyScroll = scrollY;
let skyScale = 1;
// Mouse suavizado: a posição persegue o cursor e a presença some devagar quando ele sai da janela.
const skyMouse = { x: 0, y: 0, targetX: 0, targetY: 0, presence: 0, inside: false };
if (matchMedia('(pointer: fine)').matches) {
  addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse') return;
    if (!skyMouse.inside && skyMouse.presence < .01) { skyMouse.x = event.clientX; skyMouse.y = event.clientY; }
    skyMouse.targetX = event.clientX;
    skyMouse.targetY = event.clientY;
    skyMouse.inside = true;
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { skyMouse.inside = false; });
}

function mouseNear(x, y, radius) {
  if (skyMouse.presence < .01) return 0;
  const distance = Math.hypot(x - skyMouse.x, y - skyMouse.y);
  return distance < radius ? (1 - distance / radius) ** 2 * skyMouse.presence : 0;
}

function sizeSky() {
  if (!skyContext) return;
  skyScale = Math.min(devicePixelRatio || 1, 2);
  sky.width = Math.round(innerWidth * skyScale);
  sky.height = Math.round(innerHeight * skyScale);
  fallStars = Array.from({ length: Math.round(Math.min(90, innerWidth * innerHeight / 15000)) }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: .35 + Math.random() * .75,
    phase: Math.random() * 6.283,
    pace: .3 + Math.random() * 1.1,
    depth: .04 + Math.random() * .12
  }));
  const area = innerWidth * skyZones[1].element.offsetHeight;
  skyStars = Array.from({ length: Math.round(Math.min(70, area / 14000)) }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: .45 + Math.random() * .8,
    phase: Math.random() * 6.283,
    pace: .25 + Math.random() * .9
  }));
  // Cada estrela se liga à vizinha mais próxima, se estiver perto: são as constelações.
  const height = skyZones[1].element.offsetHeight;
  const reach = Math.min(170, innerWidth * .2);
  skyLinks = [];
  skyStars.forEach((star, i) => {
    let best = -1;
    let bestDistance = reach;
    skyStars.forEach((other, j) => {
      if (i === j) return;
      const distance = Math.hypot((star.x - other.x) * innerWidth, (star.y - other.y) * height);
      if (distance < bestDistance) { best = j; bestDistance = distance; }
    });
    if (best > i || (best >= 0 && !skyLinks.some(([a, b]) => a === best && b === i))) skyLinks.push([i, best]);
  });
}

function drawFall(rect, time, delta, scrolled, width, height) {
  if (time >= skyNextStreak) {
    streaks.push({
      x: width * (.15 + Math.random() * 1.05),
      y: Math.max(rect.top, 0) - 40 - Math.random() * height * .2,
      speed: 420 + Math.random() * 420,
      length: 90 + Math.random() * 150,
      alpha: .3 + Math.random() * .35
    });
    skyNextStreak = time + (mobile.matches ? 1100 : 550) + Math.random() * (mobile.matches ? 1800 : 1300);
  }
  streaks = streaks.filter(streak => {
    streak.x += FALL.x * streak.speed * delta;
    streak.y += FALL.y * streak.speed * delta - scrolled * .3;
    return streak.y - streak.length * FALL.y < height + 20 && streak.x + streak.length > -20;
  });
  const t = time / 1000;
  for (const star of fallStars) {
    const y = ((star.y * height - skyScroll * star.depth) % height + height) % height;
    const glow = .5 + .5 * Math.sin(t * star.pace + star.phase);
    const near = mouseNear(star.x * width, y, 190);
    skyContext.fillStyle = `rgba(240, 222, 190, ${Math.min(1, .1 + glow * .42 + near * .75).toFixed(3)})`;
    skyContext.beginPath();
    skyContext.arc(star.x * width, y, star.r * (1 + near * 1.2), 0, 6.283);
    skyContext.fill();
  }
  skyContext.lineCap = 'round';
  skyContext.lineWidth = 1.1;
  for (const streak of streaks) {
    const tailX = streak.x - FALL.x * streak.length;
    const tailY = streak.y - FALL.y * streak.length;
    const trail = skyContext.createLinearGradient(streak.x, streak.y, tailX, tailY);
    trail.addColorStop(0, `rgba(255, 238, 210, ${streak.alpha})`);
    trail.addColorStop(.25, `rgba(222, 191, 142, ${streak.alpha * .45})`);
    trail.addColorStop(1, 'rgba(222, 191, 142, 0)');
    skyContext.strokeStyle = trail;
    skyContext.beginPath();
    skyContext.moveTo(streak.x, streak.y);
    skyContext.lineTo(tailX, tailY);
    skyContext.stroke();
    skyContext.fillStyle = `rgba(255, 240, 215, ${streak.alpha})`;
    skyContext.beginPath();
    skyContext.arc(streak.x, streak.y, 1.3, 0, 6.283);
    skyContext.fill();
  }
}

function drawConstellation(rect, time, delta, scrolled, width) {
  const t = time / 1000;
  // As estrelas andam um pouco menos que a página: parecem estar mais longe.
  const offset = rect.top * .85;
  const points = skyStars.map(star => {
    let x = star.x * width;
    let y = offset + star.y * rect.height;
    const near = mouseNear(x, y, 210);
    if (near) {
      const distance = Math.hypot(x - skyMouse.x, y - skyMouse.y) || 1;
      x += (x - skyMouse.x) / distance * near * 26;
      y += (y - skyMouse.y) / distance * near * 26;
    }
    return { x, y, near, glow: Math.min(1, .5 + .5 * Math.sin(t * star.pace + star.phase) + near * .8) };
  });
  points.forEach(point => {
    if (point.near < .02) return;
    skyContext.strokeStyle = `rgba(222, 191, 142, ${(point.near * .45).toFixed(3)})`;
    skyContext.lineWidth = .7;
    skyContext.beginPath();
    skyContext.moveTo(skyMouse.x, skyMouse.y);
    skyContext.lineTo(point.x, point.y);
    skyContext.stroke();
  });
  skyContext.lineWidth = .7;
  for (const [a, b] of skyLinks) {
    const alpha = Math.max(0, Math.min(points[a].glow, points[b].glow) - .35) * .3;
    if (alpha < .01) continue;
    skyContext.strokeStyle = `rgba(222, 191, 142, ${alpha.toFixed(3)})`;
    skyContext.beginPath();
    skyContext.moveTo(points[a].x, points[a].y);
    skyContext.lineTo(points[b].x, points[b].y);
    skyContext.stroke();
  }
  points.forEach((point, i) => {
    skyContext.fillStyle = `rgba(238, 222, 196, ${(.12 + point.glow * .5).toFixed(3)})`;
    skyContext.beginPath();
    skyContext.arc(point.x, point.y, skyStars[i].r, 0, 6.283);
    skyContext.fill();
  });
}

function drawEmbers(rect, time, delta, scrolled, width) {
  const t = time / 1000;
  const limit = mobile.matches ? 22 : 44;
  if (embers.length < limit && Math.random() < delta * (mobile.matches ? 5 : 9)) {
    embers.push({
      x: Math.random() * width,
      push: 0,
      pushY: 0,
      y: rect.height + 6,
      rise: 14 + Math.random() * 22,
      sway: 6 + Math.random() * 14,
      phase: Math.random() * 6.283,
      r: .9 + Math.random() * 1.3,
      reach: rect.height * (.35 + Math.random() * .55)
    });
  }
  embers = embers.filter(ember => {
    const nearX = ember.x + Math.sin(t * .8 + ember.phase) * ember.sway;
    const near = mouseNear(nearX, rect.top + ember.y, 130);
    if (near) {
      const distance = Math.hypot(nearX - skyMouse.x, rect.top + ember.y - skyMouse.y) || 1;
      ember.push += (nearX - skyMouse.x) / distance * near * 900 * delta;
      ember.pushY += (rect.top + ember.y - skyMouse.y) / distance * near * 900 * delta;
    }
    ember.push *= 1 - Math.min(1, delta * 2.2);
    ember.pushY *= 1 - Math.min(1, delta * 2.2);
    ember.x += ember.push * delta;
    ember.y += ember.pushY * delta;
    ember.y -= ember.rise * delta;
    const climbed = rect.height + 6 - ember.y;
    if (climbed > ember.reach) return false;
    const life = climbed / ember.reach;
    const alpha = Math.sin(life * Math.PI) * .8;
    const x = ember.x + Math.sin(t * .8 + ember.phase) * ember.sway;
    const y = rect.top + ember.y;
    skyContext.fillStyle = `rgba(232, 150, 70, ${(alpha * .18).toFixed(3)})`;
    skyContext.beginPath();
    skyContext.arc(x, y, ember.r * 3.2, 0, 6.283);
    skyContext.fill();
    skyContext.fillStyle = `rgba(255, 196, 120, ${alpha.toFixed(3)})`;
    skyContext.beginPath();
    skyContext.arc(x, y, ember.r, 0, 6.283);
    skyContext.fill();
    return true;
  });
}

function drawSky(time) {
  const width = innerWidth;
  const height = innerHeight;
  const delta = skyLast ? Math.min(.05, (time - skyLast) / 1000) : 0;
  skyLast = time;
  const scrolled = scrollY - skyScroll;
  skyScroll = scrollY;
  const follow = 1 - Math.exp(-delta * 9);
  skyMouse.x += (skyMouse.targetX - skyMouse.x) * follow;
  skyMouse.y += (skyMouse.targetY - skyMouse.y) * follow;
  skyMouse.presence += ((skyMouse.inside ? 1 : 0) - skyMouse.presence) * (1 - Math.exp(-delta * 4));
  skyContext.setTransform(skyScale, 0, 0, skyScale, 0, 0);
  skyContext.clearRect(0, 0, width, height);
  for (const zone of skyZones) {
    const rect = zone.element.getBoundingClientRect();
    if (rect.bottom <= 0 || rect.top >= height) {
      if (zone.draw === drawFall) streaks = [];
      continue;
    }
    skyContext.save();
    skyContext.beginPath();
    skyContext.rect(0, rect.top, width, rect.height);
    skyContext.clip();
    zone.draw(rect, time, delta, scrolled, width, height);
    skyContext.restore();
  }
  skyFrame = requestAnimationFrame(drawSky);
}

function updateSky() {
  if (!skyContext) return;
  const run = hero.classList.contains('is-lit') && !reducedMotion.matches && !document.hidden;
  if (run && !skyFrame) {
    skyLast = 0;
    skyScroll = scrollY;
    skyFrame = requestAnimationFrame(drawSky);
  } else if (!run && skyFrame) {
    cancelAnimationFrame(skyFrame);
    skyFrame = 0;
    streaks = [];
    embers = [];
    skyContext.setTransform(1, 0, 0, 1, 0, 0);
    skyContext.clearRect(0, 0, sky.width, sky.height);
  }
}

sizeSky();
addEventListener('resize', () => requestAnimationFrame(sizeSky));
document.addEventListener('visibilitychange', updateSky);
reducedMotion.addEventListener('change', updateSky);

// A luz acompanha o mouse de leve.
if (matchMedia('(pointer: fine)').matches) {
  hero.addEventListener('pointermove', event => {
    if (reducedMotion.matches) return;
    const box = hero.getBoundingClientRect();
    lampScene.style.setProperty('--mx', ((event.clientX - box.left) / box.width - .5) * 36 + 'px');
    lampScene.style.setProperty('--my', ((event.clientY - box.top) / box.height - .5) * 22 + 'px');
  });
  hero.addEventListener('pointerleave', () => {
    lampScene.style.setProperty('--mx', '0px');
    lampScene.style.setProperty('--my', '0px');
  });
}

// Abre no escuro: quem acende é a pessoa. Depois de acender uma vez nesta aba, recarregar já abre aceso.
function litBefore() {
  try {
    return sessionStorage.getItem('vallathar_acesa') === '1';
  } catch {
    return false;
  }
}

function rememberLit() {
  try {
    sessionStorage.setItem('vallathar_acesa', '1');
  } catch {
    // Sem memória da aba, a próxima visita abre no escuro de novo.
  }
}

// Mau contato: mais ou menos a cada 5 segundos, só enquanto a luz está acesa e o topo está na tela.
function scheduleGlitch() {
  setTimeout(() => {
    const calm = !hero.classList.contains('is-igniting');
    if (hero.classList.contains('is-lit') && heroVisible && calm && !pointer && !document.hidden && !reducedMotion.matches) {
      hero.classList.add('is-glitching');
      setTimeout(() => hero.classList.remove('is-glitching'), 450);
    }
    scheduleGlitch();
  }, 4200 + Math.random() * 1800);
}

lamp.hidden = false;
const startLit = hasSectionLink() || litBefore();
setRoomLight(startLit);
scheduleGlitch();
if (!startLit) {
  // No escuro, a cordinha balança de leve, chamando para ser puxada.
  setTimeout(() => {
    if (!pointer && !reducedMotion.matches && document.body.classList.contains('site-dark')) relaxCord(150, 60);
  }, 1200);
}
addEventListener('hashchange', () => {
  if (hasSectionLink() && document.body.classList.contains('site-dark')) setRoomLight(true);
});
measureCord();
addEventListener('resize', measureCord);
lamp.addEventListener('click', event => {
  if (suppressPointerClick && event.detail !== 0) return;
  toggleLamp();
  void playSwitch('full');
  if (!reducedMotion.matches) relaxCord(0, 340);
});

lamp.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0) return;
  cancelAnimationFrame(springFrame);
  suppressPointerClick = false;
  pointer = {
    id: event.pointerId,
    startX: event.clientX,
    startY: event.clientY,
    offsetX: cordX,
    offsetY: cordY,
    speedX: 0,
    speedY: 0,
    lastMove: event.timeStamp,
    moved: false,
    clicked: false
  };
  lamp.setPointerCapture(event.pointerId);
  clearTimeout(hintTimer);
  lamp.classList.remove('show-hint');
  void warmAudio();
});

addEventListener('pointermove', event => {
  if (pointer?.id !== event.pointerId) return;
  const dx = event.clientX - pointer.startX;
  const dy = event.clientY - pointer.startY;
  pointer.moved ||= Math.hypot(dx, dy) >= 12;
  if (!pointer.clicked && dy >= 23) {
    // Como num interruptor de verdade, estala e troca a luz no ponto do puxão.
    pointer.clicked = true;
    toggleLamp();
    void playSwitch('pull');
  }
  if (reducedMotion.matches) return;

  const x = Math.max(-92, Math.min(92, pointer.offsetX + dx * .83));
  const y = Math.max(-16, Math.min(69, pointer.offsetY + dy * .88));
  const interval = Math.max(16, event.timeStamp - pointer.lastMove) / 1000;
  pointer.speedX = Math.max(-590, Math.min(590, (x - cordX) / interval));
  pointer.speedY = Math.max(-560, Math.min(560, (y - cordY) / interval));
  pointer.lastMove = event.timeStamp;
  drawCord(x, y);
});

function releaseCord(event) {
  if (pointer?.id !== event.pointerId) return;
  const completed = event.type === 'pointerup';
  const downward = event.clientY - pointer.startY;
  const distance = Math.hypot(event.clientX - pointer.startX, downward);
  const pulled = completed && downward >= 23;
  const preserveVelocity = completed && event.timeStamp - pointer.lastMove < 85;
  suppressPointerClick = !completed || pointer.moved || distance >= 12;
  if (pointer.clicked) {
    void playSwitch('release');
  } else if (pulled) {
    toggleLamp();
    void playSwitch('full');
  }
  relaxCord(preserveVelocity ? pointer.speedX : 0, preserveVelocity ? pointer.speedY : 0);
  pointer = null;
  if (suppressPointerClick && document.body.classList.contains('site-dark')) resetLampHint();
}

addEventListener('pointerup', releaseCord);
addEventListener('pointercancel', releaseCord);
addEventListener('blur', () => {
  if (pointer) releaseCord({ type: 'pointercancel', pointerId: pointer.id });
});



const numberFormat = new Intl.NumberFormat('pt-BR');

function countUp(element) {
  const to = Number(element.dataset.count);
  const from = Number(element.dataset.from ?? 0);
  // Ano não leva ponto de milhar.
  const format = 'from' in element.dataset ? String : value => numberFormat.format(value);
  const finalText = element.textContent;
  element.style.minWidth = element.getBoundingClientRect().width + 'px';
  const started = performance.now();
  const tick = now => {
    if (reducedMotion.matches) {
      element.textContent = finalText;
      return;
    }
    const progress = Math.min(1, (now - started) / 1500);
    const eased = 1 - Math.pow(1 - progress, 4);
    element.textContent = (element.dataset.prefix ?? '') + format(Math.round(from + (to - from) * eased))
      + (element.dataset.suffix ?? '');
    if (progress < 1) requestAnimationFrame(tick);
    else element.textContent = finalText;
  };
  requestAnimationFrame(tick);
}

if ('IntersectionObserver' in window) {
  const entrance = new IntersectionObserver(entries => {
    let order = 0;
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const element = entry.target;
      entrance.unobserve(element);
      if (reducedMotion.matches) continue;
      if (element.dataset.count) {
        countUp(element);
        continue;
      }
      element.animate(
        [{ opacity: .4, transform: 'translateY(22px)' }, { opacity: 1, transform: 'none' }],
        { duration: 800, delay: order++ * 110, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' }
      );
    }
  }, { threshold: .2 });
  document.querySelectorAll('[data-reveal-item]').forEach(element => entrance.observe(element));
  document.querySelectorAll('[data-count]').forEach(element => entrance.observe(element));
}
