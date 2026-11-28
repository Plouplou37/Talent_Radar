/**
 * The price of a package as the API gives it: ('99.00', 'EUR') -> 'EUR 99'.
 * With `cents`, the amount as it is charged: 'EUR 99.00'.
 */
export const formatPrice = (amount, currency = 'EUR', { cents = false } = {}) => {
  const value = Number(amount);
  if (!Number.isFinite(value)) return '';
  const whole = Number.isInteger(value) && !cents;
  return `${currency} ${whole ? value.toFixed(0) : value.toFixed(2)}`;
};
