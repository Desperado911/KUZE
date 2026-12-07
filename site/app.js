import { formatPrice } from '/price-format.js';

const $ = (selector, parent = document) => parent.querySelector(selector);
const $$ = (selector, parent = document) => [...parent.querySelectorAll(selector)];
const catalog = $('#catalog-dialog');
const booking = $('#booking-dialog');
const photoDialog = $('#photo-dialog');
const searchInput = $('#price-search');
const results = $('#catalog-results');
const categoryNav = $('#category-nav');
const state = { data: null, config: {}, category: 'all', query: '', selected: null };
let returnFocus = null;
let toastTimer;
const mobileCatalog = window.matchMedia('(max-width: 600px)');
const mobileFlowId = `kuze-${Date.now()}`;
const catalogScroll = new Map();
let mobileRoute = null;

function historyRoute() {
  const route = history.state?.kuzeCatalog;
  return route?.flow === mobileFlowId ? route : null;
}

function rememberCatalogScroll() {
  if (mobileRoute && catalog.open) catalogScroll.set(`${mobileRoute.view}:${mobileRoute.category || ''}`, results.scrollTop);
}

function finishMobileFlow() {
  mobileRoute = null;
  for (const dialog of [catalog, booking]) if (dialog.open) dialog.close();
  booking.classList.remove('from-mobile-catalog');
  document.body.classList.remove('has-dialog');
  returnFocus?.focus({ preventScroll: true });
}

function navigateMobile(route, replace = false) {
  rememberCatalogScroll();
  const current = historyRoute();
  const next = { ...route, flow: mobileFlowId, depth: replace ? (current?.depth || 1) : (current?.depth || 0) + 1 };
  history[replace ? 'replaceState' : 'pushState']({ ...history.state, kuzeCatalog: next }, '');
  showMobileRoute(next);
}

async function showMobileRoute(route) {
  mobileRoute = route;
  if (route.view === 'booking') {
    state.selected = route.service;
    booking.classList.add('from-mobile-catalog');
    $('#booking-back').hidden = false;
    renderBooking();
    openDialog(booking);
    await ready;
    if (mobileRoute === route && booking.open) renderBooking();
    return;
  }
  state.category = route.category || 'all';
  state.query = '';
  searchInput.value = '';
  searchInput.disabled = mobileCatalog.matches;
  catalog.dataset.mobileView = route.view;
  $('#catalog-title').textContent = mobileCatalog.matches && route.view === 'services' ? labels[route.category] : 'Услуги и цены';
  $('#catalog-back').hidden = route.view !== 'services';
  $('#catalog-guidance').textContent = route.view === 'services' ? 'Выберите процедуру для записи.' : 'Выберите направление.';
  openDialog(catalog);
  $('#catalog-title').focus({ preventScroll: true });
  await ready;
  if (mobileRoute !== route || !catalog.open || !state.data) return;
  if (mobileCatalog.matches && route.view === 'categories') {
    results.replaceChildren();
    const list = node('div', 'catalog-direction-list');
    for (const section of state.data.sections) {
      const button = node('button', 'catalog-direction');
      button.type = 'button';
      button.append(node('span', '', labels[section.id] || section.title), node('small', '', `${section.services.length} ${countWord(section.services.length)}`));
      button.addEventListener('click', () => navigateMobile({ view: 'services', category: section.id }));
      list.append(button);
    }
    results.append(list);
  } else {
    renderCategories();
    renderPrices();
  }
  results.scrollTop = catalogScroll.get(`${route.view}:${route.category || ''}`) || 0;
}

window.addEventListener('popstate', () => {
  rememberCatalogScroll();
  const route = historyRoute();
  if (route) showMobileRoute(route);
  else if (mobileRoute) finishMobileFlow();
});

$('#catalog-back').addEventListener('click', () => {
  if (historyRoute()?.depth > 1) history.back();
  else navigateMobile({ view: 'categories' }, true);
});
$('#booking-back').addEventListener('click', () => history.back());

mobileCatalog.addEventListener('change', () => {
  rememberCatalogScroll();
  searchInput.disabled = mobileCatalog.matches;
  if (mobileRoute) showMobileRoute(mobileRoute);
  else if (catalog.open && mobileCatalog.matches) openCatalog(state.category);
  else if (catalog.open) { renderCategories(); renderPrices(); }
});

