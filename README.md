# Anatomy RAG Chatbot

A retrieval-augmented generation (RAG) chatbot that answers human anatomy questions grounded in a single PDF (`next-app/data/Anatomy.pdf`). Built with **Next.js (App Router)**, **Gemini** for generation and embeddings, and **Pinecone** as the vector database.

## Features

- Streaming-style chat UI with quick prompts, markdown-rendered answers, and loading indicator
- Stateless `/api/chat` route: the client sends the last 10 messages as history; the server keeps no session state
- Query rewriting for follow-up questions (skipped on the first turn)
- Strictly grounded answers — responds with "I could not find the answer in the provided document." when nothing relevant is retrieved
- Re-runnable ingestion script that clears the Pinecone namespace before re-indexing

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16 (App Router, JavaScript) |
| UI | React 19, Tailwind CSS v4 (`@tailwindcss/postcss`), `react-markdown`, `axios` |
| LLM | Gemini via `@google/genai` (model from `GEMINI_MODEL`, default `gemini-3.6-flash`) |
| Embeddings | `gemini-embedding-001` at 768 dimensions (`@langchain/google-genai`) |
| Retrieval | Pinecone (`@pinecone-database/pinecone`, `@langchain/pinecone`), `topK: 6`, score threshold `0.4` |
| Ingestion | `PDFLoader`, `RecursiveCharacterTextSplitter` (chunk 1000 / overlap 200) |

## Project Structure

```
next-app/
├── data/Anatomy.pdf          # Knowledge base (14-page anatomy PDF)
├── scripts/ingest.mjs        # PDF → chunks → embeddings → Pinecone
├── src/
│   ├── app/
│   │   ├── api/chat/route.js # POST /api/chat handler
│   │   ├── globals.css       # Tailwind v4 + Space Grotesk + custom utilities
│   │   ├── layout.jsx
│   │   └── page.jsx          # Chat UI
│   └── lib/rag.js            # Shared RAG pipeline (retrieval + generation)
├── .env.example
├── package.json
└── postcss.config.mjs
```

## Prerequisites

- Node.js **22.x**
- A Gemini API key (Google AI Studio)
- A Pinecone account, API key, and an index with **768 dimensions** and cosine similarity (metric optional)

## Local Setup

```bash
cd next-app
npm install
cp .env.example .env.local
```

Fill in `next-app/.env.local`:

```env
GEMINI_API_KEY=your_gemini_api_key
PINECONE_API_KEY=your_pinecone_api_key
PINECONE_INDEX_NAME=your_index_name
GEMINI_MODEL=gemini-3.6-flash
```

### Ingest the PDF into Pinecone

Make sure your Pinecone index is **768-dimensional** first, then run:

```bash
npm run ingest
```

The script loads `data/Anatomy.pdf`, splits it into chunks, embeds them with `gemini-embedding-001` (768 dims), clears the default namespace (empty-namespace 404s are ignored), and upserts all chunks. Re-running `npm run ingest` is safe — existing vectors are replaced.

### Run locally

```bash
npm run dev     # http://localhost:3000
```

Open `http://localhost:3000` and start asking anatomy questions. To test the production build:

```bash
npm run build
npm start
```

## API

`POST /api/chat`

Request body:

```json
{
  "message": { "text": "Define human anatomy" },
  "history": [{ "sender": "user", "text": "..." }, { "sender": "ai", "text": "..." }]
}
```

- `message.text` is required and must be ≤ 2000 characters (400 otherwise)
- `history` is optional; only the last 10 messages are used
- Response: `{ "result": "<answer>" }`
- Errors: 400 for validation failures, 500 `{ "error": "Something went wrong while generating an answer." }` for unexpected failures

## Deploying to Vercel

1. Push the repository to GitHub.
2. In Vercel, **Add New Project** and import the repo.
3. Set **Root Directory** to `next-app`.
4. Add the environment variables (Production, Preview, Development):
   - `GEMINI_API_KEY`
   - `PINECONE_API_KEY`
   - `PINECONE_INDEX_NAME`
   - `GEMINI_MODEL` (optional, defaults to `gemini-3.6-flash`)
5. Framework preset: **Next.js**. Build command `npm run build`, install command `npm install` (auto-detected).
6. Deploy.

Notes:
- Ingestion is not run on Vercel; run `npm run ingest` locally (or from CI) whenever the PDF or embedding model changes.
- API keys stay server-side — they are only read in the `/api/chat` route via `src/lib/rag.js` and in `scripts/ingest.mjs`. Never prefix them with `NEXT_PUBLIC_`.
- Do not commit `.env.local`; it is gitignored (`.env*` is ignored, `.env.example` is tracked).
