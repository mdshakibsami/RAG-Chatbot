import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import { PDFLoader } from "@langchain/community/document_loaders/fs/pdf";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import { GoogleGenerativeAIEmbeddings } from "@langchain/google-genai";
import { Pinecone } from "@pinecone-database/pinecone";
import { PineconeStore } from "@langchain/pinecone";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, "..");

// Resolve .env.local first, falling back to .env, regardless of cwd.
const envLocal = path.join(projectRoot, ".env.local");
const envFile = fs.existsSync(envLocal) ? envLocal : path.join(projectRoot, ".env");
if (fs.existsSync(envFile)) {
  dotenv.config({ path: envFile });
  console.log(`Loaded env from ${path.basename(envFile)}`);
} else {
  console.warn("No .env.local or .env found; relying on existing process env.");
}

const { GEMINI_API_KEY, PINECONE_API_KEY, PINECONE_INDEX_NAME } = process.env;
if (!GEMINI_API_KEY || !PINECONE_API_KEY || !PINECONE_INDEX_NAME) {
  throw new Error(
    "Missing required env vars: GEMINI_API_KEY, PINECONE_API_KEY, PINECONE_INDEX_NAME"
  );
}

async function indexPDF() {
  const pdfPath = path.resolve(__dirname, "../data/Anatomy.pdf");
  console.log(`Loading PDF from ${pdfPath}`);

  // 1. Load the PDF
  const pdfLoader = new PDFLoader(pdfPath);
  const rawPDF = await pdfLoader.load();

  // 2. Split into chunks
  const textSplitter = new RecursiveCharacterTextSplitter({
    chunkSize: 1000,
    chunkOverlap: 200,
  });
  const chunkedPDF = await textSplitter.splitDocuments(rawPDF);
  console.log(`Pages loaded: ${rawPDF.length}, chunks created: ${chunkedPDF.length}`);

  // 3. Embeddings (gemini-embedding-001, explicitly 768 dims)
  const embeddings = new GoogleGenerativeAIEmbeddings({
    apiKey: GEMINI_API_KEY,
    model: "gemini-embedding-001",
    outputDimensionality: 768,
  });
  console.log("Embeddings initialized (gemini-embedding-001, 768 dims)");

  // 4. Pinecone client + index
  const pinecone = new Pinecone({ apiKey: PINECONE_API_KEY });
  const pineconeIndex = pinecone.Index(PINECONE_INDEX_NAME);
  console.log(`Pinecone index initialized: ${PINECONE_INDEX_NAME}`);

  // 5. Clear default namespace so re-runs don't duplicate vectors
  try {
    await pineconeIndex.deleteAll();
    console.log("Cleared existing vectors in default namespace.");
  } catch (err) {
    if (err?.name === "PineconeNotFoundError" || err?.status === 404) {
      console.log("Namespace is empty (nothing to delete), continuing...");
    } else {
      throw err;
    }
  }

  // 6. Embed chunks and upload to Pinecone
  await PineconeStore.fromDocuments(chunkedPDF, embeddings, {
    pineconeIndex,
    maxConcurrency: 5,
  });

  console.log(`Successfully indexed ${chunkedPDF.length} chunks into Pinecone.`);
}

try {
  await indexPDF();
} catch (error) {
  console.error("Ingestion failed:", error);
  process.exit(1);
}
