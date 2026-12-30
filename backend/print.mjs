const esc = (s) =>
  String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const link = (href, label) =>
  '<a href="' + esc(href) + '">' + esc(label) + " ↗</a>";
const weather = (w) =>
  w && !w.unavailable
    ? `<b>${esc(w.city)} · ${esc(w.day)}</b><strong>${esc(w.low)}° / ${esc(w.high)}°C</strong>Rain ${esc(w.rain)}% · ${link("https://open-meteo.com/", "Open-Meteo")}`
    : "";
const diagrams = [
  [
    "Retrieval-augmented generation",
    "Query → Embed → Retrieve → Rerank → Generate",
    "Compare recall at a fixed document budget. When the answer is missing, inspect retrieval before changing the generator.",
    "https://arxiv.org/abs/2005.11401",
  ],
  [
    "Inside a transformer",
    "Tokens → Embeddings → Attention → MLP → Logits",
    "Residual connections carry the input around attention and feed-forward blocks. In a decoder, a causal mask prevents a position from reading future tokens.",
    "https://arxiv.org/abs/1706.03762",
  ],
];
function strips({ markets = [], conditions = [] }) {
  return (
    '<div class="strips"><div><b>MARKETS · %</b>' +
    markets
      .map(
        ({ name, change, link: url }) =>
          "<span>" +
          link(url, name) +
          ' <strong class="' +
          (change < 0 ? "down" : "") +
          '">' +
          (Number.isFinite(change)
            ? (change > 0 ? "+" : "") + change.toFixed(2) + "%"
            : "—") +
          "</strong></span>",
      )
      .join("") +
    "</div><div><b>" +
    link("https://open-meteo.com/", "WEATHER °C") +
    "</b>" +
    conditions
      .map(
        ({ name, temp }) =>
          "<span>" +
          esc(name) +
          " <strong>" +
          (Number.isFinite(temp) ? Math.round(temp) + "°" : "—") +
          "</strong></span>",
      )
      .join("") +
    "</div></div>"
  );
}
function story(r, n, executive = false) {
  const title = r.concept || r.title;
  return `<article><label>${String(n).padStart(2, "0")} &nbsp; / &nbsp; ${esc(r.type)} &nbsp; · &nbsp; ${esc(r.date)}</label><h2>${esc(title)}</h2>
 <div class="by">${link(r.link, r.source.split(" · ")[0])}</div><p>${esc(r.analysis)}</p><div class="test"><b>${executive ? "Pilot metric" : "Bench test"}</b> &nbsp;${esc(r.test)}</div></article>`;
}
export function pageHTML(issue) {
  const a3 = issue.size === "A3";
  const pages = issue.pages
    .map(({ articles: news, metrics: m }, i) => {
      const topic = news
        .filter((x) => x.concept && x.explain)
        .sort((a, b) => b.explain.length - a.explain.length)[0];
      const executive = i === 2;
      const d = executive
          ? [
              "From pilot to portfolio",
              "Baseline → Pilot → Assess → Scale",
              "Compare cost per successful task with the existing workflow. Include human review and rework. Expand only if quality and customer trust hold across customer segments.",
            ]
          : diagrams[i],
        extra = issue.extras.slice(i * 5, i * 5 + 5);
      const releases = issue.releases.slice(i * 3, i * 3 + 3);
      return `<section class="${executive ? "executive" : ""}">
 <div class="strap"><b>PERSONA OS &nbsp; / &nbsp; INTELLIGENCE DESK</b><b>${esc(issue.date)} &nbsp; • &nbsp; ${executive ? "EXECUTIVE SUMMARY" : i ? "ENGINEERING" : "FRONT PAGE"} &nbsp; / &nbsp; 0${i + 1}</b></div>
 <header><div class="seal">AI<br><em>REVIEW</em></div><h1>${executive ? "Executive Summary" : "The AI Review"}</h1><div class="forecast">${weather(issue.weather) || "<b>MODEL WEATHER</b><strong>" + m.speed + " tok/s</strong>Local throughput · Gemma 4"}</div></header>
 <div class="band">${executive ? "AI product management · Fortune 500 company news" : esc(issue.focus || "AI systems · Architecture · Research")} &nbsp; / &nbsp; ${executive ? "Leadership brief" : i ? "Inside the model" : "Research & releases"}</div>
 ${!i ? strips(issue) : ""}
 <div class="lead"><div>${story(news[0], 1 + i * 4, executive)}</div>
 <aside><label>${executive ? "Product concept" : "Did you know?"}</label><h3>${esc(topic?.concept)}</h3><p>${esc(topic?.explain)}</p>${topic ? link(topic.link, executive ? "Company announcement" : "Related research") : ""}</aside></div>
 <div class="ticker"><b>${executive ? "PORTFOLIO REVIEW" : releases.length ? "RELEASE WIRE" : "IN THIS ISSUE"}</b>${
   executive
     ? "<span>Adoption · repeat use</span><span>Economics · cost per outcome</span><span>Risk · escalation rate</span>"
     : releases.length
       ? releases
           .map(
             (r) =>
               "<span>" +
               link(r.link, r.name + " " + r.version) +
               " · " +
               esc(r.date.slice(5)) +
               "</span>",
           )
           .join("")
       : news
           .slice(1)
           .map((r) => "<span>" + link(r.link, r.concept) + "</span>")
           .join("")
 }</div>
 <div class="columns">${news
   .slice(1)
   .map((r, j) => story(r, 2 + j + i * 4, executive))
   .join("")}</div>
 <div class="bottom"><div><label>${executive ? "Decision framework" : "Architecture desk &nbsp; / &nbsp; " + link(d[3], "Paper")}</label><h3>${d[0]}</h3><div class="diagram">${d[1]
   .split(" → ")
   .map((x) => "<b>" + x + "</b>")
   .join(" → ")}</div><p>${d[2]}</p></div>
 <div class="briefs"><label>${executive ? "Company announcements" : "Further reading"}</label>${executive ? news.map((x) => "<div><b>" + esc(x.source) + "</b> " + link(x.link, x.title) + "</div>").join("") : extra.length ? extra.map((x) => "<div><b>" + esc(x.date.slice(5)) + "</b> &nbsp; " + link(x.link, x.title) + "</div>").join("") : news.map((x) => "<div>" + link(x.link, x.concept) + "</div>").join("")}</div></div>
 <footer>${executive ? "Company reports · Decisions and metrics are editorial suggestions." : i ? "AI summaries · Check claims at source · Preprints may await peer review." : "Yahoo Finance · vs prior close, may be delayed · Open-Meteo · — unavailable"} <b>Gemma 4 &nbsp; / &nbsp; ${m.output} tokens &nbsp; / &nbsp; ${m.speed} tok/s</b></footer>
 </section>`;
    })
    .join("");
  return `<!doctype html><meta charset="utf-8"><style>
 @page{size:${a3 ? "A3" : "A4"};margin:0}*{box-sizing:border-box}body{margin:0;color:#142830;background:white;font:12px/1.26 Georgia,serif}
 section{width:${a3 ? "297mm" : "210mm"};height:${a3 ? "419mm" : "296mm"};padding:${a3 ? "12mm" : "8mm"};display:flex;flex-direction:column;justify-content:space-between;break-after:page;overflow-wrap:anywhere}
 section>*{flex:none}section:last-child{break-after:auto}a{color:inherit;text-decoration:none}
 header,.strap,footer,.ticker,.band{display:flex;align-items:center;justify-content:space-between}
 .strap,footer,.band,.ticker,label,.by,.test,.diagram,.forecast,.seal{font-family:Arial,sans-serif}
 .strap,footer{font-size:.74em;padding:.55em 0;border-top:3px solid;letter-spacing:.045em}
 header{border-top:1px solid;padding:.6em 0}h1{font:bold 4.5em/.98 Georgia;margin:0;letter-spacing:-.065em}
 .executive h1{font-size:3.55em} .seal{font-size:2.25em;line-height:.68;text-align:center;font-weight:900;color:#006b63;letter-spacing:-.055em}.seal em{font-size:.36em;letter-spacing:.1em}
 .forecast{text-align:right;font-size:.74em}.forecast b,.forecast strong{display:block}.forecast strong{font-size:1.7em;color:#006b63}
 .band,.ticker{background:#132d37;color:#fff;font-size:.81em;padding:.7em;gap:1em}.band{justify-content:center;font-weight:bold;text-transform:uppercase;letter-spacing:.14em}
 .strips{font: .76em/1.6 Arial,sans-serif;border-bottom:1px solid #132d37;white-space:nowrap;font-variant-numeric:tabular-nums}
 .strips div{display:flex;justify-content:space-between;padding:.2em .5em}
 .strips div+div{border-top:1px solid #bccac8}
 .strips strong{color:#006b63}.strips .down{color:#ad4328}
 .lead,.columns,.bottom{display:grid;grid-template-columns:2fr 1fr;gap:1.2em;padding:.95em 0}
 .lead article p{column-count:2;column-gap:1.35em}.lead article p:first-letter{font-size:2.9em;float:left;line-height:.84;margin-right:.1em;color:#006b63}
 label{font-size:.78em;letter-spacing:.1em;color:#ad4328;font-weight:bold;text-transform:uppercase}
 h2,h3{line-height:1.03;letter-spacing:-.022em;margin:.25em 0 .3em}h2{font-size:1.48em}.lead h2{font-size:2.15em}h3{font-size:1.46em}
 .by,aside a{font-size:.84em;color:#006b63;font-weight:bold}.test{font-size:.85em;line-height:1.33;border-top:1px solid #a9b4b3;padding-top:.6em}.test b{color:#006b63}
 p{margin:.55em 0;text-align:justify;hyphens:auto}aside{background:#edf3ed;border-top:3px solid #006b63;padding:1em}
 .ticker{background:#e7efe9;color:#123936;border-block:1px solid #006b63;font-weight:bold}
 .columns{grid-template-columns:repeat(3,minmax(0,1fr));gap:0}
 .columns article{padding:0 .9em;border-left:1px solid #95a4a4}.columns article:first-child{border:0;padding-left:0}.columns article:last-child{padding-right:0}
 .bottom{border-top:2px solid;grid-template-columns:1fr 1.1fr;align-items:start}
 .diagram{display:flex;align-items:center;justify-content:space-between;margin:.9em 0;color:#006b63;font-size:.88em}
 .diagram b{padding:.6em .35em;background:#14373e;color:white;border-radius:3px}
 .briefs div{border-bottom:1px solid #bdc9c5;padding:.31em 0;font-size:.91em;line-height:1.13}.briefs b{color:#006b63}
 footer{padding-bottom:0;border-top:1px solid}
 </style><body lang="en">${pages}</body>`;
}
