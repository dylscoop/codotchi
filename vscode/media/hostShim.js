/**
 * hostShim.js: lets sidebar.js run outside VS Code.
 *
 * sidebar.js talks to its host via `acquireVsCodeApi().postMessage(msg)`.
 * VS Code supplies that API itself, so it never loads this file. Every other
 * webview host (the PyCharm JCEF panel, the mobile app) loads this shim before
 * sidebar.js, then sets `window.__codotchiSend = function (msg) { ... }` to
 * receive messages. Messages posted before the host attaches are queued and
 * delivered, in order, as soon as it does.
 *
 * Host → webview messages need nothing from this shim: the host calls
 * `window.postMessage(payload, "*")` and sidebar.js's "message" listener runs.
 */
(function () {
  "use strict";
  var queue = [];
  var sender = null;

  function deliver(msg) {
    try { sender(msg); } catch (e) { /* a host error must not break the webview */ }
  }

  Object.defineProperty(window, "__codotchiSend", {
    configurable: true,
    get: function () { return sender; },
    set: function (fn) {
      sender = typeof fn === "function" ? fn : null;
      if (sender !== null) {
        var pending = queue;
        queue = [];
        pending.forEach(deliver);
      }
    },
  });

  window.acquireVsCodeApi = function () {
    return {
      postMessage: function (msg) {
        if (sender !== null) { deliver(msg); } else { queue.push(msg); }
      },
      getState: function () { return {}; },
      setState: function () {},
    };
  };
})();