const labels = {
  'haircuts': 'Стрижки', 'color': 'Окрашивание', 'styling-makeup': 'Причёски и макияж',
  'hair-form-care': 'Уход за волосами', 'nails': 'Ногтевой сервис', 'barber': 'Барбершоп',
  'podology': 'Подология', 'laser': 'Лазерная эпиляция', 'sugaring': 'Шугаринг',
  'brows-lashes': 'Брови и ресницы', 'face-care': 'Уход за лицом',
  'hardware-cosmetology': 'Аппаратная косметология', 'injectable-care': 'Инъекционные процедуры',
  'skin-care': 'Уход за кожей', 'tattoo-removal': 'Удаление тату и перманента'
};
const order = Object.keys(labels);
const normalize = value => value.toLowerCase().replaceAll('ё', 'е').replaceAll('₂', '2').trim();
const price = formatPrice;
const countWord = count => {
  const last = count % 10, teen = count % 100;
  return teen >= 11 && teen <= 14 ? 'услуг' : last === 1 ? 'услуга' : last >= 2 && last <= 4 ? 'услуги' : 'услуг';
};
const node = (tag, className, text) => {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
};

function announce(message) {
  const toast = $('#toast');
  toast.textContent = message;
  toast.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('visible'), 4000);
}

function closeMenu() {
  $('.menu-toggle').setAttribute('aria-expanded', 'false');
  $('#mobile-menu').hidden = true;
}

function openDialog(dialog) {
  closeMenu();
  const previous = document.activeElement;
  const anotherOpen = $('dialog[open]');
  if (anotherOpen) anotherOpen.close();
  else returnFocus = previous;
  document.body.classList.add('has-dialog');
  dialog.showModal();
}

function closeDialog(dialog) {
  const route = historyRoute();
  if (route && (dialog === catalog || dialog === booking)) {
    finishMobileFlow();
    history.go(-route.depth);
    return;
  }
  dialog.close();
  document.body.classList.remove('has-dialog');
  returnFocus?.focus({ preventScroll: true });
}

for (const dialog of [catalog, booking, photoDialog]) {
  $('[data-close]', dialog).addEventListener('click', () => closeDialog(dialog));
  dialog.addEventListener('cancel', event => { event.preventDefault(); closeDialog(dialog); });
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) closeDialog(dialog);
  });
}

