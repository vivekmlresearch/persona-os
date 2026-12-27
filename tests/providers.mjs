import { profiles, read } from "../connectors/providers.mjs";
import assert from "node:assert/strict";
for (const [name, [key, url, path]] of Object.entries(profiles)) {
  const check = await read(name, { [key]: "fixture" }, async (target, opts) => {
    assert.equal(target.origin, new URL(url).origin);
    assert.equal(opts.redirect, "error");
    assert.equal(
      opts.headers.Authorization,
      key && name !== "OpenAlex" ? "Bearer fixture" : undefined,
    );
    return {
      ok: true,
      json: async () =>
        path
          ? path
              .split(".")
              .reverse()
              .reduce((v, k) => ({ [k]: v }), [{}])
          : [{}],
    };
  });
  assert.equal(check.sampleCount, 1);
}
await assert.rejects(read("unknown"));
await assert.rejects(read("Teams", {}));
await assert.rejects(
  read("GitHub", {}, async () => ({ ok: false, status: 403 })),
);
console.log("Provider contracts passed");
