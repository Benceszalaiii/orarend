/*! Jedlik Info — beágyazható órarend.
 *
 * Használat:
 *   <div id="orarend"></div>
 *   <script src="https://jedlik.info/embed.js"></script>
 *   <script>
 *     const tt = JedlikOrarend.mount("#orarend", { class: "13C" });
 *     tt.on("lesson-click", (e) => console.log(e.lesson));
 *     tt.setChanges([{ type: "cancel", match: { date: "2026-12-01", period: 3 } }]);
 *     tt.set({ colors: { card: "#1b1430", border: "#ff7a3d" }, palette: "mandarin" });
 *   </script>
 *
 * Szándékosan függőség és fordítás nélküli, mai böngészőkre írt JS: bármilyen oldalba
 * betehető, és amit itt olvasol, az fut le.
 */
(() => {
  var SOURCE = "jedlik-orarend";
  var script = document.currentScript;
  var BASE = script?.src ? new URL(script.src).origin : "https://jedlik.info";

  var URL_KEYS = [
    "class",
    "teacher",
    "classroom",
    "week",
    "theme",
    "palette",
    "radius",
  ];

  function mount(target, options) {
    var el =
      typeof target === "string" ? document.querySelector(target) : target;
    if (!el)
      throw new Error(`JedlikOrarend.mount: nincs ilyen elem: ${target}`);
    var opts = options || {};
    var base = opts.base || BASE;
    var autoHeight = opts.autoHeight !== false;

    var src = new URL("/embed", base);
    URL_KEYS.forEach((key) => {
      if (opts[key]) src.searchParams.set(key, String(opts[key]));
    });
    if (opts.toolbar === false) src.searchParams.set("toolbar", "0");
    if (opts.themePicker === false) src.searchParams.set("themePicker", "0");
    //* A színek a címben mennek, hogy a rács már az első képkockán a befogadó
    //* színeivel fessen, ne üzenetre várva.
    if (opts.colors)
      src.searchParams.set("colors", JSON.stringify(opts.colors));
    //* A befogadó saját eredete: a rács csak innen fogad üzenetet, és csak
    //* ide válaszol.
    src.searchParams.set("origin", window.location.origin);

    var iframe = document.createElement("iframe");
    iframe.src = src.toString();
    iframe.title = opts.title || "Órarend";
    iframe.loading = opts.loading || "lazy";
    iframe.style.width = "100%";
    iframe.style.border = "0";
    iframe.style.display = "block";
    iframe.style.colorScheme = "normal";
    if (!autoHeight || opts.height)
      iframe.style.height = opts.height || "640px";
    else iframe.style.height = "480px";
    el.appendChild(iframe);

    var targetOrigin = new URL(base).origin;
    var ready = false;
    var queue = [];
    var listeners = {};

    function send(config) {
      var message = { source: SOURCE, type: "set", config: config };
      if (!ready) queue.push(message);
      else iframe.contentWindow.postMessage(message, targetOrigin);
    }

    function emit(type, data) {
      (listeners[type] || []).forEach((fn) => {
        try {
          fn(data);
        } catch (err) {
          setTimeout(() => {
            throw err;
          });
        }
      });
    }

    function onMessage(event) {
      if (event.source !== iframe.contentWindow) return;
      if (event.origin !== targetOrigin) return;
      var data = event.data;
      if (!data || data.source !== SOURCE) return;
      if (data.type === "ready") {
        ready = true;
        queue.splice(0).forEach((m) => {
          iframe.contentWindow.postMessage(m, targetOrigin);
        });
      }
      if (data.type === "resize" && autoHeight && !opts.height) {
        iframe.style.height = `${data.height}px`;
      }
      emit(data.type, data);
    }
    window.addEventListener("message", onMessage);

    if (opts.changes) send({ changes: opts.changes });

    return {
      iframe: iframe,
      /** Részleges beállítás: { class | teacher | classroom, week, theme, toolbar, themePicker, changes, colors, palette, radius } */
      set: (config) => {
        send(config);
      },
      setChanges: (changes) => {
        send({ changes: changes || [] });
      },
      on: (type, fn) => {
        if (!listeners[type]) listeners[type] = [];
        listeners[type].push(fn);
        return () => {
          listeners[type] = (listeners[type] || []).filter((f) => f !== fn);
        };
      },
      destroy: () => {
        window.removeEventListener("message", onMessage);
        iframe.remove();
        listeners = {};
      },
    };
  }

  window.JedlikOrarend = { mount: mount };
})();
