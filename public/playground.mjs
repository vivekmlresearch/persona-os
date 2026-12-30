const agents = {
  Gmail: "Gmail Intelligence",
  Calendar: "Upcoming events",
  Drive: "Drive file search",
  Tasks: "Task lists",
  YouTube: "Subscriptions",
  Notes: "Notes · Cloud first",
  SQLite: "Local database",
  Folder: "Local files",
};
import { supervisor } from "./coordinator.mjs";
import { dashboard, measure } from "./insights.mjs";
const hints = {
  Gmail:
    "Up to 15 inbox messages. Filter by unread, important or starred and search subject or sender. No message bodies.",
  Notes:
    "Checks Firestore first. Uses SQLite on connection failure. Reads up to 50 recent notes.",
  SQLite: "Search the 50 newest entries in .local/persona.sqlite3.",
  Folder:
    "Place UTF-8 .md or .txt files in .local/notes. First 50 files by name, up to 256 KB each. Searches the first 8,000 characters.",
  Drive: "Search up to 30 recently modified file names.",
  Tasks: "Search up to 30 list names. Individual tasks are excluded.",
  YouTube: "Search up to 30 subscribed channel names.",
  Calendar: "Search the next 30 events on your primary calendar.",
};
export const escape = (value) =>
  String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const google = ["Gmail", "Calendar", "Drive", "Tasks", "YouTube"];
