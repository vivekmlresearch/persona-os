import { measure } from "./insights.mjs";
const example =
  "Pick me three best research papers about AI Agent published in Dec 2026 & send me an email";
export function supervisor(root, api, escape, refreshMetrics) {
  root.innerHTML = `<form id="route">
 <div class="hero">
 <h1>Ask <span>PersonaOS</span></h1>
 <div class="promptBox">
 <textarea aria-label="What would you like to do?" required maxlength="2000" rows="2" placeholder="Ask a question, find papers, or prepare an email…"></textarea>
 <div class="promptBar"><select id="brain" aria-label="Brain"><option value="rules">Local tools · no LLM</option></select>
 <button type="button" id="newChat">New conversation</button></div></div>
 <button class="primary" type="submit" disabled>Run request</button>
 <div class="shortcuts"><button type="button" id="example">Try research + email</button>
 <button type="button" id="jumpPress">AI newspaper</button><button type="button" data-cmd="page:8">Memory</button></div>
 <small>Paper searches use OpenAlex by default. Review emails before sending. Chats are saved locally.</small>
 </div>
 <details id="preferences"><summary>Sources, permissions &amp; model settings</summary>
  <p id="availability"></p><p id="thread"></p>
 <div id="aiOptions" hidden>
 <label><input type="checkbox" id="useContext"> Include my profile, matched memories and up to four recent turns</label>
 <fieldset><legend>Allow read tools for this request</legend><div id="readTools"></div></fieldset>
 <label id="cloudLabel" hidden><input type="checkbox" id="cloudConsent"> Send prompt, selected context and authorized results to Gemini. Charges may apply.</label>
 </div>
 <label>Paper search<select id="paperProvider"><option value="openalex">OpenAlex</option><option value="google" disabled>Google Search + OpenAlex · needs Gemini</option><option value="off">Off · no external paper search</option></select></label>
 </details></form><div id="grant"></div><div id="turnStats"></div><div aria-live="polite" id="outcome"></div>`;
  const find = (s) => root.querySelector(s),
    form = find("#route"),
    input = find("textarea"),
    out = find("#outcome"),
    provider = find("#paperProvider"),
    brain = find("#brain");
  let version = 0,
    initialized = false;
  find("#jumpPress").onclick = () =>
    document
      .querySelector("#press")
      ?.scrollIntoView({ behavior: "smooth", block: "center" });
  input.onkeydown = (e) => {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      if (!find('[type="submit"]').disabled) form.requestSubmit();
    }
  };

  const clear = () => {
    version++;
    out.replaceChildren();
    find("#turnStats").replaceChildren();
  };
  form.oninput = clear;
  const configure = () => {
    const trial = ["compare", "phi-only"].includes(brain.value);
    let tip = find("#comparisonHint");
    if (!tip) {
      tip = document.createElement("p");
      tip.id = "comparisonHint";
      find(".hero").append(tip);
    }
    tip.hidden = !trial;
    tip.textContent =
      "Prompt only · no tools or memory. LM Studio switches models sequentially and restores Gemma. Allow several minutes.";
    find("#preferences").hidden = trial;
    find("#aiOptions").hidden = trial || brain.value === "rules";
    find("#cloudLabel").hidden = brain.value !== "gemini";
    if (brain.value === "gemini") find("#preferences").open = true;
    find("#cloudConsent").required = brain.value === "gemini";
    find("#cloudConsent").checked = false;
    root
      .querySelectorAll("#readTools input")
      .forEach((x) => (x.checked = false));
  };
  brain.onchange = configure;
  find("#newChat").onclick = () => {
    sessionStorage.personaThread = crypto.randomUUID();
    input.value = "";
    clear();
    configure();
    find("#thread").textContent =
      "Conversation " + sessionStorage.personaThread.slice(0, 8);
    out.textContent =
      "New conversation started. Previous turns remain in Memory.";
  };
  find("#example").onclick = () => {
    clear();
    input.value = example;
    input.focus();
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    const n = ++version,
      button = find('[type="submit"]');
    button.disabled = true;
    find("#newChat").disabled = true;
    out.textContent = "Planning and checking live sources…";
    if (["compare", "phi-only"].includes(brain.value))
      out.textContent =
        "Running locally. Please keep this page open while LM Studio switches models…";
    try {
      const r = await api({
        action: "prompt",
        question: input.value,
        provider: provider.value,
        brain: brain.value,
        context: find("#useContext").checked,
        consent: find("#cloudConsent").checked,
        allowed: Array.from(
          root.querySelectorAll("#readTools input:checked"),
          (x) => x.value,
        ),
        research: provider.value !== "off",
      });
      refreshMetrics();
      if (n !== version) return;
      if (r.comparison) {
        out.innerHTML =
          "<h3>Local inference · same prompt</h3><p>Inference time excludes model loading. Total time includes switching. Reported tokens may include reasoning.</p>" +
          (r.warning ? "<p>" + escape(r.warning) + "</p>" : "") +
          '<div class="grid">' +
          r.comparison
            .map(
              (row) =>
                "<section><h3>" +
                escape(row.model.replace("lmstudio:", "")) +
                "</h3>" +
                measure(row.metrics) +
                "<small>" +
                escape(row.usage?.input ?? "—") +
                " input · " +
                escape(row.usage?.output ?? "—") +
                ' output tokens</small><p class="excerpt">' +
                escape(row.answer || row.error) +
                "</p></section>",
            )
            .join("") +
          "</div>";
        return;
      }
      find("#turnStats").innerHTML =
        measure(r.metrics) +
        (r.notice ? "<p>" + escape(r.notice) + "</p>" : "");
      if (r.error) {
        out.textContent = r.error;
        return;
      }
      if (r.answer && !r.results) {
        out.innerHTML =
          '<div class="record"><b>' +
          escape(r.model || "PersonaOS") +
          '</b><p class="excerpt">' +
          escape(r.answer) +
          "</p><small>" +
          escape(r.trace?.join(" → ")) +
          (r.usage
            ? " · " +
              r.usage.input +
              " input / " +
              r.usage.output +
              " output tokens"
            : "") +
          "</small></div>";
        if (!r.papers) return;
      }
      if (!r.answer || r.results)
        out.innerHTML =
          '<div class="record"><b>Execution trace</b><p>' +
          r.trace.map(escape).join(" · ") +
          "</p></div>";
      if (r.results) {
        out.innerHTML +=
          "<p>" +
          escape(r.detail) +
          " " +
          escape(r.source) +
          " · " +
          r.scanned +
          " read · " +
          r.results.length +
          ' shown</p><p class="excerpt">' +
          escape(r.answer) +
          "</p>" +
          r.results
            .map(
              (x) =>
                '<div class="record"><b>' +
                escape(x.title) +
                "</b><p>" +
                escape(x.body) +
                "</p></div>",
            )
            .join("");
        return;
      }
      if (r.suggestions) {
        const frame = document.createElement("iframe");
        frame.setAttribute(
          "sandbox",
          "allow-popups allow-popups-to-escape-sandbox",
        );
        frame.title = "Google Search suggestions";
        frame.style.width = "100%";
        frame.referrerPolicy = "no-referrer";
        frame.srcdoc = r.suggestions;
        out.append(frame);
      }
      const list = document.createElement("div");
      out.append(list);
      list.innerHTML =
        "<h3>Research shortlist</h3><p>Ranked by topic match, paper type and citation count. Google Search matches receive extra weight when enabled.</p>" +
        (r.papers.length < r.requested
          ? "<p>Found " +
            r.papers.length +
            " of " +
            r.requested +
            " requested papers.</p>"
          : "") +
        r.papers
          .map(
            (x, i) =>
              '<div class="record"><b>' +
              (i + 1) +
              '. <a target="_blank" rel="noopener noreferrer" href="' +
              escape(x.link) +
              '">' +
              escape(x.title) +
              "</a></b><p>" +
              escape(x.venue) +
              " · " +
              escape(x.type) +
              " · " +
              escape(x.date) +
              " · " +
              x.citations +
              " citations" +
              (x.confirmed ? " · Google Search match" : "") +
              "</p></div>",
          )
          .join("");
      const d = r.draft;
      if (!d) return;
      list.innerHTML +=
        '<div class="record"><h3>Gmail · email preview</h3><p>To · ' +
        escape(d.to || "Your connected Gmail account") +
        "</p><b>" +
        escape(d.subject) +
        '</b><p class="excerpt">' +
        escape(d.body) +
        "</p></div>";
      if (!d.approval) {
        list.insertAdjacentHTML(
          "beforeend",
          "<p>Enable Gmail sending above and run the request again. No message sent.</p>",
        );
        return;
      }
      list.insertAdjacentHTML(
        "beforeend",
        '<p>Only the latest preview is valid, for up to 10 minutes.</p><div class="row"><button class="primary" id="approveMail">Approve &amp; send to myself</button><button id="discard">Dismiss</button></div>',
      );
      find("#discard").onclick = clear;
      find("#approveMail").onclick = async (event) => {
        const actions = event.target.parentElement;
        actions.textContent = "Sending…";
        for (const el of form.elements) el.disabled = true;
        try {
          const sent = await api({ action: "deliver", approval: d.approval });
          actions.textContent = sent.sent
            ? "Gmail accepted the message for " + d.to
            : sent.error;
        } catch {
          actions.textContent =
            "Delivery unconfirmed. Check Gmail Sent before retrying.";
        } finally {
          for (const el of form.elements) el.disabled = false;
        }
      };
    } catch {
      if (n === version)
        out.textContent = "Request failed. No automatic retries.";
    } finally {
      button.disabled = false;
      find("#newChat").disabled = false;
      find("#cloudConsent").checked = false;
      root
        .querySelectorAll("#readTools input")
        .forEach((x) => (x.checked = false));
    }
  };
  return (status) => {
    find("#thread").textContent =
      "Conversation " + sessionStorage.personaThread.slice(0, 8);
    const selected = brain.value;
    brain.length = 1;
    const localBrains = status.models.filter((x) =>
      /^(gemma4(:|$)|lmstudio:)/i.test(x),
    );
    if (status.brainReady) {
      for (const model of localBrains)
        brain.add(
          new Option(
            model.startsWith("lmstudio:")
              ? "LM Studio · " + model.slice(9)
              : "Ollama · " + model,
            model,
          ),
        );
      if (status.googleSearch)
        brain.add(new Option("Gemini · cloud", "gemini"));
      if (status.pairReady) {
        if (!localBrains.includes("lmstudio:microsoft/phi-4-mini-reasoning"))
          brain.add(new Option("Microsoft Phi-4 Mini Reasoning", "phi-only"));
        brain.add(new Option("Compare · Gemma 4 + Phi-4 Mini", "compare"));
      }
    }
    if (!initialized) {
      brain.value =
        localBrains.find((m) => /^lmstudio:.*gemma-?4/i.test(m)) ||
        localBrains.find((m) => /^gemma4/.test(m)) ||
        "rules";
      initialized = true;
      find('[type="submit"]').disabled = false;
    } else if (Array.from(brain.options).some((o) => o.value === selected))
      brain.value = selected;
    find("#availability").textContent = status.brainReady
      ? "Local models · " +
        (localBrains.length
          ? localBrains.map((name) => name.replace("lmstudio:", "")).join(", ")
          : "load a model in LM Studio or Ollama and refresh status") +
        "   /   Gemini · " +
        (status.googleSearch ? "configured" : "needs API key and model")
      : "Install V0.2 brain dependencies to use models.";
    find("#readTools").innerHTML = Object.entries(status.states)
      .filter(([k, s]) => s === "Connected" && k !== "Firestore")
      .map(
        ([k]) =>
          '<label><input type="checkbox" value="' +
          escape(k) +
          '"> ' +
          escape(k) +
          "</label>",
      )
      .join("");
    configure();
    const option = provider.options[1];
    option.disabled = !status.googleSearch;
    if (status.googleSearch)
      option.textContent =
        "Google Search via Gemini + OpenAlex · may incur charges";
    find("#grant").innerHTML = status.send
      ? '<span class="signal yes">● Gmail sending authorized</span>'
      : '<form method="post" action="/connect/start?app=Gmail&amp;send=self"><button>Enable Gmail sending</button><small>Metadata + send · self only · approval required</small></form>';
  };
}
