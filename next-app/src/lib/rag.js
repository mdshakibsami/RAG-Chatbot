import { GoogleGenAI } from "@google/genai";
import { GoogleGenerativeAIEmbeddings } from "@langchain/google-genai";
import { Pinecone } from "@pinecone-database/pinecone";

export const MODEL = process.env.GEMINI_MODEL || "gemini-3.6-flash";

const EMBEDDING_MODEL = "gemini-embedding-001";
const EMBEDDING_DIMENSIONS = 768;
const TOP_K = 6;
const MIN_SCORE = 0.4;
const MAX_HISTORY_MESSAGES = 10;

export const NOT_FOUND_MESSAGE =
  "I could not find the answer in the provided document.";

// Lazily initialize clients so the module can be imported at build time
// without credentials present.
let _ai = null;
function getAI() {
  if (!_ai) {
    _ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  }
  return _ai;
}

let _embeddings = null;
function getEmbeddings() {
  if (!_embeddings) {
    _embeddings = new GoogleGenerativeAIEmbeddings({
      apiKey: process.env.GEMINI_API_KEY,
      model: EMBEDDING_MODEL,
      outputDimensionality: EMBEDDING_DIMENSIONS,
    });
  }
  return _embeddings;
}

let _pineconeIndex = null;
function getPineconeIndex() {
  if (!_pineconeIndex) {
    const pinecone = new Pinecone({ apiKey: process.env.PINECONE_API_KEY });
    _pineconeIndex = pinecone.Index(process.env.PINECONE_INDEX_NAME);
  }
  return _pineconeIndex;
}

function toGeminiContents(history) {
  return history
    .slice(-MAX_HISTORY_MESSAGES)
    .filter((entry) => entry && typeof entry.text === "string" && entry.text.trim())
    .map((entry) => ({
      role: entry.sender === "ai" ? "model" : "user",
      parts: [{ text: entry.text }],
    }));
}

// Rewrite a follow-up question into a standalone question using chat history.
async function transformQuery(question, contents) {
  const response = await getAI().models.generateContent({
    model: MODEL,
    contents: [...contents, { role: "user", parts: [{ text: question }] }],
    config: {
      systemInstruction: `You are a query rewriting expert. Based on the provided chat history, rephrase the "Follow Up user Question" into a complete, standalone question that can be understood without the chat history.
    Only output the rewritten question and nothing else.
      `,
    },
  });
  return (response.text || question).trim();
}

export async function chatting(userQuestion, history = []) {
  const priorContents = toGeminiContents(history);

  // 0. Make the query standalone using history (skip on first turn)
  const standaloneQuestion =
    priorContents.length > 0
      ? await transformQuery(userQuestion, priorContents)
      : userQuestion;
  console.log("From query:", userQuestion);
  if (standaloneQuestion !== userQuestion) {
    console.log("Standalone query:", standaloneQuestion);
  }

  // 1. Embed the query
  const queryVector = await getEmbeddings().embedQuery(standaloneQuestion);

  // 2. Retrieve relevant chunks from Pinecone
  const searchResults = await getPineconeIndex().query({
    topK: TOP_K,
    vector: queryVector,
    includeMetadata: true,
  });

  const matches = (searchResults.matches || []).filter(
    (m) => (m.score ?? 1) >= MIN_SCORE && m.metadata?.text
  );

  if (matches.length === 0) {
    return NOT_FOUND_MESSAGE;
  }

  const context = matches.map((m) => m.metadata.text).join("\n\n---\n\n");

  // 3. Send query + context to the LLM
  const response = await getAI().models.generateContent({
    model: MODEL,
    contents: [...priorContents, { role: "user", parts: [{ text: userQuestion }] }],
    config: {
      systemInstruction: `You have to behave like an Anatomy Expert.
You will be given a context of relevant information from an anatomy PDF and a user question.
Your task is to answer the user's question based ONLY on the provided context.
If the answer is not in the context, you must say: "I could not find the answer in the provided document."
Keep your answers clear,and educational.

    Context: ${context}`,
    },
  });

  console.log("\n", response.text);
  return response.text;
}

export default chatting;
