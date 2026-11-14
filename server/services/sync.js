import crypto from "node:crypto";
import {readFile} from "node:fs/promises";
import { SystemStatus, Notification } from "../models.js";
import { NotificationIngestionService } from "./notifications.js";
import { AktuPublicAdapter } from "./aktu.js";
export async function startUniversitySync({ redis, hub }) {
  const enabled = process.env.AKTU_SYNC_ENABLED === "true";
  if (!enabled) return () => {};
  const interval =
    Math.max(1800, Number(process.env.AKTU_SYNC_INTERVAL_SECONDS || 3600)) *
    1000;
  let running = false;
  const run = async () => {
    if (running) return;
    running = true;
    const lock = crypto.randomUUID();
    let locked = !redis;
    try {
      const previous = await SystemStatus.findOne({ key: "aktu-sync" }).lean();
      const retryAfter = previous?.value?.status === "unavailable" ? Math.min(interval, 5 * 60 * 1000) : interval;
      if (
        previous?.value?.lastAttemptAt &&
        Date.now() - new Date(previous.value.lastAttemptAt).getTime() <
          retryAfter - 1000
      )
        return;
      if (redis)
        locked = !!(await redis.set("acadly:aktu-sync-lock", lock, {
          NX: true,
          EX: 120,
        }));
      if (!locked) return;
      await SystemStatus.updateOne(
        { key: "aktu-sync" },
        {
          $set: {
            "value.lastAttemptAt": new Date(),
            "value.status": "checking",
          },
        },
        { upsert: true },
      );
      const result = await new NotificationIngestionService([
        new AktuPublicAdapter(),
      ]).sync();
      if (process.env.HIDE_SAMPLE_NOTICES === "true")
        await Notification.deleteMany({ sample: true });
      await SystemStatus.updateOne(
        { key: "aktu-sync" },
        {
          $set: {
            "value.lastSuccessAt": new Date(),
            "value.status": "ok",
            "value.recordsSeen": result[0]?.count || 0,
            "value.intervalSeconds": interval / 1000,
          },
        },
      );
      await hub?.publish({ type: "notices.changed" });
      console.log("Official AKTU circular import completed.");
    } catch (error) {
      // Bootstrap only an empty official feed. Never replace a successful live import with a packaged snapshot.
      const savedStatus=await SystemStatus.findOne({key:"aktu-sync"}).lean().catch(()=>null);
      let cachedAt=savedStatus?.value?.cachedAt||null;
      try {
        if(!savedStatus?.value?.lastSuccessAt && !await Notification.exists({externalId:/^aktu-public-circulars:/})) {
          const snapshot=JSON.parse(await readFile(new URL("../data/aktu-snapshot.json",import.meta.url),"utf8"));
          if(snapshot.source!=="https://erp.aktu.ac.in/Webpages/Public/Circular/frmCircularForWebsite.aspx"||!Number.isFinite(Date.parse(snapshot.fetchedAt)))throw Error("Invalid official snapshot metadata");
          await new NotificationIngestionService([{id:"aktu-public-circulars",fetch:async()=>snapshot.records}]).sync();
          cachedAt=snapshot.fetchedAt;
        }
      }catch{console.error("Official AKTU snapshot fallback unavailable.");}
      await SystemStatus.updateOne(
        { key: "aktu-sync" },
        {
          $set: {
            "value.status": "unavailable",
            "value.lastAttemptAt": new Date(),
            "value.cachedAt":cachedAt,
          },
        },
        { upsert: true },
      ).catch(() => {});
      await hub?.publish({type:"notices.changed"}).catch(()=>{});
      console.error(
        "Official AKTU source import unavailable; retained existing notices.",
        {name:error.name,code:error.cause?.code||error.code||"SOURCE_IMPORT_FAILED",message:String(error.message).slice(0,250)},
      );
    } finally {
      if (redis && locked)
        await redis
          .eval(
            "if redis.call('GET',KEYS[1])==ARGV[1] then return redis.call('DEL',KEYS[1]) end;return 0",
            { keys: ["acadly:aktu-sync-lock"], arguments: [lock] },
          )
          .catch(() => {});
      running = false;
    }
  };
  run();
  const timer = setInterval(run, 60000);
  timer.unref();
  return () => clearInterval(timer);
}
