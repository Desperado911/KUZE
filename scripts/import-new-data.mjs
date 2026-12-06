import { readFile, writeFile, cp } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const catalogPath = path.join(root, 'content/services-price.json');
const catalog = JSON.parse(await readFile(catalogPath, 'utf8'));
const groups = [
  ['face-care', 'Уход за лицом', [
    'Ультразвуковая чистка лица', 'Алмазная микродермабразия (шлифовка)',
    'Механическая чистка лица', 'Комбинированная чистка лица', 'Пилинги'
  ]],
  ['hardware-cosmetology', 'Аппаратная косметология', [
    'RF-лифтинг', 'Микротоковая терапия', 'Холодная плазма', 'CO₂-терапия', 'Безынъекционная мезотерапия'
  ]],
  ['injectable-care', 'Инъекционные процедуры', [
    'Биоревитализация', 'Мезотерапия', 'Контурная пластика губ', 'Коррекция морщин',
    'Лифтинг-процедуры', 'Увлажнение и восстановление кожи'
  ]],
  ['skin-care', 'Уход за кожей', [
    'Удаление сосудистых звёздочек', 'Лечение купероза', 'Уход при акне и постакне',
    'Работа с пигментацией', 'Уход при псориазе (холодная плазма — по показаниям)'
  ]],
  ['tattoo-removal', 'Удаление татуировок и перманентного макияжа', [
    'Удаление татуировок', 'Удаление перманентного макияжа', 'Осветление старого татуажа'
  ]],
  ['brows-lashes', 'Брови и ресницы', [
    'Наращивание ресниц', 'Снятие ресниц', 'Ламинирование ресниц и бровей'
  ]]
];
for (const [id, title, names] of groups) {
  const section = {
    id, title, source: 'new data/photo_5231150620868291178_y.jpg',
    additional_source: 'new data/photo_5231150620868291176_y.jpg',
    notes: ['Перечень предоставлен пользователем на скриншотах. Цены и длительность не указаны. Стоимость уточняется при записи.'],
    services: names.map(name => ({ name, price_min: null, price_max: null }))
  };
  if (id === 'face-care') section.notes.push('Алмазная микродермабразия и алмазная шлифовка объединены в одну позицию как повтор одного названия в скриншотах.');
  const existing = catalog.sections.findIndex(item => item.id === id);
  if (existing < 0) catalog.sections.push(section); else catalog.sections[existing] = section;
}
catalog.open_questions = catalog.open_questions.filter(note => !note.startsWith('Уход за лицом, брови'));
if (!catalog.open_questions.some(note=>note.startsWith('Дополнительные услуги'))) catalog.open_questions.push('Дополнительные услуги из new data добавлены без стоимости: цены и длительность уточняются у салона.');
await writeFile(catalogPath, JSON.stringify(catalog, null, 2) + '\n');
const photos = {
  'hair-main.jpg': '4025', 'hair-private.jpg': '4026', 'beauty-room.jpg': '4027',
  'lounge.jpg': '4028', 'reception.jpg': '4029', 'mens-room.jpg': '4030',
  'beauty-light.jpg': '4031', 'nail-room.jpg': '4032', 'facade.jpg': '4033'
};
for (const [name, suffix] of Object.entries(photos)) await cp(
  path.join(root, `new data/photo_523141155301642${suffix}_y.jpg`),
  path.join(root, 'site/assets', name)
);
console.log(`Imported: ${groups.reduce((n,g)=>n+g[2].length,0)} services without prices and ${Object.keys(photos).length} salon photos.`);
