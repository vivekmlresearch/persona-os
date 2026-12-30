import { demoHome, bindDemo } from "./demo.mjs";
import { mount, api } from "./playground.mjs";
import { showActivity } from "./activity.mjs";
import { licenses } from "./licenses.mjs";
import { mountMemory } from "./memory.mjs";
import { metrics } from "./evaluation/metrics.mjs";
import icons from "./icons.mjs";
import { agents as A, workflows as W } from "./agents/catalog.mjs";
import { execute, policies, pause } from "./orchestration/engine.mjs";
const $ = (s) => document.querySelector(s),
  html = (s, v) => ($(s).innerHTML = v);
const ico = (n) =>
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">' +
  icons[n] +
  "</svg>";
const icon = (id) =>
  ico(
    "Orbit Mail Inbox Calendar Video Newspaper Microscope BookOpen Library Folder FileText Table Presentation Code GitBranch Briefcase GraduationCap Wallet Map CloudSun ListChecks Cloud ChartColumn Brain Heart Lock ClipboardCheck Crown Users MessageSquare Book Kanban Route Coins TriangleAlert Headphones".split(
      " ",
    )[id],
  );
const pages = [
  "Command center",
  "Agent network",
  "Workflows",
  "Live traces",
  "Run history",
  "Agent registry",
  "Connectors",
  "Evaluation lab",
  "Memory",
  "Permissions",
  "Approvals",
  "Settings",
];
const glyph =
  "LayoutDashboard Network Workflow Activity History Bot Blocks FlaskConical Brain ShieldCheck FileCheck Settings".split(
    " ",
  );
const btn = (text, cmd, cls = "") =>
  `<button class="${cls}" data-cmd="${cmd}">${text}</button>`;
const options = (items, v) =>
  items
    .map(
      (a, i) =>
        `<option value="${i}" ${i == v ? "selected" : ""}>${a}</option>`,
    )
    .join("");
const tag = (t) => '<span class="tag">' + t + "</span>";
const box = (t) => "<section>" + t + "</section>";
const grid = (items) =>
  '<div class="grid">' + items.map(box).join("") + "</div>";
const row = (a, b) => `<div class="row">${a}${b}</div>`;
const empty = "<p>Run a workflow to see results here.</p>";
const checkServer =
  ["localhost", "127.0.0.1"].includes(location.hostname) ||
  location.hostname.endsWith(".run.app");
let state = JSON.parse(
    localStorage.persona || '{"disabled":[],"history":[],"focus":0}',
  ),
  page = checkServer ? 0 : 12,
  w = 0,
  p = 2,
  run,
  controller,
  events = [],
  lab = [],
  custom = [],
  mode = "Browser demo",
  live = false;
async function dispatch(ids, policy, options) {
  if (mode === "Browser demo") return execute(ids, policy, options);
  const { disabled, focus, signal, emit } = options;
  const response = await fetch("./api/run", {
    method: "POST",
    signal,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ids, policy, disabled, focus }),
  });
  if (!response.ok) throw Error(response.status);
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let tail = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) throw Error("Incomplete stream");
    const lines = (tail + value).split("\n");
    tail = lines.pop();
    for (const line of lines) {
      const { event, result } = JSON.parse(line);
      if (result) return result;
      emit(event);
    }
  }
}
const ids = () => (w === W.length ? custom : W[w].ids);
const name = () => W[w]?.name || "Custom workflow";
const names = () =>
  W.map((a) => a.name).concat(custom.length ? ["Custom workflow"] : []);
const modal = (t) => {
  html("dialog", row("<h3>PersonaOS</h3>", btn("Close", "close")) + "<br>" + t);
  $("dialog").showModal();
};
const details = (o) =>
  modal(
    "<pre>" +
      JSON.stringify(o, null, 2)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;") +
      "</pre>",
  );
const controls = () =>
  row(
    `<select aria-label="Workflow" id="flow">${options(names(), w)}</select><select aria-label="Policy" id="policy">${options(policies, p)}</select>`,
    controller
      ? btn(ico("Square") + " Stop", "stop", "danger")
      : btn(ico("Play") + " Run workflow", "run", "primary"),
  );
