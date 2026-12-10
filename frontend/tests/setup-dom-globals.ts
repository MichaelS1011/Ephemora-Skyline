// Node >= 22.4 defines inert `localStorage`/`sessionStorage` globals (they need
// --localstorage-file), and Vitest only copies a jsdom key over an existing Node
// global when that key is on its own allowlist - storage is not. Re-attach the
// jsdom instances so tests see the same storage as `window`.
const dom = (globalThis as { jsdom?: { window: Window } }).jsdom;

if (dom) {
  globalThis.localStorage = dom.window.localStorage;
  globalThis.sessionStorage = dom.window.sessionStorage;
}
