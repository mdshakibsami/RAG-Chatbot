import { GoogleGenAI } from "@google/genai";
import { GoogleGenerativeAIEmbeddings } from "@langchain/google-genai";
import { Pinecone } from "@pinecone-database/pinecone";

const DEFAULT_MODELS = [
  "gemini-3.8-flash",
  "gemini-3.6-flash",
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
];

// Ordered free-tier model list, env override first
export const MODELS = [
  ...new Set(
    [process.env.GEMINI_MODEL, ...DEFAULT_MODELS].filter(Boolean)
  ),
];

const EMBEDDING_NAME = "gemini-embedding-001";
const EMBEDDING_DIMENSIONS = 768;
const TOP_K = 6;
const MIN_SCORE = 0.4;
const MAX_HISTORY_MESSAGES = 10;
const MODEL_TIMEOUT_MS = 18000;
const EMBED_TIMEOUT_MS = 20000;
const REQUEST_BUDGET_MS = 52000;

export const NOT_FOUND_MESSAGE =
  "I could not find the answer in the provided document.";

export function isRateLimitOrQuotaError(error) {
  // Classify quota / rate-limit / model errors
  const status = Number(
    error?.status ?? error?.statusCode ?? error?.response?.status
  );
  const code = String(error?.code ?? error?.error?.status ?? "");
  const message = String(error?.message ?? "").toLowerCase();

  const isRateLimit =
    status === 429 ||
    code === "RESOURCE_EXHAUSTED" ||
    /429|resource_exhausted|quota|rate.?limit/.test(message);

  const isModelUnavailable =
    status === 404 ||
    code === "NOT_FOUND" ||
    /404|not[_ ]?found/.test(message);

  const isOverloaded =
    status === 503 ||
    code === "UNAVAILABLE" ||
    error?.name === "AbortError" ||
    /503|unavailable|high demand|overloaded|abort|timed? ?out/.test(message);

  return { isRateLimit, isModelUnavailable, isOverloaded };
}

async function generateWithFallback(ai, contents, systemInstruction, deadline) {
  let lastError;
  let rateLimited = false;
  let overloaded = false;

  for (const model of MODELS) {
    const remaining = deadline - Date.now();
    if (remaining < 1000) {
      overloaded = true;
      break;
    }

    // Abort slow model before request deadline
    const controller = new AbortController();
    const timer = setTimeout(
      () => controller.abort(),
      Math.min(MODEL_TIMEOUT_MS, remaining)
    );
    try {
      return await ai.models.generateContent({
        model,
        contents,
        config: { systemInstruction, abortSignal: controller.signal },
      });
    } catch (error) {
      const { isRateLimit, isModelUnavailable, isOverloaded } =
        isRateLimitOrQuotaError(error);

      // Try next free model on 429/404/503
      if (isRateLimit || isModelUnavailable || isOverloaded) {
        if (isRateLimit) rateLimited = true;
        if (isOverloaded) overloaded = true;
        lastError = error;
        console.warn(
          `Model ${model} failed (${error?.status ?? error?.code ?? "quota/unavailable"}); trying next model.`
        );
        continue;
      }

      // Rethrow unexpected errors immediately
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // Prefer rate-limit error when present
  if (rateLimited) {
    const err = new Error(
      "All Gemini models failed due to rate limits or quota exhaustion."
    );
    err.code = "RATE_LIMIT_EXCEEDED";
    err.status = 429;
    throw err;
  }

  // All models temporarily overloaded
  if (overloaded) {
    const err = new Error(
      "AI models are temporarily overloaded. Please try again in a moment."
    );
    err.code = "MODELS_OVERLOADED";
    err.status = 503;
    throw err;
  }

  throw lastError ?? new Error("No Gemini models available.");
}

// Lazily initialize clients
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
      model: EMBEDDING_NAME,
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

// Map history to Gemini format
function toGeminiContents(history) {
  return history
    .slice(-MAX_HISTORY_MESSAGES)
    .filter((entry) => entry && typeof entry.text === "string" && entry.text.trim())
    .map((entry) => ({
      role: entry.sender === "ai" ? "model" : "user",
      parts: [{ text: entry.text }],
    }));
}

export async function chatting(userQuestion, history = []) {
  // Track request deadline below Vercel limit
  const deadline = Date.now() + REQUEST_BUDGET_MS;

  // Convert history for Gemini
  const priorContents = toGeminiContents(history);

  // Build search query without LLM
  let searchQuery = userQuestion;
  if (history.length > 0 && userQuestion.trim().split(/\s+/).length < 8) {
    const lastUserMsg = [...history].reverse().find((m) => m.sender === "user");
    if (lastUserMsg?.text) {
      searchQuery = `${lastUserMsg.text} ${userQuestion}`;
    }
  }
  console.log("From query:", userQuestion);

  // Embed query with a bounded timeout
  const embedTimeout = Math.max(
    1000,
    Math.min(EMBED_TIMEOUT_MS, deadline - Date.now())
  );
  const queryVector = await Promise.race([
    getEmbeddings().embedQuery(searchQuery),
    new Promise((_, reject) =>
      setTimeout(() => {
        const err = new Error("Embedding request timed out.");
        err.code = "MODELS_OVERLOADED";
        err.status = 503;
        reject(err);
      }, embedTimeout)
    ),
  ]);

  // Retrieve top 6 matching chunks
  const searchResults = await getPineconeIndex().query({
    topK: TOP_K,
    vector: queryVector,
    includeMetadata: true,
  });

  // Filter by score and text
  const matches = (searchResults.matches || []).filter(
    (m) => (m.score ?? 1) >= MIN_SCORE && m.metadata?.text
  );

  if (matches.length === 0) {
    return NOT_FOUND_MESSAGE;
  }

  // Join retrieved chunks as context
  const context = matches.map((m) => m.metadata.text).join("\n\n---\n\n");

  // Generate grounded answer with fallback
  const response = await generateWithFallback(
    getAI(),
    [...priorContents, { role: "user", parts: [{ text: userQuestion }] }],
    `You have to behave like an Anatomy Expert.
You will be given a context of relevant information from an anatomy PDF and a user question.
Your task is to answer the user's question based ONLY on the provided context.
If the answer is not in the context, you must say: "I could not find the answer in the provided document."
Keep your answers clear,and educational.

    Context: ${context}`,
    deadline
  );

  console.log("\n", response.text);
  return response.text;
}

export default chatting;