function renderCategories() {
  if (!state.data) return;
  categoryNav.replaceChildren();
  const categories = [{ id: 'all', title: 'Все услуги', count: state.data.sections.reduce((n, s) => n + s.services.length, 0) },
    ...state.data.sections.map(s => ({ id: s.id, title: labels[s.id] || s.title, count: s.services.length }))];
  for (const category of categories) {
    const button = node('button');
    button.type = 'button';
    button.dataset.filter = category.id;
    button.setAttribute('aria-pressed', String(state.category === category.id));
    button.append(node('span', '', category.title), node('span', '', String(category.count)));
    button.addEventListener('click', () => {
      state.category = category.id;
      $$('#category-nav button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.filter === state.category)));
      renderPrices();
      results.scrollTop = 0;
    });
    categoryNav.append(button);
  }
}

function renderPrices() {
  if (!state.data) return;
  const terms = normalize(state.query).split(/\s+/).filter(Boolean);
  results.replaceChildren();
  let total = 0;
  for (const section of state.data.sections) {
    if (state.category !== 'all' && state.category !== section.id) continue;
    const matches = section.services.filter(service => {
      const haystack = normalize(`${service.name} ${section.title} ${labels[section.id] || ''}`);
      return terms.every(term => haystack.includes(term));
    });
    if (!matches.length) continue;
    total += matches.length;
    const group = node('section', 'catalog-group');
    const title = node('h3', '', labels[section.id] || section.title);
    title.id = `group-${section.id}`;
    group.setAttribute('aria-labelledby', title.id);
    group.append(title);
    for (const service of matches) {
      const row = node(mobileCatalog.matches ? 'button' : 'div', 'catalog-row');
      const name = node('span', '', service.name);
      const amount = node('strong', '', price(service));
      const chosen = { ...service, category: labels[section.id] || section.title };
      if (mobileCatalog.matches) {
        row.type = 'button';
        row.setAttribute('aria-label', `${service.name}, ${price(service)}. Записаться`);
        row.addEventListener('click', () => openBooking(chosen));
        row.append(name, amount);
        group.append(row);
        continue;
      }
      const button = node('button', 'row-book', 'Записаться');
      button.type = 'button';
      button.setAttribute('aria-label', `Записаться: ${service.name}`);
      button.addEventListener('click', () => openBooking(chosen));
      row.append(name, amount, button);
      group.append(row);
    }
    if (section.note) group.append(node('p', 'catalog-group-note', section.note));
    results.append(group);
  }
  $('#catalog-count').textContent = `${total} ${countWord(total)}`;
  if (!total) {
    const empty = node('div', 'empty-results');
    empty.append(node('h3', '', 'Попробуем иначе?'), node('p', '', 'По вашему запросу услуги не найдены. Измените название или откройте все направления.'));
    const reset = node('button', 'text-link', 'Показать все услуги');
    reset.addEventListener('click', () => { state.category = 'all'; state.query = ''; searchInput.value = ''; renderCategories(); renderPrices(); searchInput.focus(); });
    empty.append(reset);
    results.append(empty);
  }
}

async function openCatalog(category = 'all') {
  if (mobileCatalog.matches) {
    if (!historyRoute()) catalogScroll.clear();
    navigateMobile(category === 'all' ? { view: 'categories' } : { view: 'services', category });
    return;
  }
  searchInput.disabled = false;
  $('#catalog-title').textContent = 'Услуги и цены';
  state.category = category;
  state.query = '';
  searchInput.value = '';
  openDialog(catalog);
  await ready;
  if (state.data && catalog.open && !mobileCatalog.matches) {
    renderCategories(); renderPrices(); results.scrollTop = 0;
    const active = $(`[data-filter="${category}"]`, categoryNav);
    active?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    searchInput.focus({ preventScroll: true });
  }
}

function channelLink(label, detail, href, external = false, primary = false) {
  const link = node('a', `booking-channel${primary ? ' is-primary' : ''}`);
  const copy = node('span', 'channel-copy');
  copy.append(node('strong', '', label), node('span', '', detail));
  link.append(copy, node('span', 'channel-mark', '+'));
  $('.channel-mark', link).setAttribute('aria-hidden', 'true');
  link.href = href;
  if (external) { link.target = '_blank'; link.rel = 'noopener noreferrer'; }
  return link;
}

function renderBooking() {
  const config = state.config;
  const selected = state.selected;
  const chosen = $('#chosen-service');
  chosen.hidden = !selected;
  chosen.replaceChildren();
  if (selected) chosen.append(node('span', '', `${selected.category} · ${selected.name}`), node('strong', '', price(selected)));
  const channels = $('#booking-channels');
  channels.replaceChildren();
  const message = selected
    ? `Здравствуйте! Хочу записаться в KUZE: ${selected.category} — ${selected.name} (${price(selected)}). Подскажите свободное время.`
    : 'Здравствуйте! Хочу записаться в KUZE. Подскажите свободное время.';
  if (config.bookingUrl) channels.append(channelLink('Выбрать время онлайн', 'Мастера и свободные часы в Zapis.kz', config.bookingUrl, true, true));
  if (config.whatsapp) channels.append(channelLink('Написать в WhatsApp', 'Поможем с услугой и выбором мастера', `https://wa.me/${config.whatsapp}?text=${encodeURIComponent(message)}`, true));
  if (config.phone || config.mobilePhone) {
    const phones = node('div', 'booking-phones');
    phones.append(node('span', '', 'Или позвоните нам'));
    for (const [key, display] of [['phone','phoneDisplay'],['mobilePhone','mobilePhoneDisplay']]) if (config[key]) {
      const link = node('a', '', config[display] || config[key]);
      link.href = `tel:${config[key]}`;
      phones.append(link);
    }
    channels.append(phones);
  }
  if (!channels.children.length) {
    $('.booking-lead').textContent = 'Ваш следующий визит — в KUZE.';
    $('#booking-message').textContent = 'Онлайн-запись скоро появится. Пока можно выбрать услугу и сохранить её название.';
    if (selected) {
      const copy = node('button', 'button', 'Скопировать услугу');
      copy.addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(message); announce('Услуга скопирована'); }
        catch { announce('Скопируйте название услуги из этого окна'); }
      });
      channels.append(copy);
    }
  } else {
    $('.booking-lead').textContent = 'Выберите, как вам удобнее.';
    $('#booking-message').textContent = selected ? 'В WhatsApp передадим название выбранной услуги. На Zapis.kz её нужно выбрать повторно.' : 'Администратор поможет выбрать специалиста и уточнит стоимость.';
  }
}

async function openBooking(service = null) {
  if (mobileCatalog.matches && catalog.open && historyRoute()) {
    navigateMobile({ view: 'booking', category: state.category, service });
    return;
  }
  booking.classList.remove('from-mobile-catalog');
  $('#booking-back').hidden = true;
  state.selected = service;
  renderBooking();
  openDialog(booking);
  await ready;
  renderBooking();
}

function renderContacts() {
  const config = state.config;
  for (const [key, selector] of [['address', '#contact-address'], ['hours', '#contact-hours']]) {
    if (config[key]) { $(selector).textContent = config[key]; $(selector).hidden = false; }
  }
  if (config.phone) {
    const link = $('#contact-phone');
    link.textContent = config.phoneDisplay || config.phone;
    link.href = `tel:${config.phone}`;
    link.hidden = false;
  }
  if (config.mobilePhone) {
    const link = $('#contact-mobile');
    link.textContent = config.mobilePhoneDisplay || config.mobilePhone;
    link.href = `tel:${config.mobilePhone}`;
    link.hidden = false;
  }
  if (config.mapUrl) { $('#map-link').href = config.mapUrl; $('#map-link').hidden = false; $('#contact-fallback').hidden = true; }
}

