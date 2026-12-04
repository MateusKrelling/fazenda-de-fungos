const HTML_ESCAPE_MAP = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
};

export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch]);
}

class RawHtml {
  constructor(value) {
    this.value = String(value ?? '');
  }
}

export function raw(value) {
  if (value instanceof RawHtml) return value;
  return new RawHtml(value);
}

export function html(strings, ...values) {
  let out = strings[0];
  for (let i = 0; i < values.length; i++) {
    const val = values[i];
    if (val instanceof RawHtml) {
      out += val.value;
    } else if (Array.isArray(val)) {
      out += val.map((item) => (item instanceof RawHtml ? item.value : escapeHtml(item))).join('');
    } else {
      out += escapeHtml(val);
    }
    out += strings[i + 1];
  }
  return out;
}
