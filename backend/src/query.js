import * as dotenv from "dotenv";
import { GoogleGenerativeAIEmbeddings } from "@langchain/google-genai";
import { Pinecone } from "@pinecone-database/pinecone";
import { GoogleGenAI } from "@google/genai";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, "../.env") });

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
});
const History = [];

// Transform the query by history to make it more relavent
async function transformQuery(question) {
  History.push({
    role: "user",
    parts: [{ text: question }],
  });

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: History,
    config: {
      systemInstruction: `You are a query rewriting expert. Based on the provided chat history, rephrase the "Follow Up user Question" into a complete, standalone question that can be understood without the chat history.
    Only output the rewritten question and nothing else.
      `,
    },
  });

  History.pop();

  return response.text;
}

export default async function chatting(userQuestion) {
  // 0. Make the query more relatable by the history
  console.log("From query :", userQuestion);
  const transformUserQuestion = await transformQuery(userQuestion);

  // 1.  Convert the user query into embedding(vector)
  const embeddings = new GoogleGenerativeAIEmbeddings({
    apiKey: process.env.GEMINI_API_KEY,
    model: "text-embedding-004",
  });
  const userQuestionVector = await embeddings.embedQuery(transformUserQuestion);

  // 2. Search Relevant document into vector DB
  const pinecone = new Pinecone({
    apiKey: process.env.PINECONE_API_KEY,
  });
  const pineconeIndex = pinecone.Index(process.env.PINECONE_INDEX_NAME);

  const searchReasults = await pineconeIndex.query({
    topK: 15,
    vector: userQuestionVector,
    includeMetadata: true,
  });

  const context = searchReasults.matches
    .map((match) => match.metadata.text)
    .join("\n\n---\n\n");

  // 3. Query + Context to LLM
  History.push({
    role: "user",
    parts: [{ text: userQuestion }],
  });
  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: History,
    config: {
      systemInstruction: `You have to behave like an Anatomy Expert.
You will be given a context of relevant information from an anatomy PDF and a user question.
Your task is to answer the user's question based ONLY on the provided context.
If the answer is not in the context, you must say: "I could not find the answer in the provided document."
Keep your answers clear,and educational.
      
    Context: ${context}`,
    },
  });

  History.push({
    role: "model",
    parts: [{ text: response.text }],
  });

  console.log("\n");
  console.log(response.text);
  return response.text;
}
