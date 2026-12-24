export const $ = (sel) => document.querySelector(sel);
export const pad = (n) => String(n).padStart(2, '0');
export const icon = (name) => '<svg aria-hidden="true"><use href="#' + name + '"/></svg>';
export function iconButton(btn, name, label) {
  btn.innerHTML = icon(name);
  btn.title = label;
  btn.setAttribute('aria-label', label);
}
