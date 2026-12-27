import http from "node:http";
import { readFile } from "node:fs/promises";
import { execute, policies } from "../public/orchestration/engine.mjs";
const cloud = !!process.env.K_SERVICE;
let active = 0;
http
  .createServer(async (req, res) => {
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'",
    );
    res.setHeader("X-Content-Type-Options", "nosniff");
    const url = req.url.split("?")[0];
    const fail = (code) => {
      res.statusCode = code;
      res.end();
    };
    if (url === "/api/health")
      return res.end(JSON.stringify({ mode: cloud ? "Cloud" : "Local" }));
    if (req.method === "POST" && url === "/api/run") {
      if (
        req.headers["content-type"] !== "application/json" ||
        req.headers["sec-fetch-site"] === "cross-site"
      )
        return fail(403);
      if (active >= 24) return fail(429);
      active++;
      try {
        let data = "";
        for await (const chunk of req) {
          data += chunk;
          if (data.length > 2048) return fail(413);
        }
        const { ids, disabled, policy, focus } = JSON.parse(data);
        const valid = (a) =>
          Array.isArray(a) &&
          a.every((i) => Number.isInteger(i) && i >= 1 && i <= 35) &&
          new Set(a).size === a.length;
        if (
          !valid(ids) ||
          !ids.length ||
          ids.length > 8 ||
          !valid(disabled) ||
          !policies.includes(policy) ||
          !Number.isInteger(focus) ||
          focus < 0 ||
          focus > 35
        )
          return fail(400);
        const c = new AbortController();
        res.on("close", () => c.abort());
        res.setHeader("Content-Type", "application/x-ndjson");
        const send = (obj) => res.write(JSON.stringify(obj) + "\n");
        const result = await execute(ids, policy, {
          disabled,
          focus,
          signal: c.signal,
          delay: 410,
          emit: (event) => send({ event }),
        });
        send({ result });
        res.end();
      } catch {
        if (!res.headersSent) fail(400);
        else res.end();
      } finally {
        active--;
      }
      return;
    }
    if (
      req.method !== "GET" ||
      !/^\/(?:[a-zA-Z0-9_/-]+\.(?:mjs|html|css|txt))?$/.test(url)
    )
      return fail(404);
    try {
      const data = await readFile(
        new URL(
          "../public" + (url === "/" ? "/index.html" : url),
          import.meta.url,
        ),
      );
      res.setHeader(
        "Content-Type",
        (url.endsWith(".mjs")
          ? "text/javascript"
          : url.endsWith(".css")
            ? "text/css"
            : url.endsWith(".txt")
              ? "text/plain"
              : "text/html") + "; charset=utf-8",
      );
      res.end(data);
    } catch {
      fail(404);
    }
  })
  .listen(
    Number(process.env.PORT || (process.env.CONTAINER ? 8080 : 8791)),
    cloud || process.env.CONTAINER ? "0.0.0.0" : "127.0.0.1",
  );
