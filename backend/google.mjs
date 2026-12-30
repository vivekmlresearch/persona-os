import { randomBytes, createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { read } from "../connectors/providers.mjs";

export const apps = {
  Gmail: ["gmail.metadata", "message IDs"],
  Calendar: ["calendar.events.readonly", "primary calendar events"],
  Drive: ["drive.metadata.readonly", "file IDs"],
  Tasks: ["tasks.readonly", "task lists"],
  YouTube: ["youtube.readonly", "subscriptions"],
};
const random = () => randomBytes(32).toString("base64url");
const pending = new Map();
const sessions = new Map();
export function grants(req) {
  const id = req.headers.cookie?.match(/(?:^|; )personaLive=([\w-]+)/)?.[1];
  return sessions.get(id);
}
setInterval(() => {
  for (const [id, entries] of sessions) {
    for (const [name, item] of entries)
      if (item.expires <= Date.now()) entries.delete(name);
    if (!entries.size) sessions.delete(id);
  }
}, 30000).unref();

export async function connect(req, res, record = async () => {}) {
  const host = "127.0.0.1:" + req.socket.localPort;
  const origin = "http://" + host;
  const redirect_uri = origin + "/connect/callback";
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Referrer-Policy", "no-referrer");
  const reject = () => {
    res.statusCode = 403;
    res.end("Invalid or expired request. Start again at /connect.");
  };
  if (req.headers.host !== host) return reject();
  const { pathname, searchParams } = new URL(req.url, origin);
  let client;
  try {
    const file = new URL("../.local/google.json", import.meta.url);
    client = JSON.parse(await readFile(file, "utf8")).web;
  } catch (error) {
    if (error.code !== "ENOENT" && !(error instanceof SyntaxError)) throw error;
  }
  const ready =
    client?.client_id &&
    client.client_secret &&
    client.redirect_uris?.includes(redirect_uri);
  const page = (message = "") => {
    // Form POSTs need a real Origin. Never include callback parameters in Referer.
    res.setHeader("Referrer-Policy", "origin");
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.end(`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1">
    <title>Connect Apps | PersonaOS</title>
    <style>body{font:16px/1.55 system-ui;color:#152747;background:#f4f7fc;max-width:660px;margin:5vh auto;padding:16px}
    form{display:flex;align-items:center;justify-content:space-between;background:white;padding:18px;margin:10px 0;border-radius:12px;gap:12px}
    button{background:#254ec2;color:white;border:0;border-radius:8px;padding:12px;cursor:pointer}button:disabled{opacity:.45}code{overflow-wrap:anywhere}</style>
    <a href="/#playground">← Agent Playground</a><h1>Connect Apps</h1>
    <p>Choose an account for each read-only app. Access stays in server memory for this browser until expiry, disconnect or restart. Use Agent Playground to manage connections and run live searches.</p>
    ${ready ? "" : `<p>Save the Google web client JSON as <code>.local/google.json</code> and register <code>${redirect_uri}</code>. See docs/providers.md, then refresh.</p>`}
    <strong role="status">${message}</strong>
    ${Object.entries(apps)
      .map(
        ([
          name,
          [scope, label],
        ]) => `<form method="post" action="/connect/start?app=${name}">
    <div><b>${name}</b> · ${label}<br><small>${scope}</small>
    ${grants(req)?.get(name)?.expires > Date.now() ? '<strong style="color:#07603c"> ● Connected</strong>' : '<span style="color:#58647b"> ● Disconnected</span>'}</div>
    <button ${ready ? "" : "disabled"}>Connect &amp; test</button></form>`,
      )
      .join("")}`);
  };
  if (pathname === "/connect" && req.method === "GET") return page();
  if (!ready) return reject();
  const state = searchParams.get("state");
  const cookie = req.headers.cookie?.match(/(?:^|; )personaFlow=([\w-]+)/)?.[1];
  const common = { client_id: client.client_id, redirect_uri };
  if (pathname === "/connect/start" && req.method === "POST") {
    const app = searchParams.get("app");
    if (req.headers.origin !== origin || !Object.hasOwn(apps, app))
      return reject();
    const verifier = random(),
      nonce = random(),
      session = random();
    let scope = "https://www.googleapis.com/auth/" + apps[app][0];
    if (app === "Gmail" && searchParams.get("send") === "self")
      scope += " https://www.googleapis.com/auth/gmail.send";
    pending.set(nonce, { verifier, session, app, scope, live: grants(req) });
    setTimeout(() => pending.delete(nonce), 600000).unref();
    res.setHeader(
      "Set-Cookie",
      "personaFlow=" +
        session +
        "; HttpOnly; SameSite=Lax; Path=/connect; Max-Age=600",
    );
    const query = new URLSearchParams({
      ...common,
      scope,
      state: nonce,
      response_type: "code",
      prompt: "select_account",
      code_challenge_method: "S256",
      code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    });
    res.writeHead(303, {
      Location: "https://accounts.google.com/o/oauth2/v2/auth?" + query,
    });
    return res.end();
  }
  const flow = pending.get(state);
  if (
    pathname !== "/connect/callback" ||
    req.method !== "GET" ||
    !flow ||
    flow.session !== cookie
  )
    return reject();
  pending.delete(state);
  res.setHeader(
    "Set-Cookie",
    "personaFlow=; HttpOnly; SameSite=Lax; Path=/connect; Max-Age=0",
  );
  const code = searchParams.get("code");
  if (!code) {
    await record(flow.app, "Cancelled or denied");
    return page("Google authorization was cancelled or denied.");
  }
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(10000),
    body: new URLSearchParams({
      ...common,
      code,
      code_verifier: flow.verifier,
      grant_type: "authorization_code",
      client_secret: client.client_secret,
    }),
  });
  if (!response.ok) {
    await record(flow.app, "Authorization failed");
    return page("Authorization failed. Check the web client and redirect URI.");
  }
  const token = await response.json();
  if (
    !token.access_token ||
    !flow.scope.split(" ").every((s) => token.scope?.split(" ").includes(s))
  )
    return reject();
  try {
    const result = await read(
      flow.app,
      {
        GOOGLE_ACCESS_TOKEN: token.access_token,
      },
      fetch,
      true,
    );
    let entries = grants(req);
    if (!entries || entries !== flow.live) {
      const id = random();
      entries = new Map();
      sessions.set(id, entries);
      res.setHeader("Set-Cookie", [
        "personaFlow=; HttpOnly; SameSite=Lax; Path=/connect; Max-Age=0",
        "personaLive=" + id + "; HttpOnly; SameSite=Lax; Path=/",
      ]);
    }
    await record(
      flow.app,
      flow.scope.endsWith("/gmail.send")
        ? "Connected with send consent"
        : "Connected",
    );
    entries.set(flow.app, {
      send: flow.app === "Gmail" && flow.scope.endsWith("/gmail.send"),
      token: token.access_token,
      expires:
        Date.now() + Math.min(3600, Number(token.expires_in) || 3600) * 1000,
    });
    page(flow.app + " read succeeded. Sample count: " + result.sampleCount);
  } catch {
    page(
      flow.app +
        " returned no usable list. Check API enablement and test data.",
    );
  }
}
