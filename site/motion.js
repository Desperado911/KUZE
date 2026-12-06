// Motion stays separate from booking and prices: all content works without it.
const strip = document.querySelector('.salon-strip--moving');
const group = strip?.querySelector('.marquee-group');
const toggle = strip?.querySelector('.marquee-toggle');

function sizeMarquee() {
  if (group) strip.style.setProperty('--marquee-duration', `${group.getBoundingClientRect().width / 30}s`);
}

if (toggle) {
  toggle.addEventListener('click', () => {
    const paused = toggle.getAttribute('aria-pressed') !== 'true';
    strip.dataset.paused = String(paused);
    toggle.setAttribute('aria-pressed', String(paused));
    toggle.setAttribute('aria-label', paused ? 'Продолжить бегущую строку' : 'Приостановить бегущую строку');
  });
  sizeMarquee();
  toggle.hidden = false;
  strip.classList.add('is-moving');
  if ('ResizeObserver' in window) new ResizeObserver(sizeMarquee).observe(group);
  document.fonts?.ready.then(sizeMarquee);
}

async function startMotion() {
  try {
    // GSAP's distribution is UMD: load it as a classic script, not an ES module.
    await new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = '/vendor/gsap.min.js';
      script.onload = resolve;
      script.onerror = () => reject(new Error('Не удалось загрузить GSAP'));
      document.head.append(script);
    });
    const { gsap } = window;
    if (!gsap) return;
    const media = gsap.matchMedia();
    media.add('(prefers-reduced-motion: no-preference)', () => {
      const intro = gsap.timeline({ defaults: { ease: 'power2.out' } });
      intro.from('.hero-signature', { opacity: 0, y: 14, duration: 1.1, clearProps: 'all' }, .1)
        .from('.hero-details > *', { opacity: 0, y: 10, duration: .8, stagger: .12, clearProps: 'all' }, .45)
        .from('.hero-photo > img', { scale: 1.035, duration: 1.8, ease: 'power1.out', transition: 'none', clearProps: 'all' }, 0);
    });
  } catch (error) {
    // A failed animation download must never prevent navigation or booking.
    console.warn('KUZE: анимация недоступна, показана статичная версия.', error.message);
  }
}

startMotion();
