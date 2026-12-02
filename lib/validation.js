const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
function validDate(value, { minYear = 1900, maxYear = 2200 } = {}) {
  if (typeof value !== 'string' || !DATE_RE.test(value)) return false;
  const year = Number(value.slice(0, 4));
  const date = new Date(`${value}T00:00:00Z`);
  return year >= minYear && year <= maxYear && !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
function amountValue(value, { min = 0, max = 1e9 } = {}) {
  const number = typeof value === 'number' || (typeof value === 'string' && value.trim() !== '') ? Number(value) : NaN;
  return Number.isFinite(number) && number >= min && number <= max ? Math.round(number * 100) / 100 : null;
}
function parseId(value, db) {
  const id = db.objectId(value);
  return id && id.toHexString() === String(value).toLowerCase() ? id : null;
}
function apiDoc(doc) {
  if (!doc) return null;
  const { _id, userId, createdAt, updatedAt, ...rest } = doc;
  return { id: String(_id), ...rest, ...(createdAt ? { created_at: createdAt instanceof Date ? createdAt.toISOString() : createdAt } : {}), ...(updatedAt ? { updated_at: updatedAt instanceof Date ? updatedAt.toISOString() : updatedAt } : {}) };
}
module.exports = { validDate, amountValue, parseId, apiDoc };
