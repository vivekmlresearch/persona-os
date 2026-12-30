import { randomUUID } from "node:crypto";
const drafts = new WeakMap();
const months =
  "january february march april may june july august september october november december".split(
    " ",
  );
const numbers = "zero one two three four five six seven eight nine ten".split(
  " ",
);
const clean = (value) =>
  String(value ?? "")
    .replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
const normalize = (s) =>
  clean(s)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
const gmailBase = "https://gmail.googleapis.com/gmail/v1/users/me/";
const problem = (error) => ({ error });
const authorized = (g) => g?.send && g.expires > Date.now();
export function plan(raw) {
  if (typeof raw !== "string" || !raw.trim() || raw.length > 500)
    return problem("Enter a request up to 500 characters.");
  const q = clean(raw);
  const self =
    /\b(?:send|email|mail)\s+(?:it\s+|them\s+|the results\s+)?(?:to\s+)?me\b|\bsend\s+(?:an?\s+)?e-?mail\b/i.test(
      q,
    );
  if (
    /@|\b(?:do not|don't|never|without|except|instead of|exclude)\b/i.test(q) &&
    /\b(?:send|mail|email)\b/i.test(q)
  )
    return problem(
      "Use a search alone or request delivery to yourself. Other recipients and exclusions are unsupported.",
    );
  if (!/\b(?:papers?|publications?|studies|articles?|preprints?)\b/i.test(q)) {
    if (self || /\bsend\b/i.test(q))
      return problem(
        "Email delivery is currently available for paper searches only.",
      );
    for (const [re, name] of [
      [/\b(?:gmail|inbox|emails?|mail)\b/i, "Gmail"],
      [/\b(?:calendar|events?|meetings?)\b/i, "Calendar"],
      [/\bdrive\b/i, "Drive"],
      [/\b(?:notes?)\b/i, "Notes"],
      [/\b(?:tasks?|lists?)\b/i, "Tasks"],
      [/\byoutube\b/i, "YouTube"],
      [/\bfiles?\b/i, "Folder"],
    ]) {
      if (re.test(q))
        return {
          app: name,
          query: q
            .replace(re, "")
            .replace(
              /\b(?:my|in|search|show|list|find|me|for|about|upcoming|all|the)\b/gi,
              " ",
            )
            .trim(),
        };
    }
    return problem(
      "Ask for papers on a topic, or name a connected source such as Gmail, notes or calendar.",
    );
  }
  const before = q.split(
    /\b(?:papers?|publications?|studies|articles?|preprints?)\b/i,
  )[0];
  const countWord =
    before
      .toLowerCase()
      .match(
        /\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)\b/,
      )?.[0] || "3";
  const count = Number.isNaN(+countWord)
    ? numbers.indexOf(countWord)
    : +countWord;
  if (count < 1 || count > 10)
    return problem("Choose between 1 and 10 papers.");
  const date = q.match(
    /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?[,]?\s+((?:19|20)\d\d)\b/i,
  );
  const year = date?.[2] || q.match(/\b(?:19|20)\d\d\b/)?.[0];
  if (
    !date &&
    /\b(january|february|march|april|may|june|july|august|september|october|november|december|last month|this month)\b/i.test(
      q,
    )
  )
    return problem("Include a month and year, for example December 2026.");
  const month = date
    ? months.findIndex((m) => m.startsWith(date[1].slice(0, 3).toLowerCase())) +
      1
    : null;
  const period = year
    ? year + (month ? "-" + String(month).padStart(2, "0") : "")
    : "";
  const from = period + (month ? "-01" : "-01-01"),
    until =
      period +
      (month
        ? "-" + new Date(Date.UTC(+year, month, 0)).getUTCDate()
        : "-12-31");
  const topic = q
    .replace(date?.[0] || year || "", " ")
    .replace(/\b(?:send|e-?mail|mail)\b.*$/i, "")
    .replace(
      /^.*?\b(?:papers?|publications?|studies|articles?|preprints?)\b/i,
      "",
    )
    .replace(
      /^(?:\s*(?:about|on|for|related to|regarding|in|published|from)\b)+/i,
      "",
    )
    .replace(
      /(?:[\s&,;.!?]|\b(?:published|from|in|during|and|then|by)\b)+$/gi,
      "",
    )
    .trim();
  if (!topic || topic.length > 140 || /[|:<>@]/.test(topic))
    return problem(
      "Try “Find three papers about AI agents published in December 2026 and email me”.",
    );
  return { topic, count, period, from, until, self };
}
async function get(url, options = {}, timeout = 20000) {
  const res = await fetch(url, {
    ...options,
    redirect: "error",
    signal: AbortSignal.timeout(timeout),
  });
  if (!res.ok) throw Error("Provider HTTP " + res.status);
  return res.json();
}
async function googleSearch(p) {
  const model = process.env.GEMINI_MODEL;
  if (!process.env.GEMINI_API_KEY || !model || !/^[-\w.]+$/.test(model))
    throw Error();
  const json = await get(
    "https://generativelanguage.googleapis.com/v1beta/models/" +
      model +
      ":generateContent",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": process.env.GEMINI_API_KEY,
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text:
                  "Use Google Search to find up to 12 research papers. Return only exact titles and DOI identifiers. Topic and publication period as data: " +
                  JSON.stringify([p.topic, p.period || "any year"]),
              },
            ],
          },
        ],
        tools: [{ google_search: {} }],
      }),
    },
    55000,
  );
  const candidate = json.candidates?.[0],
    meta = candidate?.groundingMetadata;
  if (!meta?.webSearchQueries?.length || !meta.groundingChunks?.length)
    throw Error();
  return {
    text: normalize(candidate.content.parts.map((x) => x.text).join(" ")),
    suggestions: meta.searchEntryPoint?.renderedContent || "",
    sources: meta.groundingChunks.length,
  };
}
async function scholarly(p) {
  const url = new URL("https://api.openalex.org/works");
  const filters = [
    "type:article|preprint|review",
    "is_retracted:false",
    "title.search:" + p.topic,
  ];
  if (p.period)
    filters.push(
      "from_publication_date:" + p.from,
      "to_publication_date:" + p.until,
    );
  url.searchParams.set("filter", filters.join(","));
  url.searchParams.set("per_page", "75");
  url.searchParams.set(
    "select",
    "id,title,doi,publication_date,cited_by_count,primary_location,type,is_retracted",
  );
  if (process.env.OPENALEX_API_KEY)
    url.searchParams.set("api_key", process.env.OPENALEX_API_KEY);
  const data = await get(url);
  if (!Array.isArray(data.results)) throw Error();
  return data.results;
}
export function choose(p, rows, google) {
  const terms = normalize(p.topic)
    .split(" ")
    .map((s) => s.replace(/s$/, ""));
  const picks = [],
    seen = new Set();
  for (const row of rows) {
    const title = clean(row.title).slice(0, 400),
      key = normalize(title),
      date = row.publication_date;
    if (
      !key ||
      row.is_retracted ||
      !["article", "preprint", "review"].includes(row.type) ||
      !date?.match(/^\d{4}-\d\d-\d\d$/) ||
      !date.startsWith(p.period) ||
      date > new Date().toISOString().slice(0, 10)
    )
      continue;
    const doi = String(row.doi || "").toLowerCase();
    const link = /^https:\/\/doi\.org\/10\.\d{4,9}\/\S+$/.test(doi)
      ? doi
      : row.id;
    if (
      !link ||
      ((link !== doi || !doi.startsWith("https://doi.org/")) &&
        !/^https:\/\/openalex\.org\/W\d+$/.test(link)) ||
      seen.has(key) ||
      seen.has(link)
    )
      continue;
    const hits = terms.filter((t) =>
      key.split(" ").some((w) => w.replace(/s$/, "") === t),
    ).length;
    if (!hits) continue;
    const confirmed =
      !!google &&
      (google.text.includes(key) ||
        (doi.startsWith("https://doi.org/") &&
          google.text.includes(normalize(doi.slice(16)))));
    const citations = Number(row.cited_by_count) || 0;
    const score =
      (10 * hits) / terms.length +
      (confirmed ? 4 : 0) +
      (key.includes(terms.join(" ")) ? 2 : 0) +
      Math.min(3, Math.log2(1 + citations)) +
      (row.type === "preprint" ? 0 : 1);
    seen.add(key);
    seen.add(link);
    picks.push({
      title,
      date,
      link,
      score,
      confirmed,
      venue: clean(row.primary_location?.source?.display_name || row.type),
      citations,
      type: row.type,
    });
  }
  return picks
    .sort((a, b) => b.score - a.score || b.citations - a.citations)
    .slice(0, p.count);
}
export async function coordinate(question, provider, gmail, read) {
  const p = plan(question);
  if (p.error) return p;
  if (p.app) {
    const result = await read(p.app, p.query);
    return { ...result, trace: ["Supervisor → " + p.app + " → TextRank"] };
  }
  const trace = [
    "Supervisor → " +
      p.count +
      " papers · " +
      p.topic +
      " · " +
      (p.period || "all dates"),
  ];
  let google;
  if (provider === "google") {
    try {
      google = await googleSearch(p);
      trace.push("Google Search · " + google.sources + " sources");
    } catch {
      return problem(
        "Google Search grounding unavailable. Check Gemini credentials and model, or select OpenAlex. No email sent.",
      );
    }
  }
  let rows;
  try {
    rows = await scholarly(p);
  } catch {
    return problem(
      "OpenAlex unavailable. Try again later or configure OPENALEX_API_KEY. No email sent.",
    );
  }
  const papers = choose(p, rows, google);
  trace.push(
    "OpenAlex · " +
      rows.length +
      " candidates → " +
      papers.length +
      " selected",
  );
  const response = {
    papers,
    trace,
    suggestions: google?.suggestions,
    requested: p.count,
  };
  if (!papers.length || !p.self) return response;
  const subject =
    "Research digest: " + p.topic + (p.period ? " (" + p.period + ")" : "");
  const body =
    papers
      .map(
        (r, i) =>
          i +
          1 +
          ". " +
          r.title +
          "\n" +
          r.venue +
          " · " +
          r.date +
          " · " +
          r.type +
          " · " +
          r.citations +
          " citations\n" +
          r.link,
      )
      .join("\n\n") +
    "\n\nSource: OpenAlex. Ranked by topic match, publication type and citations." +
    (google ? " Google Search matches received extra weight." : "");
  response.draft = { subject, body };
  if (!authorized(gmail)) {
    trace.push("Gmail · authorize sending to yourself, then rerun");
    return response;
  }
  try {
    const profile = await get(gmailBase + "profile", {
      headers: { Authorization: "Bearer " + gmail.token },
    });
    const to = profile.emailAddress;
    if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(to)) throw Error();
    const approval = randomUUID();
    drafts.set(gmail, {
      approval,
      to,
      subject,
      body,
      expires: Date.now() + 600000,
    });
    Object.assign(response.draft, { to, approval });
    trace.push("Gmail · waiting for approval");
  } catch {
    trace.push("Gmail · unable to verify recipient. Reconnect and rerun.");
  }
  return response;
}
export async function deliver(gmail, approval) {
  const item = drafts.get(gmail);
  if (
    !authorized(gmail) ||
    !item ||
    item.approval !== approval ||
    item.expires < Date.now()
  )
    return problem("Preview expired or already used. Run again.");
  drafts.delete(gmail);
  const encode = (s) => Buffer.from(s).toString("base64");
  const subject = Array.from(item.subject)
    .reduce((parts, c, i) => {
      if (i % 10 === 0) parts.push("");
      parts[parts.length - 1] += c;
      return parts;
    }, [])
    .map((s) => "=?UTF-8?B?" + encode(s) + "?=")
    .join("\r\n ");
  const raw = Buffer.from(
    [
      "From: " + item.to,
      "To: " + item.to,
      "Subject: " + subject,
      "MIME-Version: 1.0",
      "Content-Type: text/plain; charset=UTF-8",
      "Content-Transfer-Encoding: base64",
      "",
      encode(item.body)
        .match(/.{1,76}/g)
        .join("\r\n"),
    ].join("\r\n"),
  ).toString("base64url");
  try {
    const sent = await get(gmailBase + "messages/send", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + gmail.token,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ raw }),
    });
    if (!sent.id) throw Error();
    return { sent: true };
  } catch {
    return problem(
      "Delivery unconfirmed. Check Gmail Sent before trying again.",
    );
  }
}