export async function api(data) {
  if (!sessionStorage.personaThread)
    sessionStorage.personaThread = crypto.randomUUID();
  const response = await fetch("/api/playground", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Persona": "playground" },
    body: JSON.stringify({ ...data, thread: sessionStorage.personaThread }),
    signal: AbortSignal.timeout(
      data.action === "edition" || ["compare", "phi-only"].includes(data.brain)
        ? 1500000
        : 340000,
    ),
  });
  if (!response.ok) throw Error();
  const result = await response.json();
  if (result.auditWarning) alert(result.auditWarning);
  return result;
}
function badge(s) {
  const style =
    s === "Connected"
      ? "yes"
      : s === "Disconnected" || s === "Not configured"
        ? "off"
        : s === "Unavailable" || s === "Access denied"
          ? "bad"
          : "warn";
  return '<span class="signal ' + style + '">● ' + escape(s) + "</span>";
}
export function mount(root, only) {
  root.innerHTML =
    (only
      ? '<button data-cmd="page:12">Open Agent Playground →</button>'
      : `<section id="supervisor"></section><div id="insights"></div><div class="pg-layout"><section><h3>Run an agent</h3>
 <form id="ask"><label>Agent<select id="agent">${Object.entries(agents)
   .map(([id, label]) => '<option value="' + id + '">' + label + "</option>")
   .join("")}</select></label>
 <p id="hint"></p>
 <label>Search or ask<textarea id="question" maxlength="500" rows="3" placeholder="Show unread emails"></textarea></label>
 <label>Analysis<select id="model"><option value="TextRank">TextRank · extract highlights</option><option value="">Search &amp; rank only</option></select></label>
 <p id="modelHint"></p>
 <button class="primary" id="execute" disabled>Run agent</button></form>
 </section><section><h3>Results</h3><div aria-live="polite" id="results">Select a connected source and run a search. Leave the question blank to browse.</div></section></div>
 <section><details><summary>Add a local note</summary><form id="writeNote">
 <p>Saves only to SQLite on this computer. No automatic upload.</p>
 <label>Title<input required maxlength="200" name="title"></label>
 <label>Note<textarea required rows="4" maxlength="8000" name="body"></textarea></label>
 <button>Save to SQLite</button><p role="status" id="saved"></p></form></details></section>`) +
    `<div class="row pg-head"><h2>Connections</h2><button id="check">Refresh status</button></div>
 <p id="checked" role="status"></p><div class="grid" id="states"></div>`;
  const el = (id) => root.querySelector("#" + id);
  const refreshMetrics = only ? null : dashboard(el("insights"), api, escape);
  const update = only
    ? null
    : supervisor(el("supervisor"), api, escape, refreshMetrics);
  let states = {},
    running = false;
  function select() {
    if (only) return;
    const app = el("agent").value;
    el("hint").textContent = hints[app];
    el("question").placeholder =
      app === "Gmail"
        ? "Show unread emails"
        : "Search by keyword or leave blank";
    const ready =
      app === "Notes"
        ? [states.SQLite, states.Firestore].includes("Connected")
        : states[app] === "Connected";
    el("execute").disabled = running || !ready;
    el("execute").textContent = running
      ? "Reading…"
      : ready
        ? "Run agent"
        : "Connect " + app + " below";
  }
  async function check() {
    el("check").disabled = true;
    el("checked").textContent = "Checking sources…";
    try {
      const status = await api({ action: "status" });
      update?.(status);
      states = status.states;
      if (!only) {
        const prev = el("model").value;
        el("model").length = 2;
        for (const name of status.models)
          el("model").add(
            new Option(
              name.startsWith("lmstudio:")
                ? "LM Studio · " + name.slice(9)
                : "Ollama · " + name,
              name,
            ),
          );
        if (status.models.includes(prev)) el("model").value = prev;
        el("modelHint").textContent =
          "TextRank quotes up to three records using word overlap. " +
          (status.models.length
            ? "Selecting a local model sends up to ten records and your question to that model on this computer. Verify its answers."
            : "No local model detected. Load one in LM Studio or Ollama and refresh status.");
      }
      el("states").innerHTML = [...google, "Firestore", "SQLite", "Folder"]
        .map((name) => {
          const s = states[name] || "Unavailable";
          let control = "";
          if (google.includes(name))
            control =
              s === "Connected"
                ? '<button data-disconnect="' + name + '">Disconnect</button>'
                : '<form action="/connect/start?app=' +
                  name +
                  '" method="post"><button>Connect</button></form>';
          else
            control =
              "<small>" +
              {
                Firestore: "Optional · persona_notes",
                SQLite: ".local/persona.sqlite3",
                Folder: ".local/notes",
              }[name] +
              "</small>";
          return (
            '<section><div class="row"><h3>' +
            name +
            "</h3>" +
            badge(s) +
            "</div>" +
            control +
            "</section>"
          );
        })
        .join("");
      el("checked").textContent =
        "Checked at " +
        new Date().toLocaleTimeString() +
        ". Google sessions expire within an hour. Disconnect clears local access.";
    } catch {
      states = {};
      el("states").replaceChildren();
      el("checked").textContent =
        "Could not verify connections. Refresh to retry.";
    } finally {
      el("check").disabled = false;
      select();
    }
  }
  el("check").onclick = check;
  el("states").onclick = async (e) => {
    const app = e.target.dataset.disconnect;
    if (!app) return;
    e.target.disabled = true;
    try {
      await api({ action: "disconnect", app });
      if (!only) el("results").replaceChildren();
      await check();
    } catch {
      el("checked").textContent = "Disconnect failed. Please retry.";
      e.target.disabled = false;
    }
  };
  if (!only) {
    el("agent").onchange = () => {
      el("results").replaceChildren();
      el("question").value = "";
      select();
    };
    el("ask").onsubmit = async (e) => {
      e.preventDefault();
      if (running || el("execute").disabled) return;
      const out = el("results"),
        app = el("agent").value,
        model = el("model").value,
        start = performance.now();
      running = true;
      select();
      out.textContent = "Reading " + app + "…";
      for (const node of el("ask").elements) node.disabled = true;
      el("states").inert = true;
      try {
        const data = await api({
          action: "run",
          app,
          question: el("question").value,
          model,
        });
        refreshMetrics();
        if (!data.results) {
          out.textContent = data.error;
          await check();
          return;
        }
        out.innerHTML =
          measure(data.metrics) +
          "<p>" +
          escape(data.detail) +
          "</p><small>Source · " +
          escape(data.source) +
          " → " +
          data.scanned +
          " read → " +
          data.results.length +
          " shown · " +
          Math.round(performance.now() - start) +
          " ms</small>" +
          (data.error ? "<p>" + escape(data.error) + "</p>" : "") +
          (data.answer
            ? "<h3>" +
              escape(model) +
              '</h3><p class="excerpt">' +
              escape(data.answer) +
              "</p>"
            : "") +
          (data.results.length
            ? data.results
                .map(
                  (r, i) =>
                    '<div class="record"><b>[' +
                    (i + 1) +
                    "] " +
                    escape(r.title) +
                    '</b><p class="excerpt">' +
                    escape(r.body) +
                    "</p><small>" +
                    escape(r.reason) +
                    "</small></div>",
                )
                .join("")
            : "<p>No matching records in this selection.</p>");
      } catch {
        out.textContent = "Read failed. Check the source and retry.";
      } finally {
        for (const node of el("ask").elements) node.disabled = false;
        el("states").inert = false;
        running = false;
        select();
      }
    };
    el("writeNote").onsubmit = async (e) => {
      e.preventDefault();
      const form = e.target;
      const button = form.querySelector("button");
      button.disabled = true;
      try {
        const data = await api({
          action: "save",
          ...Object.fromEntries(new FormData(form)),
        });
        el("saved").textContent =
          data.error || "Saved. Choose Local database to search this note.";
        if (data.ok) form.reset();
      } catch {
        el("saved").textContent = "Save could not be confirmed.";
      } finally {
        button.disabled = false;
      }
    };
    select();
  }
  check();
}
