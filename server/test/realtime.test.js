import { test } from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { RealtimeHub } from "../realtime.js";
class Response extends EventEmitter {
  chunks = [];
  headers = {};
  statusCode = 200;
  set(h) {
    this.headers = { ...this.headers, ...h };
    return this;
  }
  flushHeaders() {}
  write(s) {
    this.chunks.push(s);
    return true;
  }
  end() {
    this.emit("close");
  }
  status(n) {
    this.statusCode = n;
    return this;
  }
  json(v) {
    this.body = v;
    return this;
  }
}
const request = (id) => ({
  user: { _id: id, sessionVersion: 0 },
  session: { exp: Date.now() / 1000 + 3600 },
});
test("live events isolate personal updates and broadcast only content-free invalidations", async () => {
  const hub = await new RealtimeHub().start(),
    alice = new Response(),
    bob = new Response();
  await hub.open(request("alice"), alice);
  await hub.open(request("bob"), bob);
  await hub.publish({ type: "workspace.changed", userId: "alice" });
  assert.ok(alice.chunks.some((s) => s.includes("workspace.changed")));
  assert.equal(
    bob.chunks.some((s) => s.includes("workspace.changed")),
    false,
  );
  await hub.publish({ type: "notices.changed" });
  assert.ok(bob.chunks.some((s) => s.includes("notices.changed")));
  assert.equal(alice.chunks.join("").includes("userId"), false);
  await hub.close();
  assert.equal(hub.clients.size, 0);
});
test("one account cannot open unlimited live connections", async () => {
  const hub = new RealtimeHub(),
    connections = Array.from({ length: 4 }, () => new Response());
  for (const response of connections)
    await hub.open(request("same-account"), response);
  assert.equal(connections[3].statusCode, 429);
  assert.equal(hub.clients.size, 3);
  await hub.close();
});
