import * as dotenv from "dotenv";
import { PDFLoader } from "@langchain/community/document_loaders/fs/pdf";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import { GoogleGenerativeAIEmbeddings } from "@langchain/google-genai";
import { Pinecone } from "@pinecone-database/pinecone";
import { PineconeStore } from "@langchain/pinecone";

dotenv.config({path:"../.env"});

async function indexPDF() {
  // 1. Load the PDF
  const PDF_Path = "../uploads/anatomy.pdf";
  const pdfloader = new PDFLoader(PDF_Path);
  const rawPDF = await pdfloader.load();

  console.log(rawPDF.length);

  // 2. Create the chunk of the PDF
  const textSplitter = new RecursiveCharacterTextSplitter({
    chunkSize: 1000,
    chunkOverlap: 200,
  });
  const chunkedPDF = await textSplitter.splitDocuments(rawPDF);

  console.log(chunkedPDF.length);

  // 3. Initializing the Embedding model
  const embeddings = new GoogleGenerativeAIEmbeddings({
    apiKey: process.env.GEMINI_API_KEY,
    model: "text-embedding-004",
  });
  console.log("Embedding Initialized");

  // 4. Initialize Pinecone Client
  const pinecone = new Pinecone({
    apiKey: process.env.PINECONE_API_KEY,
  });
  const pineconeIndex = await pinecone.Index(process.env.PINECONE_INDEX_NAME);
  console.log("Pinecone Initialized");

  // 5. Embed Chunks and Upload to Pinecone by langchain
  await PineconeStore.fromDocuments(chunkedPDF, embeddings, {
    pineconeIndex,
    maxConcurrency: 5,
  });

  console.log("PDF Indexed Successfully");
}

indexPDF();
