const number = new Intl.NumberFormat('ru-KZ');

export function formatPrice(service) {
  if (service.price_min === null && service.price_max === null) return 'Стоимость по запросу';
  return service.price_min === service.price_max
    ? `${number.format(service.price_min)} ₸`
    : `${number.format(service.price_min)}–${number.format(service.price_max)} ₸`;
}
