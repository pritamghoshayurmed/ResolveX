/*!
 * ResolveX chat widget.
 * <script src="https://api.example.com/widget.js" data-key="pk_live_..." async></script>
 * Optional: data-api="https://api.example.com" (defaults to the script's origin).
 */
(function () {
  "use strict";
  var script = document.currentScript || document.querySelector("script[data-key]");
  if (!script || window.__resolvexWidget) return;
  window.__resolvexWidget = true;

  var KEY = script.getAttribute("data-key");
  var API = (script.getAttribute("data-api") || new URL(script.src).origin).replace(/\/+$/, "");
  var STORE = "resolvex:" + KEY;
  var state = { token: null, conversationId: null, config: null, seen: {}, open: false, busy: false, source: null };

  function visitorId() {
    try {
      var id = localStorage.getItem(STORE + ":visitor");
      if (!id) {
        id = "v_" + Math.random().toString(36).slice(2) + Date.now().toString(36);
        localStorage.setItem(STORE + ":visitor", id);
      }
      return id;
    } catch (e) { return undefined; }
  }

  function api(path, opts) {
    opts = opts || {};
    var headers = { "Content-Type": "application/json" };
    if (state.token) headers.Authorization = "Bearer " + state.token;
    return fetch(API + path, { method: opts.method || "GET", headers: headers, body: opts.body ? JSON.stringify(opts.body) : undefined })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (data) {
          if (!r.ok) { var err = new Error((data.error && data.error.message) || "Request failed"); err.status = r.status; throw err; }
          return data;
        });
      });
  }

  // ---- UI (shadow DOM keeps host-page CSS out)
  var host = document.createElement("div");
  host.style.cssText = "position:fixed;z-index:2147483000;bottom:20px;right:20px;";
  var root = host.attachShadow({ mode: "open" });
  root.innerHTML =
    '<style>' +
    ':host{all:initial}*{box-sizing:border-box;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif}' +
    '.btn{width:56px;height:56px;border-radius:50%;border:0;cursor:pointer;color:#fff;box-shadow:0 6px 20px rgba(0,0,0,.2);font-size:24px}' +
    '.panel{display:none;flex-direction:column;width:360px;max-width:calc(100vw - 40px);height:520px;max-height:calc(100vh - 100px);background:#fff;border-radius:16px;box-shadow:0 12px 40px rgba(0,0,0,.2);overflow:hidden;margin-bottom:12px}' +
    '.panel.open{display:flex}.head{padding:14px 16px;color:#fff;font-weight:600;font-size:15px}' +
    '.log{flex:1;overflow-y:auto;padding:12px;background:#f7f8fb;display:flex;flex-direction:column;gap:8px}' +
    '.m{max-width:85%;padding:9px 12px;border-radius:12px;font-size:14px;line-height:1.4;white-space:pre-wrap;word-wrap:break-word}' +
    '.user{align-self:flex-end;color:#fff}.assistant,.human{align-self:flex-start;background:#fff;border:1px solid #e5e7eb;color:#111827}' +
    '.human{border-color:#a7f3d0}.tag{font-size:11px;color:#059669;margin-bottom:2px}' +
    '.note{align-self:center;font-size:12px;color:#6b7280}.chips{display:flex;flex-wrap:wrap;gap:6px;padding:0 12px 8px;background:#f7f8fb}' +
    '.chip{border:1px solid #d1d5db;background:#fff;border-radius:999px;padding:5px 10px;font-size:12px;cursor:pointer}' +
    'form{display:flex;border-top:1px solid #e5e7eb}input{flex:1;border:0;padding:14px;font-size:14px;outline:none}' +
    'form button{border:0;background:none;padding:0 16px;font-weight:600;cursor:pointer}' +
    '</style>' +
    '<div class="panel"><div class="head"></div><div class="log"></div><div class="chips"></div>' +
    '<form><input placeholder="Type your message…" maxlength="4000" aria-label="Message"><button type="submit">Send</button></form></div>' +
    '<div style="text-align:right"><button class="btn" aria-label="Open chat">💬</button></div>';
  var panel = root.querySelector(".panel"), log = root.querySelector(".log"), head = root.querySelector(".head");
  var chips = root.querySelector(".chips"), form = root.querySelector("form"), input = root.querySelector("input");
  var launcher = root.querySelector(".btn");

  function color() { return (state.config && state.config.appearance && (state.config.appearance.primary_color || state.config.appearance.primaryColor)) || "#2563eb"; }
  function note(text) { var d = document.createElement("div"); d.className = "note"; d.textContent = text; log.appendChild(d); log.scrollTop = log.scrollHeight; }
  function render(m) {
    if (!m || state.seen[m.id] || m.role === "system") return;
    state.seen[m.id] = true;
    var d = document.createElement("div");
    d.className = "m " + m.role;
    if (m.role === "user") d.style.background = color();
    if (m.role === "human") { var t = document.createElement("div"); t.className = "tag"; t.textContent = "Support team"; d.appendChild(t); }
    d.appendChild(document.createTextNode(m.content));
    log.appendChild(d);
    log.scrollTop = log.scrollHeight;
  }

  function stream() {
    if (!window.EventSource || state.source) return;
    state.source = new EventSource(API + "/v1/public/chat/stream?token=" + encodeURIComponent(state.token));
    state.source.addEventListener("message", function (e) { try { render(JSON.parse(e.data)); } catch (x) {} });
    state.source.addEventListener("status", function (e) {
      try { var s = JSON.parse(e.data); if (s.status === "handed_off") note("Connecting you with our team…"); if (s.status === "resolved") note("This conversation has been resolved."); } catch (x) {}
    });
    state.source.onerror = function () { state.source.close(); state.source = null; setTimeout(stream, 5000); };
  }

  function start() {
    if (state.token) return Promise.resolve();
    return api("/v1/public/widget/session", { method: "POST", body: { public_key: KEY, visitor_id: visitorId(), page_url: location.href } })
      .then(function (s) {
        state.token = s.session_token; state.conversationId = s.conversation_id; state.config = s.config;
        head.textContent = s.config.agent_name; head.style.background = color(); launcher.style.background = color();
        root.querySelector("form button").style.color = color();
        return api("/v1/public/chat/messages");
      })
      .then(function (messages) {
        messages.forEach(render);
        chips.innerHTML = "";
        if (messages.filter(function (m) { return m.role === "user"; }).length === 0) {
          (state.config.suggested_messages || []).forEach(function (text) {
            var c = document.createElement("button"); c.className = "chip"; c.type = "button"; c.textContent = text;
            c.onclick = function () { send(text); }; chips.appendChild(c);
          });
        }
        stream();
      })
      .catch(function (e) { note(e.status === 503 ? "Chat is offline right now. Please try again later." : "Chat is unavailable."); });
  }

  function send(text) {
    text = (text || "").trim();
    if (!text || state.busy) return;
    state.busy = true; chips.innerHTML = ""; input.value = "";
    var clientId = "c_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    render({ id: clientId, role: "user", content: text });
    var typing = document.createElement("div"); typing.className = "note"; typing.textContent = "…"; log.appendChild(typing);
    api("/v1/public/chat/messages", { method: "POST", body: { content: text, client_message_id: clientId } })
      .then(function (r) { state.seen[r.user_message.id] = true; render(r.assistant_message); })
      .catch(function (e) {
        if (e.status === 401) { state.token = null; if (state.source) { state.source.close(); state.source = null; } }
        note(e.message);
      })
      .then(function () { typing.remove(); state.busy = false; });
  }

  launcher.onclick = function () {
    state.open = !state.open;
    panel.classList.toggle("open", state.open);
    launcher.textContent = state.open ? "×" : "💬";
    if (state.open) start().then(function () { input.focus(); });
  };
  form.onsubmit = function (e) { e.preventDefault(); send(input.value); };

  // Pick up branding before first open.
  api("/v1/public/widget/config?key=" + encodeURIComponent(KEY)).then(function (c) {
    state.config = c; launcher.style.background = color(); head.textContent = c.agent_name; head.style.background = color();
  }).catch(function () { launcher.style.background = "#2563eb"; });

  (document.body || document.documentElement).appendChild(host);
})();
