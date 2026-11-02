/**
 * Reużywalne moduły pomocnicze dla węzłów Code (JavaScript) w n8n.
 */

// Walidacja numeru NIP (Polska) z algorytmem sumy kontrolnej
function isValidNIP(nip) {
  if (!nip) return false;
  const cleaned = nip.replace(/[\s-]/g, '');
  if (cleaned.length !== 10 || !/^\d{10}$/.test(cleaned)) return false;

  const weights = [6, 5, 7, 2, 3, 4, 5, 6, 7];
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    sum += parseInt(cleaned[i], 10) * weights[i];
  }
  const control = sum % 11;
  return control === parseInt(cleaned[9], 10);
}

// Bezpieczne parsowanie kwoty pieniężnej do formatu float
function parseCurrency(val) {
  if (typeof val === 'number') return val;
  if (!val) return 0.0;
  const normalized = String(val).replace(/\s/g, '').replace(',', '.');
  const parsed = parseFloat(normalized);
  return isNaN(parsed) ? 0.0 : Math.round(parsed * 100) / 100;
}

// Normalizacja daty do formatu ISO (YYYY-MM-DD)
function toISODate(dateVal) {
  if (!dateVal) return null;
  const d = new Date(dateVal);
  if (isNaN(d.getTime())) return null;
  return d.toISOString().split('T')[0];
}

// Bezpieczne pobranie pola z obiektu z domyślną wartością
function getSafe(obj, path, defaultValue = null) {
  return path.split('.').reduce((acc, part) => acc && acc[part] !== undefined ? acc[part] : defaultValue, obj);
}

module.exports = {
  isValidNIP,
  parseCurrency,
  toISODate,
  getSafe
};

