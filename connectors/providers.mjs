const google = "GOOGLE_ACCESS_TOKEN",
  ms = "GRAPH_ACCESS_TOKEN";
const graph = "https://graph.microsoft.com/v1.0/me/";
export const profiles = {
  Gmail: [
    google,
    "https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=5",
    "messages",
  ],
  Calendar: [
    google,
    "https://www.googleapis.com/calendar/v3/calendars/primary/events?maxResults=5",
    "items",
  ],
  Drive: [
    google,
    "https://www.googleapis.com/drive/v3/files?pageSize=5&fields=files(id)",
    "files",
  ],
  Tasks: [
    google,
    "https://tasks.googleapis.com/tasks/v1/users/@me/lists?maxResults=5",
    "items",
  ],
  YouTube: [
    google,
    "https://www.googleapis.com/youtube/v3/subscriptions?part=id&mine=true&maxResults=5",
    "items",
  ],
  Outlook: [ms, graph + "messages?$top=5&$select=id", "value"],
  Teams: [ms, graph + "joinedTeams", "value"],
  GitHub: [
    "GITHUB_TOKEN",
    "https://api.github.com/repos/vivekmlresearch/persona-os/commits?per_page=5",
    "",
  ],
  Crossref: [
    null,
    "https://api.crossref.org/works?query=agent%20orchestration&rows=5",
    "message.items",
  ],
  OpenAlex: [
    "OPENALEX_API_KEY",
    "https://api.openalex.org/works?search=multi-agent&per_page=5",
    "results",
  ],
};
export async function read(
  source,
  env = process.env,
  request = fetch,
  allowEmpty = false,
) {
  if (!Object.hasOwn(profiles, source)) throw Error("Unsupported service");
  const [key, url, path] = profiles[source],
    token = key && env[key];
  if (key && !token && source !== "GitHub") throw Error("Set " + key);
  const target = new URL(url);
  const headers = { Accept: "application/json" };
  if (source === "OpenAlex") target.searchParams.set("api_key", token);
  else if (token) headers.Authorization = "Bearer " + token;
  const res = await request(target, {
    headers,
    redirect: "error",
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw Error("Provider HTTP " + res.status);
  const body = await res.json();
  const rows = path ? path.split(".").reduce((obj, k) => obj?.[k], body) : body;
  if (
    allowEmpty &&
    source === "Gmail" &&
    rows === undefined &&
    body.resultSizeEstimate === 0
  )
    return { source, sampleCount: 0, checkedAt: new Date().toISOString() };
  if (!Array.isArray(rows)) throw Error("Missing result list");
  return {
    source,
    sampleCount: rows.length,
    checkedAt: new Date().toISOString(),
  };
}
