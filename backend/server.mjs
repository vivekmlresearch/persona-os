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
    if (!cloud && !process.env.CONTAINER && url === "/api/playground") {
      res.setHeader("Cache-Control", "no-store");
      res.setHeader("Content-Type", "application/json");
      const host = "127.0.0.1:" + req.socket.localPort;
      if (
        req.method !== "POST" ||
        req.headers.host !== host ||
        req.headers.origin !== "http://" + host ||
        req.headers["content-type"] !== "application/json" ||
        req.headers["x-persona"] !== "playground"
      ) {
        res.statusCode = 403;
        return res.end("{}");
      }
      if (active >= 8) {
        res.statusCode = 429;
        return res.end("{}");
      }
      active++;
      try {
        let body = "";
        req.setEncoding("utf8");
        for await (const part of req) {
          body += part;
          if (body.length > 512000) {
            res.statusCode = 413;
            return res.end("{}");
          }
        }
        const { handlePlayground } = await import("./playground.mjs");
        res.end(JSON.stringify(await handlePlayground(req, JSON.parse(body))));
      } catch {
        res.statusCode = 400;
        res.end(
          '{"error":"Request failed. Check your connection and try again."}',
        );
      } finally {
        active--;
      }
      return;
    }
    if (!cloud && !process.env.CONTAINER && url.startsWith("/connect")) {
      try {
        const { connect } = await import("./google.mjs");
        return await connect(req, res, async (label, status) => {
          const { worker } = await import("./intelligence.mjs");
          await worker("memory.py", {
            op: "record",
            category: "Connection",
            label,
            status,
            payload: {},
          });
        });
      } catch {
        res.statusCode = 502;
        return res.end("Connection failed. Return to /connect and retry.");
      }
    }
    const fail = (code) => {
      res.statusCode = code;
      res.end();
    };
    if (url === "/api/health")
      return res.end(
        JSON.stringify({
          mode: cloud ? "Cloud" : "Local",
          playground: !cloud && !process.env.CONTAINER,
        }),
      );
    if (req.method === "POST" && url === "/api/run") {
      let archive;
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
        const traces = [];
        if (!cloud && !process.env.CONTAINER) {
          const { worker } = await import("./intelligence.mjs");
          const { workflows } = await import("../public/agents/catalog.mjs");
          const name =
            workflows.find((w) => String(w.ids) === String(ids))?.name ||
            "Custom workflow";
          archive = (status, result) =>
            worker("memory.py", {
              op: "record",
              category: "Workflow",
              label: name + " · " + policy,
              status,
              payload: result
                ? { ...result, name, disabled }
                : { ids, disabled, policy, focus, events: traces },
            });
        }
        const result = await execute(ids, policy, {
          disabled,
          focus,
          signal: c.signal,
          delay: 410,
          emit: (event) => {
            traces.push(event);
            send({ event });
          },
        });
        if (archive) await archive("Complete", result);
        send({ result });
        res.end();
      } catch {
        if (archive)
          await archive(res.destroyed ? "Stopped" : "Failed").catch(() => {});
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
