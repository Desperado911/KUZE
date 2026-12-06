import { cp, mkdir, readFile, writeFile, access, unlink } from 'node:fs/promises';
import { formatPrice } from '../site/price-format.js';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const dist = path.join(root, 'dist');
const readJson = async name => JSON.parse(await readFile(path.join(root, name), 'utf8'));
const escape = value => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const publicNotes = {
  'hair-form-care': 'Цена зависит от длины волос и расхода состава.',
  'haircuts': 'Стоимость женской стрижки зависит от длины волос. Для барбершопа действует отдельный прайс.',
  'color': 'Профессиональная краска включена. Стоимость зависит от длины волос и расхода состава.',
  'nails': 'Отдельный зал для мужчин. При обслуживании в четыре руки стоимость услуг не меняется.',
  'podology': 'Для мужского подологического педикюра предусмотрен отдельный мужской зал.',
  'styling-makeup': 'Стоимость причёсок зависит от сложности и длины волос.',
  'barber': 'Восковое удаление волос — цена за одну зону: нос, уши, щёки или монобровь.'
};

function validateConfig(config) {
  for (const key of ['bookingUrl', 'mapUrl', 'instagramUrl']) if (config[key]) {
    const url = new URL(config[key]);
    if (url.protocol !== 'https:') throw new Error(`${key}: требуется адрес https://`);
  }
  for (const key of ['phone','mobilePhone']) if (config[key] && !/^\+\d{10,15}$/.test(config[key])) throw new Error(`${key}: используйте международный формат +77001234567`);
  if (config.whatsapp && !/^\d{10,15}$/.test(config.whatsapp)) throw new Error('whatsapp: используйте только цифры международного номера');
}

