import mongoose from "mongoose";

const messageSchema = new mongoose.Schema(
  {
    role: { type: String, enum: ["user", "assistant"], required: true },
    content: { type: String, required: true },
    images: [{ type: String }],
  },
  { timestamps: true }
);

const conversationSchema = new mongoose.Schema(
  {
    title: { type: String, default: "New chat" },
    mode: { type: String, enum: ["Home", "Business"], default: "Home" },
    messages: [messageSchema],
  },
  { timestamps: true }
);

const Conversation =
  mongoose.models.Conversation ||
  mongoose.model("Conversation", conversationSchema);

export default Conversation;
