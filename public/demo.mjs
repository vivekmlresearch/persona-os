const repo = "https://github.com/vivekmlresearch/persona-os";
export function demoHome() {
  return `<div id="playground" class="showcase">
<div id="supervisor"><form id="route">
<div class="hero">
<h1>Ask <span>PersonaOS</span></h1>
<div class="promptBox">
<textarea id="demoQuestion" aria-label="Sample workflow request" rows="2" maxlength="300" placeholder="Try a morning briefing, a release review or a research update…"></textarea>
<div class="promptBar"><select id="scenarioPicker" aria-label="Sample workflow"></select><button type="button" data-cmd="page:2">All workflows →</button></div>
</div>
<button class="primary" type="submit">Run request</button>
<div class="shortcuts"><a href="#morning-edition">Watch demo · 48 s ↓</a><button type="button" data-example="0">Morning briefing</button><button type="button" data-example="1">Prepare for a meeting</button><button type="button" data-example="5">Review a release</button></div>
<small>Runs sample workflows in this browser. No account access or live model. <a href="${repo}#getting-started">Run locally with your data ↗</a></small>
</div>
</form></div>
<div class="demo-grid">
<section class="edition"><small>AI NEWSPAPER &nbsp; / &nbsp; SAMPLE EDITION</small>
<h2>The AI Review</h2>
<p>Two pages of AI research and engineering, plus an Executive Summary for product leaders.</p>
<div class="covers">${["Research", "Engineering", "Executive Summary"].map((name, i) => `<a href="./showcase/page-${i + 1}.png"><img alt="" src="./showcase/page-${i + 1}.png">${name}</a>`).join("")}</div>
<a href="./showcase/sample-newspaper.pdf">Open three-page PDF ↗</a></section>
<section><small>MODEL COMPARISON &nbsp; / &nbsp; RECORDED RUN</small>
<h2>Local inference</h2>
<p>“What is a KV cache? Answer in a single sentence.”</p>
<table><thead><tr><th>Model</th><th>Inference</th><th>Tok/s</th></tr></thead><tbody><tr><td>Gemma 4 E2B</td><td>37.52 s</td><td>7.9</td></tr><tr><td>Phi-4 Mini</td><td>94.47 s</td><td>6.5</td></tr></tbody></table>
<p>One LM Studio run per model. Generation speed varies with hardware and output length.</p>
<a href="${repo}#local-model-benchmarking">See methodology ↗</a>
<hr><a href="./showcase/playground-demo.mp4">Watch email and calendar demo · 14 s ↗</a>
</section>
</div>
<section id="morning-edition"><h2>PersonaOS · The Morning Edition</h2>
<p>A morning briefing, inbox triage and calendar review in 48 seconds.</p>
<video controls playsinline preload="none" aria-label="PersonaOS morning walkthrough with music" poster="./showcase/morning-edition.jpg" src="./showcase/morning-edition.mp4"></video>
<a href="./showcase/morning-edition.mp4">Open video · 1080p MP4 ↗</a></section></div>`;
}
export function bindDemo(workflows, run) {
  const prompt = document.querySelector("#demoQuestion"),
    select = document.querySelector("#scenarioPicker");
  const patterns = [
    /morning|mail|inbox|briefing/,
    /meeting|calendar/,
    /research|paper|news|\\bai\\b/,
    /career|job/,
    /priority|conflict/,
    /release|deploy/,
    /board|executive/,
    /travel|trip/,
    /cloud|infra/,
    /support|ticket/,
    /handoff|hand.off/,
    /literature/,
    /budget|spend/,
    /access|permission/,
    /launch|retro/,
  ];
  for (const flow of workflows) select.add(new Option(flow.name, flow.name));
  function choose(i) {
    select.selectedIndex = i;
    prompt.value = workflows[i].name;
  }
  prompt.oninput = () => {
    const text = prompt.value.toLowerCase();
    const exact = workflows.findIndex((x) =>
      text.includes(x.name.toLowerCase()),
    );
    const i = exact >= 0 ? exact : patterns.findIndex((r) => r.test(text));
    select.selectedIndex = i < 0 ? 0 : i;
  };
  select.onchange = () => choose(select.selectedIndex);
  for (const button of document.querySelectorAll("[data-example]"))
    button.onclick = () => {
      choose(+button.dataset.example);
      prompt.focus();
    };
  prompt.onkeydown = (e) => {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      prompt.form.requestSubmit();
    }
  };
  prompt.form.onsubmit = (e) => {
    e.preventDefault();
    run(select.selectedIndex);
  };
}
