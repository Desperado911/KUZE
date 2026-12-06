import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import path from 'node:path';
import { buildSite, root, dist } from './build.mjs';
import { formatPrice } from '../site/price-format.js';

const { catalog } = await buildSite({ quiet: true });
const original = JSON.parse(await readFile(path.join(root, 'content/services-price.json'), 'utf8'));
assert.equal(catalog.sections.length, original.sections.length);
const expectedCount = original.sections.flatMap(s => s.services).length;
assert.equal(catalog.sections.flatMap(s => s.services).length, expectedCount);
for (const section of catalog.sections) {
  const source = original.sections.find(s => s.id === section.id);
  assert.deepEqual(section.services, source.services.map(({name,price_min,price_max}) => ({name,price_min,price_max})), `Изменены цены: ${section.id}`);
}
assert.equal(catalog.sections.find(s => s.id === 'barber').services[0].price_min, 5000);
assert.equal(catalog.sections.find(s => s.id === 'haircuts').services.find(s => s.name.includes('Мужская')).price_min, 4000);
assert.equal(formatPrice({price_min:null,price_max:null}), 'Стоимость по запросу');
const prior = JSON.parse(await readFile(path.join(root, 'content/original-services-price.json'), 'utf8'));
for (const section of prior.sections) assert.deepEqual(catalog.sections.find(s => s.id === section.id).services, section.services.map(({name,price_min,price_max}) => ({name,price_min,price_max})), `Изменён исходный прайс: ${section.id}`);
const html = await readFile(path.join(dist, 'index.html'), 'utf8');
for (const match of html.matchAll(/(?:src|href)="(\/[^"#?]+)"/g)) {
  if (match[1] !== '/') await access(path.join(dist, match[1].slice(1)));
}
const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
assert.equal(ids.length, new Set(ids).size, 'Повтор ID в HTML');
for (const match of html.matchAll(/href="#([^"]+)"/g)) assert(ids.includes(match[1]), `Не найден якорь ${match[1]}`);
const publicData = await readFile(path.join(dist, 'data/services.json'), 'utf8');
assert(!publicData.includes('open_questions'));
assert(!publicData.includes('photo_521'));
assert(!publicData.includes('photo_523'));
const printable = await readFile(path.join(dist, 'price-list.html'), 'utf8');
assert.equal([...printable.matchAll(/<tr><td>/g)].length, expectedCount);
const unpriced = catalog.sections.flatMap(s=>s.services).filter(s=>s.price_min === null).length;
assert.equal([...printable.matchAll(/Стоимость по запросу/g)].length, unpriced);
assert(!printable.includes('>0 ₸<'));
console.log(`OK: ${expectedCount} исходные цены, раздельные тарифы салона/барбершопа, локальные ресурсы, якоря, версия для печати и публичные данные.`);