function graph() {
  const list = run?.ids || ids();
  let lines = "",
    nodes = "";
  list.forEach((id, i) => {
    const a = A[id - 1],
      angle = (2 * Math.PI * i) / list.length - Math.PI / 2;
    const x = 50 + 37 * Math.cos(angle),
      y = 50 + 37 * Math.sin(angle);
    const status = events.findLast((e) => e.agent === a.name)?.status;
    const parents = events.find((e) => e.agent === a.name)?.parents || [
      "Supervisor",
    ];
    for (const parent of parents) {
      const j = list.findIndex((n) => A[n - 1].name === parent);
      const theta = (2 * Math.PI * j) / list.length - Math.PI / 2;
      const sx = j < 0 ? 50 : 50 + 37 * Math.cos(theta),
        sy = j < 0 ? 50 : 50 + 37 * Math.sin(theta);
      lines += `<line x1="${sx}" y1="${sy}" x2="${x}" y2="${y}" stroke="${status === "Done" ? "#21ae95" : "#99b4c6"}" stroke-dasharray="5 4" vector-effect="non-scaling-stroke"/>`;
    }
    nodes += `<button class="node ${status === "Done" ? "done" : status === "Reading" ? "busy" : ""}" style="left:${x}%;top:${y}%" data-cmd="agent:${id}"><i>${icon(id)}</i>${a.name}${status === "Denied" ? " ×" : ""}</button>`;
  });
  return `<div class="map"><svg viewBox="0 0 100 100" preserveAspectRatio="none">${lines}</svg>${nodes}<button class="node core" style="left:50%;top:50%" data-cmd="page:3"><i>${icon(0)}</i>Supervisor</button></div>`;
}
function feed() {
  return events.length
    ? [...events]
        .reverse()
        .map((e, i) =>
          btn(
            `<i>${ico(e.status === "Done" ? "CircleCheck" : "Activity")}</i><div>${e.agent} · ${e.status}<small>${e.tool || e.output || e.source || ""}</small></div><small>${e.ms.toFixed(0)} ms</small>`,
            "event:" + (events.length - i - 1),
            "item",
          ),
        )
        .join("")
    : ids()
        .map((id) =>
          btn(
            `<i>${icon(id)}</i><div>${A[id - 1].name}<small>${A[id - 1].source}</small></div><small>Queued</small>`,
            "agent:" + id,
            "item",
          ),
        )
        .join("");
}
function results() {
  if (!run) return "";
  return box(
    row(
      "<h3>Priority brief</h3>",
      tag(Math.round(run.coverage * 100) + "% coverage · $0 · 0 tokens"),
    ) +
      (run.results
        .map((a, i) =>
          btn(
            `<i>${i + 1}</i><div><b>${a.action}</b><p>${a.finding}</p><small>Source · ${a.source} #${a.id} · priority ${a.score} · ${a.duration} ms</small></div>`,
            "agent:" + a.id,
            "item",
          ),
        )
        .join("") || "<p>No permitted evidence returned.</p>") +
      row(
        "<small>Read only · Approval unnecessary</small>",
        row(btn("Run metrics", "metrics"), btn("Review local save", "review")),
      ),
  );
}
function content() {
  if (page === 13) return licenses();
  if (!live && page === 12) return demoHome();
  if (live && (page === 12 || page === 6)) return '<div id="playground"></div>';
  switch (page) {
    case 0:
    case 1:
      return (
        `<div class="stats">${[
          ["Agents enabled", 35 - state.disabled.length, "Bot"],
          ["Workflows", names().length, "Workflow"],
          ["Last latency", run ? Math.round(run.ms) + " ms" : "—", "Clock"],
          ["Saved runs", state.history.length, "History"],
        ]
          .map(([k, v, g]) =>
            box(
              "<i>" + ico(g) + "</i><small>" + k + "</small><b>" + v + "</b>",
            ),
          )
          .join("")}</div>` +
        box(controls()) +
        '<div class="split">' +
        box(
          row(
            "<h3>Agent network</h3>",
            tag(
              controller
                ? "Running"
                : run
                  ? "Complete"
                  : ids().length + " selected",
            ),
          ) +
            '<div id="graph">' +
            graph() +
            "</div>",
        ) +
        box(
          row(
            "<h3>" +
              (events.length ? "Execution stream" : "Execution plan") +
              "</h3>",
            btn("Traces " + ico("ArrowUpRight"), "page:3"),
          ) +
            '<div class="feed">' +
            feed() +
            "</div>",
        ) +
        "</div>" +
        results() +
        (!page
          ? "<br>" +
            row("<h3>Featured workflows</h3>", btn("View all", "page:2")) +
            cards(W.slice(1, 4), 1)
          : "")
      );
    case 2:
      return btn(ico("Workflow") + " Build workflow", "build") + cards(W, 0);
    case 3:
      return box(events.length ? feed() : empty);
    case 4:
      return box(
        state.history
          .map((r, i) =>
            btn(
              "<div>" +
                r.name +
                " · " +
                r.policy +
                "<small>" +
                new Date(r.time).toLocaleString() +
                " · " +
                Math.round(r.ms) +
                " ms</small></div>Replay",
              "replay:" + i,
              "item",
            ),
          )
          .join("") || empty,
      );
    case 5:
    case 9:
      return grid(
        A.map(
          (a) =>
            row(
              "<h3>" + icon(a.id) + a.name + "</h3>",
              btn("Details", "agent:" + a.id),
            ) +
            "<p>" +
            a.instruction +
            "</p>" +
            btn(
              state.disabled.includes(a.id) ? "Enable" : "Disable",
              "toggle:" + a.id,
            ),
        ),
      );
    case 6:
      return grid(
        [...new Set(A.map((a) => a.source))].map(
          (s) =>
            row("<h3>" + s + "</h3>", tag("Synthetic")) +
            "<p>Read fixture · $0</p><small>Offline · No credentials or sync</small>",
        ),
      );
    case 7:
      return box(
        `<select aria-label="Workflow" id="flow">${options(names(), w)}</select><p>Compare ${policies.length} policies in your browser. Includes synthetic wait time. Coverage measures returned sources.</p>` +
          btn("Compare policies", "compare", "primary") +
          lab
            .map(
              (r) =>
                `<div class="item"><div>${r.policy}<small>${r.results.length} findings · ${Math.round(r.ms)} ms · $0</small></div><progress value="${r.coverage}"></progress>${Math.round(100 * r.coverage)}%</div>`,
            )
            .join(""),
      );
    case 8:
      return (
        (live ? '<div id="personal"></div>' : "") +
        box(
          `<h3>Remember a priority</h3><p>Give this agent three extra ranking points in future runs on this browser.</p><select id="focus">${options(["No preference", ...A.map((a) => a.name)], state.focus)}</select>` +
            btn("Forget preference", "forget"),
        )
      );
    case 10:
      return box(
        state.pending
          ? "<h3>Save " +
              state.pending.name +
              " in this browser?</h3><p>Includes synthetic evidence, preference and trace. Keeps the latest 20 approved runs.</p>" +
              row(
                btn("Reject", "reject"),
                btn("Approve save", "approve", "primary"),
              )
          : "No pending saves.",
      );
    case 11:
      return box(
        "<h3>Browser storage</h3><p>Only approved traces and settings persist here.</p>" +
          btn("Toggle theme", "theme") +
          btn("Clear browser data", "clear", "danger"),
      );
  }
}
function cards(list, start) {
  return grid(
    list.map(
      (a, i) =>
        row(
          "<i>" + icon(a.ids[0]) + "</i>",
          btn("Open " + ico("ChevronRight"), "flow:" + (start + i)),
        ) +
        "<h3>" +
        a.name +
        "</h3><small>" +
        a.ids.length +
        " specialists</small>",
    ),
  );
}
function render() {
  document.body.classList.toggle("dark", !!state.dark);
  html(
    "aside",
    '<div class="logo">' +
      ico("Orbit") +
      "PersonaOS</div>" +
      pages
        .map(
          (n, i) =>
            (({
              0: "<small>Workspace</small>",
              5: "<small>Intelligence</small>",
              9: "<small>Control</small>",
            })[i] || "") +
            (i === 0
              ? btn(
                  ico("FlaskConical") + "Agent Playground",
                  "page:12",
                  page === 12 ? "active" : "",
                )
              : "") +
            btn(ico(glyph[i]) + n, "page:" + i, i === page ? "active" : ""),
        )
        .join("") +
      btn(
        ico("FileCheck") + "License & technology",
        "page:13",
        page === 13 ? "active" : "",
      ),
  );
  html(
    "header",
    '<button id="menu" data-cmd="menu" aria-label="Navigation">' +
      ico("Menu") +
      "</button>Workspace / " +
      (page === 12
        ? "Agent Playground"
        : page === 13
          ? "License & technology"
          : pages[page]) +
      row(
        tag(
          "● " +
            mode +
            (live && [6, 8, 12].includes(page)
              ? " · Live sources"
              : " · Synthetic"),
        ) + (live ? '<a href="/connect">Connect Apps</a>' : ""),
        (controller ? btn("Stop", "stop", "danger") : "") +
          btn(ico(state.dark ? "Sun" : "Moon") + " Theme", "theme"),
      ),
  );
  html(
    "article",
    "<h1>" +
      (page === 12
        ? "Agent Playground"
        : page === 13
          ? "License & technology"
          : pages[page]) +
      "</h1><p>" +
      [
        "Coordinate agents and inspect their work.",
        "Select an agent to inspect its evidence.",
        "Choose a scenario or assemble your own team.",
        "Inspect tool calls, dependencies and outputs.",
        "Inspect stored results and replay workflow traces without calling tools.",
        "Inspect capabilities and control access.",
        live
          ? "Manage live connections for Agent Playground. Sample workflows remain separate."
          : "All sources use offline sample records.",
        "Compare orchestration strategies.",
        live
          ? "Your local profile, long-term memories and daily conversation audit."
          : "Manage your local preferences.",
        "Control access to synthetic records.",
        "Review local persistence requests.",
        "Personalize this device.",
        "Use live sources or a reasoning model. Conversations are saved locally under Memory.",
        "Model licenses, development tools and external services used by PersonaOS.",
      ][page] +
      "</p><br>" +
      (live && [3, 4].includes(page)
        ? '<section id="activity"></section><br>'
        : "") +
      content(),
  );
  if ($("#demoQuestion"))
    bindDemo(W, (index) => {
      if (!controller) {
        w = index;
        window.scrollTo(0, 0);
        play();
      }
    });
  else if ($("#playground")) mount($("#playground"), page === 6);
  document.body.classList.toggle("play-home", page === 12);
  if ($("#personal")) mountMemory($("#personal"));
  if ($("#activity")) showActivity($("#activity"), page === 3, details);
}

