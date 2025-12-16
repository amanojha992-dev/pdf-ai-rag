import dotenv from "dotenv";
dotenv.config();

import { Worker } from "bullmq";
import { PDFLoader } from "@langchain/community/document_loaders/fs/pdf";
import { CharacterTextSplitter } from "@langchain/textsplitters";
import { GoogleGenerativeAIEmbeddings } from "@langchain/google-genai";
import { QdrantVectorStore } from "@langchain/qdrant";

const embeddings = new GoogleGenerativeAIEmbeddings({
  apiKey: process.env.GEMINI_API_KEY,
  model: "gemini-embedding-001", // 3072 dimensions
});

console.log("📌 Worker is running & waiting for jobs...");

new Worker(
  "file-upload-queue",
  async (job) => {
    console.log("📥 Job received:", job.data);

    const filePath = job.data.path;

    // 1️⃣ Load PDF
    const loader = new PDFLoader(filePath);
    const docs = await loader.load();
    console.log(`📄 PDF Loaded | Pages: ${docs.length}`);

    // 2️⃣ Chunk PDF text
    const splitter = new CharacterTextSplitter({
      chunkSize: 800,
      chunkOverlap: 50,
    });

    const splitDocs = await splitter.splitDocuments(docs);
    console.log(`✂️ Split into ${splitDocs.length} chunks`);

    // 3️⃣ Store embeddings in Qdrant
    await QdrantVectorStore.fromTexts(
      splitDocs.map((d) => d.pageContent),
      splitDocs.map(() => ({})),
      embeddings,
      {
        url: "http://localhost:6333",
        collectionName: "langchainjs-testing",
      }
    );

    console.log(`📌 Stored ${splitDocs.length} vectors in Qdrant!`);
  },
  {
    concurrency: 2,
    connection: {
      host: "localhost",
      port: 6379,
    },
  }
);
