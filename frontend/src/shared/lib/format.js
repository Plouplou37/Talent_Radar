const DATE = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const NUMBER = new Intl.NumberFormat('en-US');

/** '2026-11-22' or a full ISO date -> '22 Nov 2026'. A day stays the day it
 *  names, whatever the time zone of the browser. */
export const formatDate = iso => {
  if (!iso) return '';
  const day = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  const date = day ? new Date(Number(day[1]), Number(day[2]) - 1, Number(day[3])) : new Date(iso);
  return Number.isNaN(date.getTime()) ? '' : DATE.format(date);
};

/** 12345.6 -> '12,345.6'; null -> '-'. */
export const formatNumber = n => (n === null || n === undefined ? '-' : NUMBER.format(n));

/** 13000000 -> '12.4 MB'. */
export const formatBytes = n => {
  if (!n) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const index = Math.min(units.length - 1, Math.floor(Math.log(n) / Math.log(1024)));
  const value = n / 1024 ** index;
  return `${value >= 100 || index === 0 ? Math.round(value) : value.toFixed(1)} ${units[index]}`;
};