export async function buildSite({ quiet = false } = {}) {
  const source = await readJson('content/services-price.json');
  const config = await readJson('site-config.json');
  validateConfig(config);
  const seen = new Set();
  for (const section of source.sections) {
    if (seen.has(section.id)) throw new Error(`Повтор категории ${section.id}`);
    seen.add(section.id);
    for (const service of section.services) {
      const unknown = service.price_min === null && service.price_max === null;
      if (!service.name || (!unknown && (!Number.isFinite(service.price_min) || !Number.isFinite(service.price_max) || service.price_min <= 0 || service.price_max < service.price_min))) throw new Error(`Некорректная цена: ${service.name}`);
    }
  }
  const catalog = { brand: source.brand, currency: source.currency, sections: source.sections.map(section => ({
    id: section.id, title: section.title, note: publicNotes[section.id] || '',
    services: section.services.map(({ name, price_min, price_max }) => ({ name, price_min, price_max }))
  })) };
  await mkdir(path.join(dist, 'data'), { recursive: true });
  const unused = new Set(['hero.png', 'nails.png', 'barber.png', 'salon.png']);
  await cp(path.join(root, 'site'), dist, { recursive: true, filter: file => !unused.has(path.basename(file)) });
  await mkdir(path.join(dist, 'vendor'), { recursive: true });
  await cp(path.join(root, 'node_modules/gsap/dist/gsap.min.js'), path.join(dist, 'vendor/gsap.min.js'));
  const gsapCode = await readFile(path.join(dist, 'vendor/gsap.min.js'), 'utf8');
  await writeFile(path.join(dist, 'vendor/GSAP-NOTICE.txt'), gsapCode.slice(0, gsapCode.indexOf('*/') + 2) + '\nSource: https://github.com/greensock/GSAP\n');
  for (const file of unused) await unlink(path.join(dist, 'assets', file)).catch(error => { if (error.code !== 'ENOENT') throw error; });
  await writeFile(path.join(dist, 'data/services.json'), JSON.stringify(catalog));
  await writeFile(path.join(dist, 'data/config.json'), JSON.stringify(config));
  let html = await readFile(path.join(dist, 'index.html'), 'utf8');
  const featured = [
    ['haircuts', 'Женская стрижка — короткие волосы', 'Стрижка · короткие волосы'],
    ['nails', 'Маникюр с покрытием гель', 'Маникюр с покрытием гель'],
    ['color', 'Окрашивание в один тон', 'Окрашивание в один тон'],
    ['barber', 'Мужская стрижка — барбершоп', 'Мужская стрижка · барбершоп'],
    ['styling-makeup', 'Укладка / локоны', 'Укладка / локоны'],
    ['laser', 'Подмышечные впадины', 'Лазерная эпиляция · подмышки']
  ].map(([id, name, label]) => {
    const service = catalog.sections.find(s=>s.id===id)?.services.find(s=>s.name===name);
    if (!service) throw new Error(`Не найдена услуга для главной: ${name}`);
    const amount = escape(formatPrice(service));
    return `<div class="price-item"><span>${escape(label)}</span><strong>${amount}</strong></div>`;
  }).join('\n');
  html = html.replace(/(<div class="featured-prices" id="featured-prices">)[\s\S]*?(\n      <\/div>)/, `$1\n${featured}$2`);
  if (config.indexable) html = html.replace('content="noindex, nofollow"', 'content="index, follow"');
  await writeFile(path.join(dist, 'index.html'), html);
  await writeFile(path.join(dist, 'robots.txt'), config.indexable ? 'User-agent: *\nAllow: /\n' : 'User-agent: *\nDisallow: /\n');
  const rows = catalog.sections.map(section => `<section><h2>${escape(section.title)}</h2><table><thead><tr><th scope="col">Услуга</th><th scope="col">Стоимость</th></tr></thead><tbody>${section.services.map(service => `<tr><td>${escape(service.name)}</td><td>${escape(formatPrice(service))}</td></tr>`).join('')}</tbody></table>${section.note ? `<p>${escape(section.note)}</p>` : ''}</section>`).join('');
  await writeFile(path.join(dist, 'price-list.html'), `<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,follow"><title>KUZE — полный прайс</title><style>body{font:16px/1.7 Arial,sans-serif;max-width:850px;margin:40px auto;padding:0 22px;color:#3b2118;background:#faf5ee}a{color:inherit}h1,h2{font-family:Georgia,serif;font-weight:400;line-height:1.2}h1{font-size:48px}h2{font-size:28px;margin-top:40px}table{width:100%;border-collapse:collapse}th{text-align:left;font-weight:500}td,th{padding:12px 8px;border-bottom:1px solid #d8cbbd}td:last-child,th:last-child{white-space:nowrap;text-align:right}p{font-size:14px;color:#7d685b}button{padding:10px 22px;cursor:pointer;background:#3b2118;color:#faf5ee;border:0;font:inherit}@media print{.actions{display:none}body{background:white;margin:0;max-width:none}tr{break-inside:avoid}h2{break-after:avoid}}@media(max-width:480px){body{font-size:14px}td,th{padding:10px 3px}h1{font-size:38px}}</style></head><body><div class="actions"><a href="/">На сайт KUZE</a> · <button onclick="window.print()">Распечатать</button></div><h1>KUZE · Услуги и цены</h1><p>Алматы. Все цены указаны в тенге. Точную стоимость уточняйте при записи.</p>${rows}</body></html>`);
  const assets = ['hair-main.jpg', 'hair-private.jpg', 'beauty-room.jpg', 'lounge.jpg', 'reception.jpg', 'mens-room.jpg', 'beauty-light.jpg', 'nail-room.jpg', 'facade.jpg', 'lotus.svg'];
  for (const asset of assets) await access(path.join(dist, 'assets', asset));
  if (!quiet) console.log(`KUZE: готово — ${catalog.sections.length} категорий, ${catalog.sections.reduce((n,s)=>n+s.services.length,0)} услуги. Публикуемая папка: dist`);
  return { catalog, config };
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) await buildSite();