const ready = Promise.allSettled([
  fetch('/data/services.json').then(response => { if (!response.ok) throw new Error('price'); return response.json(); }).then(data => {
    data.sections.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
    state.data = data;
  }),
  fetch('/data/config.json').then(response => { if (!response.ok) throw new Error('config'); return response.json(); }).then(config => { state.config = config; renderContacts(); })
]).then(() => {
  if (!state.data) {
    results.replaceChildren(node('p', '', 'Не удалось загрузить прайс. Откройте текстовую версию или попробуйте обновить страницу.'));
    const fallback = node('a', 'text-link', 'Открыть текстовый прайс');
    fallback.href = '/price-list.html';
    results.append(fallback);
  }
});

const photos = [
  ['hair-main.jpg', 'Парикмахерский зал'], ['hair-private.jpg', 'Пространство для преображения'],
  ['beauty-room.jpg', 'Кабинет косметологии'], ['lounge.jpg', 'Зона отдыха KUZE'],
  ['reception.jpg', 'Ресепшен и профессиональный уход'], ['mens-room.jpg', 'Мужской зал'],
  ['beauty-light.jpg', 'Светлый кабинет красоты'], ['nail-room.jpg', 'Ногтевой зал'],
  ['facade.jpg', 'KUZE · Алматы, улица Тынышбаева, 3']
];
let photoIndex = 0;
function renderPhoto(index) {
  photoIndex = (index + photos.length) % photos.length;
  const [file, caption] = photos[photoIndex];
  $('#photo-full').src = `/assets/${file}`;
  $('#photo-full').alt = caption;
  $('#photo-caption').textContent = caption;
  $('#photo-position').textContent = `${photoIndex + 1} / ${photos.length}`;
}
$$('[data-gallery]').forEach(button => button.addEventListener('click', () => {
  renderPhoto(Number(button.dataset.gallery));
  openDialog(photoDialog);
}));
$('#photo-prev').addEventListener('click', () => renderPhoto(photoIndex - 1));
$('#photo-next').addEventListener('click', () => renderPhoto(photoIndex + 1));
photoDialog.addEventListener('keydown', event => {
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    renderPhoto(photoIndex + (event.key === 'ArrowLeft' ? -1 : 1));
  }
});
const rail = $('#gallery-rail');
const galleryPrev = $('#gallery-prev');
const galleryNext = $('#gallery-next');
function updateGalleryControls() {
  galleryPrev.disabled = rail.scrollLeft <= 4;
  galleryNext.disabled = rail.scrollLeft + rail.clientWidth >= rail.scrollWidth - 4;
}
function moveGallery(direction) {
  rail.scrollBy({ left: direction * rail.clientWidth * .8,
    behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
}
galleryPrev.addEventListener('click', () => moveGallery(-1));
galleryNext.addEventListener('click', () => moveGallery(1));
rail.addEventListener('scroll', updateGalleryControls, { passive: true });
window.addEventListener('resize', updateGalleryControls);
rail.addEventListener('keydown', event => {
  if (event.target === rail && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
    event.preventDefault(); moveGallery(event.key === 'ArrowLeft' ? -1 : 1);
  }
});
updateGalleryControls();

$$('[data-catalog]').forEach(button => button.addEventListener('click', () => openCatalog()));
$$('[data-category]').forEach(button => button.addEventListener('click', () => openCatalog(button.dataset.category)));
$$('[data-book]').forEach(button => button.addEventListener('click', () => openBooking()));
$('#booking-catalog').addEventListener('click', () => openCatalog());
searchInput.addEventListener('input', () => { state.query = searchInput.value; renderPrices(); results.scrollTop = 0; });
$('.menu-toggle').addEventListener('click', () => {
  const expanded = $('.menu-toggle').getAttribute('aria-expanded') === 'true';
  $('.menu-toggle').setAttribute('aria-expanded', String(!expanded));
  $('#mobile-menu').hidden = expanded;
});
$$('#mobile-menu a').forEach(link => link.addEventListener('click', closeMenu));
document.addEventListener('keydown', event => { if (event.key === 'Escape') closeMenu(); });
document.addEventListener('click', event => { if (!event.target.closest('.header')) closeMenu(); });
window.matchMedia('(min-width: 801px)').addEventListener('change', event => { if (event.matches) closeMenu(); });
$('#year').textContent = String(new Date().getFullYear());
if ('IntersectionObserver' in window) {
  const sticky = $('.mobile-booking');
  const observer = new IntersectionObserver(entries => sticky.classList.toggle('is-hidden', entries[0].isIntersecting), { threshold: .25 });
  observer.observe($('.closing'));
}