function refresh() {
  if ($(".feed")) {
    html(".feed", feed());
    html("#graph", graph());
  } else if (page === 3) render();
}
function reset() {
  run = null;
  events = [];
  lab = [];
}
async function play(replay) {
  controller = new AbortController();
  const signal = controller.signal;
  reset();
  page = 0;
  render();
  try {
    if (replay) {
      for (const e of replay.events) {
        await pause(130);
        signal.throwIfAborted();
        events.push(e);
        refresh();
      }
      run = replay;
    } else {
      const result = await dispatch(ids(), policies[p], {
        ...state,
        delay: 410,
        signal,
        emit: (e) => {
          events.push(e);
          refresh();
        },
      });
      run = { ...result, name: name(), mode };
    }
  } catch (e) {
    if (!signal.aborted)
      modal("Execution interrupted. Check the server and retry.");
    reset();
  } finally {
    controller = null;
    render();
  }
}
async function logAction(kind, payload) {
  if (!live) return;
  try {
    await api({ action: "log", kind, payload });
  } catch {
    modal("The local audit record could not be written. Check storage.");
  }
}
document.onchange = (e) => {
  if (controller) {
    render();
    return;
  }
  const v = +e.target.value;
  switch (e.target.id) {
    case "flow":
      w = v;
      reset();
      break;
    case "policy":
      p = v;
      reset();
      break;
    case "focus":
      state.focus = v;
      logAction("focus", { agent: v });
      const { pending, ...prefs } = state;
      localStorage.persona = JSON.stringify(prefs);
      break;
    default:
      return;
  }
  render();
};
document.onclick = async (e) => {
  const cmd = e.target.closest("[data-cmd]")?.dataset.cmd;
  if (!cmd) return;
  const [key, num] = cmd.split(":"),
    id = +num;
  if (
    controller &&
    !["menu", "page", "agent", "event", "close", "stop", "theme"].includes(key)
  )
    return modal("Stop the current execution before making changes.");
  switch (key) {
    case "menu":
      return $("aside").classList.toggle("open");
    case "close":
      return $("dialog").close();
    case "page":
      if (live)
        history.replaceState(
          null,
          "",
          id === 12 ? "/#playground" : id === 8 ? "/#memory" : "/",
        );
      page = id;
      $("aside").classList.remove("open");
      break;
    case "theme":
      state.dark = !state.dark;
      break;
    case "flow":
      w = id;
      page = 0;
      reset();
      break;
    case "run":
      return play();
    case "stop":
      return controller?.abort();
    case "agent":
      return details({
        ...A[id - 1],
        enabled: !state.disabled.includes(id),
        trace: events.filter((e) => e.agent === A[id - 1].name),
      });
    case "event":
      return details(events[id]);
    case "toggle":
      logAction("toggle", { agent: id, enabled: state.disabled.includes(id) });
      state.disabled = state.disabled.includes(id)
        ? state.disabled.filter((x) => x !== id)
        : [...state.disabled, id];
      reset();
      break;
    case "review":
      if (
        state.pending &&
        state.pending !== run &&
        !confirm("Replace pending save?")
      )
        return;
      state.pending = run;
      page = 10;
      render();
      return;
    case "approve":
      await logAction("approve", { run: state.pending.run });
      state.history = [
        state.pending,
        ...state.history.filter((r) => r.run !== state.pending.run),
      ].slice(0, 20);
    case "reject":
      if (key === "reject")
        await logAction("reject", { run: state.pending?.run });
      delete state.pending;
      page = 4;
      break;
    case "metrics":
      return details(metrics(run));
    case "forget":
      logAction("forget", { preference: "focus" });
      state.focus = 0;
      break;
    case "clear":
      if (confirm("Clear approved history and settings?")) {
        await logAction("clear", { scope: "browser only" });
        localStorage.removeItem("persona");
        location.reload();
      }
      return;
    case "archive":
    case "replay": {
      const saved =
        key === "archive" ? await api({ action: "activity", seq: id }) : null;
      if (
        saved &&
        (saved.category !== "Workflow" || saved.status !== "Complete")
      )
        return;
      const r = saved ? saved.payload : state.history[id];
      if (live) logAction(key, { run: r.run });
      w = W.findIndex((a) => a.name === r.name);
      if (w < 0) {
        custom = r.ids;
        w = W.length;
      }
      p = policies.indexOf(r.policy);
      return play(r);
    }
    case "build":
      return modal(
        "<h3>Choose 1–8 specialists</h3>" +
          A.map(
            (a) =>
              '<label><input type="checkbox" value="' +
              a.id +
              '">' +
              a.name +
              "</label><br>",
          ).join("") +
          btn("Use selection", "use"),
      );
    case "use": {
      const selection = [...document.querySelectorAll("dialog :checked")].map(
        (a) => +a.value,
      );
      if (!selection.length || selection.length > 8)
        return alert("Select 1–8 agents");
      custom = selection;
      w = W.length;
      page = 0;
      reset();
      $("dialog").close();
      break;
    }
    case "compare": {
      lab = [];
      controller = new AbortController();
      try {
        for (const policy of policies) {
          render();
          lab.push(
            await execute(ids(), policy, {
              ...state,
              signal: controller.signal,
              delay: 20,
            }),
          );
        }
      } catch (e) {
        if (!controller.signal.aborted) throw e;
      } finally {
        await logAction("compare", {
          workflow: name(),
          results: lab.map((x) => ({
            policy: x.policy,
            ms: x.ms,
            coverage: x.coverage,
            events: x.events,
          })),
        });
        controller = null;
        render();
      }
      return;
    }
  }
  const { pending, ...persist } = state;
  localStorage.persona = JSON.stringify(persist);
  render();
  window.scrollTo(0, 0);
};
render();
if (checkServer) {
  fetch("./api/health")
    .then((r) => r.json())
    .then((info) => {
      mode = info.mode;
      live = info.playground && location.hostname === "127.0.0.1";

      if (live && (!location.hash || location.hash === "#playground"))
        page = 12;
      if (live && location.hash === "#memory") page = 8;
      render();
    })
    .catch(() => {
      page = 12;
      render();
    });
}
