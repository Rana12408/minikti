// Sayfa ile telefon arasındaki köprü. Karşılığı: src/handlers.js
let nextId = 1;
const waiting = new Map();
const listeners = new Map();

window.__fromNative = (msg) => {
  if (msg.event) return listeners.get(msg.event)?.(msg.data);
  const w = waiting.get(msg.id);
  if (!w) return;
  waiting.delete(msg.id);
  if (msg.error) w.reject(new Error(msg.error));
  else w.resolve(msg.data);
};

export function call(op, args = {}) {
  return new Promise((resolve, reject) => {
    const id = nextId++;
    waiting.set(id, { resolve, reject });
    window.ReactNativeWebView.postMessage(JSON.stringify({ id, op, args }));
  });
}

export const on = (event, fn) => listeners.set(event, fn);
