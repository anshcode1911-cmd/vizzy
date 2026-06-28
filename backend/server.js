import dns from "node:dns";
dns.setDefaultResultOrder("ipv4first");

import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import mongoose from "mongoose";
import chatRouter from "./routes/chat.js";

dotenv.config();

const app = express();
const port = process.env.PORT || 5000;
const mongoUri = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/vizzy";

app.use(cors());
app.use(express.json({ limit: "50mb" }));
app.use("/api/chat", chatRouter);

mongoose
  .connect(mongoUri)
  .then(() => console.log("Connected to MongoDB"))
  .catch((error) => console.warn("MongoDB connection warning:", error.message));

app.get("/", (_req, res) => {
  res.send("Vizzy Chat API is running.");
});

app.listen(port, () => {
  console.log(`Server running on port ${port}`);
});
