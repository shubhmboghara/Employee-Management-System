export const today = (now = Date.now()) => new Date(+new Date(now) + 19800000).toISOString().slice(0, 10)
export const validDate = (value) =>
  /^\d{4}-\d\d-\d\d$/.test(value) &&
  Number.isFinite(Date.parse(value)) &&
  new Date(value).toISOString().startsWith(value)
export const shift = (date, n) =>
  new Date(Date.parse(date) + n * 86400000).toISOString().slice(0, 10)
export const clock = (date) => new Date(+new Date(date) + 19800000).toISOString().slice(11, 16)
export const hours = (start, end) =>
  start && end ? Math.round((new Date(end) - new Date(start)) / 36000) / 100 : 0
