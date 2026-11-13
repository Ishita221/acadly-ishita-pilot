import {User,Subject,StudyLog,Notification,Conversation,SecurityAudit,SystemStatus} from './models.js';
import {AcademicResource,StudyPlan,NoticeAction} from './learning-models.js';
import {encryptMessages} from './chat-crypto.js';
export async function prepareDatabase(){
 for(const model of [User,Subject,StudyLog,Notification,Conversation,SecurityAudit,SystemStatus,AcademicResource,StudyPlan,NoticeAction])await model.createIndexes();
 for await(const chat of Conversation.collection.find({messages:{$exists:true}}))await Conversation.collection.updateOne({_id:chat._id},{$set:{encryptedHistory:encryptMessages(chat.owner,chat.messages||[])},$unset:{messages:''}});
}
