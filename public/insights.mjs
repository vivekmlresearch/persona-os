const seconds = (ms) => (ms == null ? "—" : (ms / 1000).toFixed(2) + " s");
export function measure(m) {
  if (!m) return "";
  return (
    '<div class="run-score"><b>' +
    m.status +
    "</b><span>" +
    seconds(m.ms) +
    " total</span><span>" +
    seconds(m.inferenceMs) +
    " inference</span><span>" +
    (m.speed ?? "—") +
    " tok/s</span><span>" +
    m.words +
    " words</span><span>" +
    (m.coverage == null ? "—" : m.coverage + "%") +
    " term match</span><span>" +
    (m.citations ?? "—") +
    " cited</span></div>"
  );
}
export function dashboard(root, api, esc) {
  root.innerHTML = `<section id="performance"><div class="row"><h3>Recent performance</h3><small>Last three turns · this computer</small></div>
 <div id="metricsTable"></div>
 <details><summary>How to read these metrics</summary><p>Total includes orchestration and retrieval. Inference measures elapsed model calls including prompt processing, planning and decoding. Speed divides reported output tokens by model-call seconds. Term match measures the share of distinct prompt words of at least three characters in the answer, excluding common terms. Cited counts distinct valid numbered references against the records shown. These checks measure text overlap and attribution, not truth. A dash indicates unavailable data.</p></details></section>
 <section id="press"><div class="row"><div><small>PERSONAL EDITION &nbsp; / &nbsp; THREE-PAGE PDF</small><h2>The AI Review</h2></div><button id="printIssue" class="primary">Generate newspaper</button></div>
 <p>Two pages of technical AI coverage and an Executive Summary on AI product strategy at Fortune 500 companies. Gemma writes locally using your focus and preferences.</p>
 <div class="row"><label>Paper size<select id="sheet"><option>A4</option><option>A3</option></select></label><label>Optional city for weather<input id="newsCity" maxlength="60" placeholder="City sent to Open-Meteo"></label></div>
 <label>Edition focus<input id="focusNews" maxlength="120" placeholder="Use my profile, or enter topics such as agent memory and inference"></label>
 <div role="status" id="pressStatus"></div><details id="archives"><summary>Edition archive</summary><div id="issues"></div></details></section>`;
  const get = (id) => root.querySelector("#" + id);
  async function refresh() {
    const dest = get("metricsTable");
    try {
      const { rows } = await api({
        action: "memory",
        memory: { op: "metrics" },
      });
      dest.innerHTML = rows.length
        ? '<div class="metric-scroll"><table><thead><tr>' +
          [
            "Request / model",
            "Outcome",
            "Total",
            "Inference",
            "Tok/s",
            "Tokens in / out",
            "Term match",
            "Cited",
          ]
            .map((x) => "<th>" + x + "</th>")
            .join("") +
          "</tr></thead><tbody>" +
          rows
            .map(
              (m) =>
                "<tr><td><b>" +
                esc(m.question) +
                "</b><small>" +
                esc(m.model.replace("lmstudio:", "")) +
                " · " +
                esc(new Date(m.stamp).toLocaleString()) +
                '</small></td><td><span class="signal ' +
                (m.status === "Complete"
                  ? "yes"
                  : m.status === "Failed"
                    ? "bad"
                    : "warn") +
                '">' +
                esc(m.status) +
                "</span></td><td>" +
                (m.legacy ? "≈ " : "") +
                seconds(m.ms) +
                "</td><td>" +
                seconds(m.inferenceMs) +
                "</td><td><b>" +
                (m.speed ?? "—") +
                "</b></td><td>" +
                (m.input ?? "—") +
                " / " +
                (m.output ?? "—") +
                "</td><td>" +
                (m.coverage == null ? "—" : m.coverage + "%") +
                "</td><td>" +
                (m.citations ?? "—") +
                "</td></tr>",
            )
            .join("") +
          "</tbody></table></div>"
        : "<p>Your next chat will start this comparison.</p>";
    } catch {
      dest.textContent = "Could not load metrics.";
    }
  }
  const issue = (op, options = {}) =>
    api({ action: "edition", op, ...options });
  async function list() {
    try {
      const { issues } = await issue("list");
      get("issues").innerHTML =
        issues
          .map(
            (x) =>
              '<div class="row record"><div><b>' +
              esc(x.focus || "AI research") +
              "</b><small>" +
              esc(new Date(Number(x.id.slice(0, 13))).toLocaleString()) +
              " · " +
              esc(x.cloud) +
              '</small></div><button data-issue="' +
              esc(x.id) +
              '">Open PDF</button></div>',
          )
          .join("") || "<p>No archived issues yet.</p>";
    } catch {
      get("issues").textContent = "Archive unavailable.";
    }
  }
  get("issues").onclick = async (e) => {
    const id = e.target.dataset.issue;
    if (!id) return;
    const tab = window.open("about:blank", "_blank");
    try {
      const { pdf } = await issue("open", { id });
      const url = URL.createObjectURL(
        new Blob([Uint8Array.from(atob(pdf), (c) => c.charCodeAt(0))], {
          type: "application/pdf",
        }),
      );
      if (tab) {
        tab.opener = null;
        tab.location.replace(url);
      } else {
        const a = document.createElement("a");
        a.href = url;
        a.download = id + ".pdf";
        a.click();
      }
      setTimeout(() => URL.revokeObjectURL(url), 300000);
    } catch {
      tab?.close();
      get("pressStatus").textContent = "PDF unavailable.";
    }
  };
  get("printIssue").onclick = async (e) => {
    const b = e.target,
      dest = get("pressStatus");
    b.disabled = true;
    dest.textContent =
      "Reading sources and composing three pages locally. This may take several minutes.";
    try {
      const result = await issue("generate", {
        focus: get("focusNews").value,
        size: get("sheet").value,
        city: get("newsCity").value,
      });
      if (result.error) {
        dest.textContent = result.error;
        return;
      }
      dest.innerHTML =
        "<p>Archived · " +
        esc(result.cloud) +
        "</p>" +
        result.metrics
          .map((m, i) => "<b>Page " + (i + 1) + "</b>" + measure(m))
          .join("");
      await list();
      get("archives").open = true;
    } catch {
      dest.textContent =
        "Check the archive before retrying. Generation could not be confirmed.";
    } finally {
      b.disabled = false;
    }
  };
  refresh();
  list();
  return refresh;
}
