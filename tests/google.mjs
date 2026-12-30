import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { syncBuiltinESMExports } from "node:module";
import { connect } from "../backend/google.mjs";
import { playground } from "../backend/playground.mjs";

const host = "127.0.0.1:8791",
  origin = "http://" + host;
const original = fs.readFile,
  request = globalThis.fetch;
function run(url, method = "GET", cookie = "") {
  const res = {
    setHeader(k, v) {
      this[k] = v;
    },
    writeHead(status, headers) {
      Object.assign(this, headers);
    },
    end(body) {
      this.body = body;
    },
  };
  return connect(
    {
      url,
      method,
      socket: { localPort: 8791 },
      headers: { host, origin, cookie },
    },
    res,
  ).then(() => res);
}
try {
  fs.readFile = async () =>
    JSON.stringify({
      web: {
        client_id: "test",
        client_secret: "fake",
        redirect_uris: [origin + "/connect/callback"],
      },
    });
  syncBuiltinESMExports();
  for (const app of ["Gmail", "Calendar", "Drive", "Tasks", "YouTube"]) {
    const start = await run("/connect/start?app=" + app, "POST");
    const query = new URL(start.Location).searchParams;
    const url = "/connect/callback?code=test&state=" + query.get("state");
    const cookie = start["Set-Cookie"].split(";")[0];
    assert.equal((await run(url)).statusCode, 403);
    globalThis.fetch = async (target, options) => {
      if (target === "https://oauth2.googleapis.com/token") {
        assert.ok(options.body.get("code_verifier"));
        return Response.json({
          access_token: "fake",
          scope: query.get("scope"),
        });
      }
      assert.equal(options.headers.Authorization, "Bearer fake");
      return Response.json({ items: [{}], files: [{}], messages: [{}] });
    };
    const callback = await run(url, "GET", cookie);
    assert.match(callback.body, /Sample count: 1/);
    if (app === "Gmail") {
      const req = {
        headers: { cookie: callback["Set-Cookie"][1].split(";")[0] },
      };
      const query = {
        action: "run",
        app,
        question: "show unread emails",
        model: "TextRank",
      };
      globalThis.fetch = async (target, options) => {
        assert.equal(options.headers.Authorization, "Bearer fake");
        const u = new URL(target);
        if (u.pathname.endsWith("/messages"))
          return Response.json({ messages: [{ id: "abc" }] });
        assert.equal(u.searchParams.get("format"), "metadata");
        return Response.json({
          labelIds: ["UNREAD"],
          payload: { headers: [{ name: "Subject", value: "Check receipt" }] },
        });
      };
      assert.equal((await playground(req, query)).answer, "[1] Check receipt");
      assert.ok((await playground({ headers: {} }, query)).error);
      await playground(req, { action: "disconnect", app });
      assert.ok((await playground(req, query)).error);
    }
    assert.equal((await run(url, "GET", cookie)).statusCode, 403);
  }
} finally {
  fs.readFile = original;
  syncBuiltinESMExports();
  globalThis.fetch = request;
}
