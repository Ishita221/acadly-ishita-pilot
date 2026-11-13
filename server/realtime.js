import { randomUUID } from "node:crypto";
import { User } from "./models.js";
export class RealtimeHub {
  constructor({ redis = null } = {}) {
    this.redis = redis;
    this.clients = new Map();
    this.channel = "acadly:workspace-events";
  }
  async start() {
    if (this.redis) {
      this.subscriber = this.redis.duplicate();
      this.subscriber.on("error", () => {
        for (const client of this.clients.values()) client.res.end();
      });
      await this.subscriber.connect();
      await this.subscriber.subscribe(this.channel, (payload) => {
        try {
          this.dispatch(JSON.parse(payload));
        } catch {}
      });
    }
    return this;
  }
  dispatch(event) {
    for (const client of this.clients.values())
      if (!event.userId || event.userId === client.userId) {
        if (
          !client.res.write(
            `event: update\ndata: ${JSON.stringify({ type: event.type })}\n\n`,
          )
        )
          client.res.end();
      }
  }
  async publish(event) {
    if (this.redis)
      await this.redis.publish(this.channel, JSON.stringify(event));
    else this.dispatch(event);
  }
  async open(req, res) {
    const userId = String(req.user._id),
      id = randomUUID(),
      key = `acadly:sse:${userId}`;
    let acquired = false;
    if (this.redis) {
      const count = await this.redis.eval(
        "redis.call('ZREMRANGEBYSCORE',KEYS[1],'-inf',ARGV[1]);if redis.call('ZCARD',KEYS[1])>=3 then return 0 end;redis.call('ZADD',KEYS[1],ARGV[2],ARGV[3]);redis.call('EXPIRE',KEYS[1],100);return 1",
        {
          keys: [key],
          arguments: [String(Date.now()), String(Date.now() + 90000), id],
        },
      );
      acquired = Number(count) === 1;
    } else
      acquired =
        Array.from(this.clients.values()).filter((c) => c.userId === userId)
          .length < 3;
    if (!acquired)
      return res.status(429).json({
        message:
          "Live updates are open in too many tabs. Close a tab and try again.",
      });
    res.set({
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-store, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    });
    res.flushHeaders();
    const client = { res, userId };
    this.clients.set(id, client);
    res.write("retry: 5000\nevent: ready\ndata: {}\n\n");
    let checks = 0;
    const timer = setInterval(async () => {
      try {
        if (this.redis)
          await this.redis.zAdd(key, [
            { score: Date.now() + 90000, value: id },
          ]);
        if (++checks % 2 === 0) {
          const current = await User.findById(userId)
            .select("sessionVersion")
            .lean();
          if (
            !current ||
            current.sessionVersion !== req.user.sessionVersion ||
            Date.now() > req.session.exp * 1000
          ) {
            res.end();
            return;
          }
        }
        if (!res.write(": keepalive\n\n")) res.end();
      } catch {
        res.end();
      }
    }, 25000);
    timer.unref();
    res.once("close", () => {
      clearInterval(timer);
      this.clients.delete(id);
      if (this.redis) this.redis.zRem(key, id).catch(() => {});
    });
  }
  async close() {
    for (const client of this.clients.values()) client.res.end();
    if (this.subscriber?.isOpen) await this.subscriber.quit();
  }
}
