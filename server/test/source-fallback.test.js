import {test} from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import {MongoMemoryServer} from 'mongodb-memory-server';
import {setTimeout} from 'node:timers/promises';
import {startUniversitySync} from '../services/sync.js';
import {Notification,SystemStatus} from '../models.js';

test('an unreachable source boots an empty feed from a dated official snapshot and preserves existing records',async()=>{
 const mongo=await MongoMemoryServer.create();
 const originalFetch=globalThis.fetch,originalEnabled=process.env.AKTU_SYNC_ENABLED;
 let stop;
 try{
  await mongoose.connect(mongo.getUri());
  process.env.AKTU_SYNC_ENABLED='true';
  globalThis.fetch=async()=>{throw new TypeError('Synthetic source outage');};
  const waitFinished=async()=>{
   for(let i=0;i<200;i++){
    const status=await SystemStatus.findOne({key:'aktu-sync'}).lean();
    if(status?.value?.status==='unavailable')return status.value;
    await setTimeout(50);
   }
   throw Error('Source job did not finish');
  };
  stop=await startUniversitySync({});
  const status=await waitFinished();stop();
  assert.ok(Date.parse(status.cachedAt));
  assert.equal(status.lastSuccessAt,undefined);
  assert.equal(await Notification.countDocuments({sample:false}),100);
  const notice=await Notification.findOne();
  notice.title='Reviewed correction retained during outage';notice.reviewed=true;await notice.save();
  await SystemStatus.updateOne({key:'aktu-sync'},{$set:{'value.lastAttemptAt':new Date(0),'value.status':'pending'}});
  stop=await startUniversitySync({});await waitFinished();stop();
  assert.equal((await Notification.findById(notice._id)).title,'Reviewed correction retained during outage');
  assert.equal(await Notification.countDocuments(),100);
 }finally{
  stop?.();globalThis.fetch=originalFetch;
  if(originalEnabled===undefined)delete process.env.AKTU_SYNC_ENABLED;else process.env.AKTU_SYNC_ENABLED=originalEnabled;
  await mongoose.disconnect();await mongo.stop();
 }
});
