import dotenv from "dotenv";
dotenv.config();

import express from "express";
import cors from "cors";
import multer from "multer";
import path from "path";
import { Queue } from "bullmq";
import { QdrantVectorStore } from "@langchain/qdrant";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { GoogleGenerativeAIEmbeddings } from "@langchain/google-genai";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const chatModel = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

const queue = new Queue("file-upload-queue", {
  connection: { host: "localhost", port: 6379 },
});

const app = express();
app.use(cors());
app.use(express.json());

/* -------------------------------------------------- */
/* Serve PDFs statically */
/* -------------------------------------------------- */
app.use("/uploads", express.static(path.join(process.cwd(), "uploads")));

/* -------------------------------------------------- */
/* Multer storage */
/* -------------------------------------------------- */
const storage = multer.diskStorage({
  destination: (_, __, cb) => cb(null, "uploads/"),
  filename: (_, file, cb) => {
    const unique = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, `${unique}-${file.originalname}`);
  },
});

const upload = multer({ storage });

/* -------------------------------------------------- */
/* Health */
/* -------------------------------------------------- */
app.get("/", (_, res) => {
  res.json({ status: "Server is Running!" });
});

/* -------------------------------------------------- */
/* Upload PDF */
/* -------------------------------------------------- */
app.post("/upload/pdf", upload.single("pdf"), async (req, res) => {
  await queue.add("file-ready", {
    filename: req.file.originalname,
    destination: req.file.destination,
    path: req.file.path,
  });

  const pdfUrl = `${req.protocol}://${req.get("host")}/uploads/${req.file.filename}`;

  res.json({
    message: "PDF Uploaded — Processing Started!",
    filePath: req.file.path,   // backend path
    fileUrl: pdfUrl            // frontend usable URL
  });
});

/* -------------------------------------------------- */
/* Chat */
/* -------------------------------------------------- */
app.get("/chat", async (req, res) => {
  const userQuery = req.query.message;

  const embeddings = new GoogleGenerativeAIEmbeddings({
    apiKey: process.env.GEMINI_API_KEY,
    model: "gemini-embedding-001",
  });

  const vectorStore = await QdrantVectorStore.fromExistingCollection(
    embeddings,
    {
      url: "http://localhost:6333",
      collectionName: "langchainjs-testing",
    }
  );

  const retriever = vectorStore.asRetriever({ k: 2 });
  const resultDocs = await retriever.invoke(userQuery);

  const context = JSON.stringify(resultDocs);

  const prompt = `
Answer the user question strictly using this context.
If answer not in context, say "I didn't find that in PDF."

Context:
${context}

User Question:
${userQuery}
`;

  const geminiResp = await chatModel.generateContent(prompt);

  res.json({
    message: geminiResp.response.text(),
    docs: resultDocs,
  });
});

app.listen(8000, () =>
  console.log(`🚀 Server running @ http://localhost:8000`)
);
