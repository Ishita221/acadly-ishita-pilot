import {Router} from 'express';
import {once} from 'node:events';
import {auth,publicUser} from './auth.js';
import {Subject,StudyLog,Conversation} from './models.js';
import {StudyPlan,NoticeAction} from './learning-models.js';
import {decryptMessages} from './chat-crypto.js';
export function exportRoutes(){
 const router=Router();
 router.get('/account/export',auth,async(req,res)=>{
  res.type('application/x-ndjson');res.attachment('acadly-personal-export.jsonl');
  const write=async(type,data)=>{if(res.destroyed)throw Error('Export disconnected');if(!res.write(JSON.stringify({type,data})+'\n'))await once(res,'drain');};
  try{
   const profile=publicUser(req.user);
   await write('metadata',{format:'acadly-personal-export',version:1,exportedAt:new Date().toISOString()});
   await write('profile',profile);
   for(const [type,model] of [['subject',Subject],['studySession',StudyLog],['studyPlan',StudyPlan],['noticeAction',NoticeAction]]){
    for await(const record of model.find({owner:req.user._id}).lean().cursor())await write(type,record);
   }
   const chat=await Conversation.findOne({owner:req.user._id}).lean();
   if(chat)await write('conversation',decryptMessages(req.user._id,chat.encryptedHistory));
   res.end();
  }catch(error){if(!res.destroyed)res.destroy();}
 });
 return router;
}
