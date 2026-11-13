import "dotenv/config";
import mongoose from "mongoose";
import { Conversation } from "./models.js";
import { encryptMessages, validateChatKeys } from "./chat-crypto.js";
validateChatKeys();
if (!process.env.MONGODB_URI) throw Error("MONGODB_URI is required");
await mongoose.connect(process.env.MONGODB_URI);
let count = 0;
try {
  for await (const chat of Conversation.collection.find({
    messages: { $exists: true },
  })) {
    if (chat.messages?.length) {
      await Conversation.collection.updateOne(
        { _id: chat._id },
        {
          $set: {
            encryptedHistory: encryptMessages(
              chat.owner,
              chat.messages.slice(-100),
            ),
          },
          $unset: { messages: "" },
        },
      );
    } else
      await Conversation.collection.updateOne(
        { _id: chat._id },
        { $unset: { messages: "" } },
      );
    count++;
  }
  console.log(
    `Encrypted ${count} legacy conversation records. No chat content was printed.`,
  );
} finally {
  await mongoose.disconnect();
}
