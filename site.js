const header = document.querySelector('.header');
const menuButton = document.querySelector('.menu-toggle');
const nav = document.querySelector('#nav');
const navLinks = [...nav.querySelectorAll('a')];
const sections = navLinks.map(link => document.querySelector(link.hash));
const steps = [...document.querySelectorAll('.step')];
const diagram = document.querySelector('.method-art');
const caption = diagram.querySelector('.stage-caption');
const hero = document.querySelector('.hero');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const mobile = matchMedia('(max-width: 710px)');

function setMenu(open) {
  menuButton.setAttribute('aria-expanded', String(open));
  menuButton.textContent = open ? 'Fechar' : 'Menu';
  nav.classList.toggle('open', open);
}

header.classList.add('menu-ready');
menuButton.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
nav.addEventListener('click', event => {
  const link = event.target.closest('a');
  if (!link || !mobile.matches) return;
  setMenu(false);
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
  const candidateStep = steps.findLastIndex(step => step.getBoundingClientRect().top <= stepLine);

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
  }

  header.style.setProperty('--reading', maxScroll > 0 ? Math.min(1, scrollY / maxScroll) : 0);
}

function scheduleUpdate() {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(updateScroll);
}

addEventListener('scroll', scheduleUpdate, { passive: true });
addEventListener('resize', scheduleUpdate);
reducedMotion.addEventListener('change', scheduleUpdate);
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

async function playLampSound(lit) {
  if (!AudioEngine) return;
  try {
    audio ??= new AudioEngine();
    if (audio.state !== 'running') await audio.resume();
    const now = audio.currentTime;
    const melody = lit ? [523.25, 783.99] : [659.25, 440];
    melody.forEach((frequency, index) => {
      const start = now + index * .07;
      const tone = audio.createOscillator();
      const envelope = audio.createGain();
      tone.type = 'sine';
      tone.frequency.value = frequency;
      envelope.gain.setValueAtTime(.0001, start);
      envelope.gain.exponentialRampToValueAtTime(index ? .025 : .039, start + .018);
      envelope.gain.exponentialRampToValueAtTime(.0001, start + .37);
      tone.connect(envelope).connect(audio.destination);
      tone.start(start);
      tone.stop(start + .39);
    });
  } catch {
    // The switch still works if the browser blocks audio.
  }
}

function setRoomLight(lit) {
  document.body.classList.toggle('site-dark', !lit);
  hero.classList.toggle('is-lit', lit);
  roomContent.forEach(element => { element.inert = !lit; });
  lamp.setAttribute('aria-pressed', String(lit));
  instruction.textContent = lit ? 'Puxe para apagar' : 'Puxe para acender';
}

function toggleLamp() {
  const lit = document.body.classList.contains('site-dark');
  setRoomLight(lit);
  if (!lit) {
    if (location.hash) {
      const address = new URL(location.href);
      address.hash = '';
      history.replaceState(history.state, '', address);
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
  void playLampSound(lit);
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

lamp.hidden = false;
setRoomLight(hasSectionLink());
addEventListener('hashchange', () => {
  if (hasSectionLink() && document.body.classList.contains('site-dark')) setRoomLight(true);
});
measureCord();
addEventListener('resize', measureCord);
lamp.addEventListener('click', event => {
  if (suppressPointerClick && event.detail !== 0) return;
  toggleLamp();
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
    moved: false
  };
  lamp.setPointerCapture(event.pointerId);
});

addEventListener('pointermove', event => {
  if (pointer?.id !== event.pointerId) return;
  const dx = event.clientX - pointer.startX;
  const dy = event.clientY - pointer.startY;
  pointer.moved ||= Math.hypot(dx, dy) >= 12;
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
  if (pulled) toggleLamp();
  relaxCord(preserveVelocity ? pointer.speedX : 0, preserveVelocity ? pointer.speedY : 0);
  pointer = null;
}

addEventListener('pointerup', releaseCord);
addEventListener('pointercancel', releaseCord);
addEventListener('blur', () => {
  if (pointer) releaseCord({ type: 'pointercancel', pointerId: pointer.id });
});


