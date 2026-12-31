"use client";

import { useState, useRef, useEffect } from "react";
import axios from "axios";
import ReactMarkdown from "react-markdown";

const quickPrompts = [
  "Define human anatomy",
  "Gross vs microscopic",
  "Body cavities & planes",
];

const faqs = [
  {
    q: "What is this chat?",
    a: "An anatomy study helper that answers your questions using the provided Anatomy PDF.",
  },
  {
    q: "Where do the answers come from?",
    a: "Only from Anatomy.pdf. If the document does not cover a topic, the bot says it could not find the answer.",
  },
  {
    q: "How do I ask a question?",
    a: "Type in the message bar below or tap a suggestion pill, then press the send arrow.",
  },
  {
    q: "Can I ask follow-up questions?",
    a: "Yes. Your last 10 messages are sent along so follow-ups keep their context.",
  },
  {
    q: "Why did I get a limit message?",
    a: "The free Gemini API quota may be exhausted. Wait a little and try again.",
  },
  {
    q: "Is this medical advice?",
    a: "No. It is meant for learning and study only.",
  },
];

const markdownComponents = {
  p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
  ul: ({ children }) => (
    <ul className="mb-2 list-disc space-y-1 pl-5 last:mb-0">{children}</ul>
  ),
  ol: ({ children }) => (
    <ol className="mb-2 list-decimal space-y-1 pl-5 last:mb-0">{children}</ol>
  ),
  li: ({ children }) => <li>{children}</li>,
  strong: ({ children }) => (
    <strong className="font-semibold text-slate-900">{children}</strong>
  ),
  h1: ({ children }) => (
    <h1 className="mb-2 text-lg font-semibold text-slate-900">{children}</h1>
  ),
  h2: ({ children }) => (
    <h2 className="mb-2 text-base font-semibold text-slate-900">{children}</h2>
  ),
  h3: ({ children }) => (
    <h3 className="mb-2 text-[15px] font-semibold text-slate-900">{children}</h3>
  ),
  code: ({ children }) => (
    <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[13px]">
      {children}
    </code>
  ),
  a: ({ children, href }) => (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="text-blue-600 underline"
    >
      {children}
    </a>
  ),
};

function AnatomyBadge({ className = "h-11 w-11" }) {
  return (
    <span
      className={`flex items-center justify-center bg-gradient-to-br from-sky-500 via-blue-500 to-indigo-500 text-white shadow-[0_8px_20px_-6px_rgba(59,130,246,0.6)] ${className}`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" fill="none" className="h-1/2 w-1/2">
        <path
          d="M12 6.5C10.4 5.2 8.3 4.5 5 4.5v13c3.3 0 5.4.7 7 2 1.6-1.3 3.7-2 7-2v-13c-3.3 0-5.4.7-7 2z"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
        <path
          d="M12 6.5v13"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
        <path
          d="M8 9.5h1.5M14.5 9.5H16M8 12.5h1.5M14.5 12.5H16"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          opacity="0.85"
        />
      </svg>
    </span>
  );
}

function ArrowUpIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="h-4 w-4" aria-hidden="true">
      <path
        d="M12 19V5m0 0l-6 6m6-6l6 6"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ChipIcon() {
  return (
    <span
      className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-slate-800 text-white"
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" fill="none" className="h-3 w-3">
        <path
          d="M12 6.5C10.4 5.2 8.3 4.5 5 4.5v13c3.3 0 5.4.7 7 2 1.6-1.3 3.7-2 7-2v-13c-3.3 0-5.4.7-7 2z"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path d="M12 6.5v13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
    </span>
  );
}

export default function Home() {
  const [messages, setMessages] = useState([]);
  const [inputValue, setInputValue] = useState("");
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const handleSendMessage = async (e) => {
    e?.preventDefault();
    if (!inputValue.trim() || loading) return;

    const userMessage = {
      id: Date.now(),
      text: inputValue,
      sender: "user",
    };
    const history = messages.slice(-10);

    setMessages((prev) => [...prev, userMessage]);
    setInputValue("");
    setLoading(true);

    try {
      const response = await axios.post("/api/chat", {
        message: userMessage,
        history,
      });
      setMessages((prev) => [
        ...prev,
        { id: Date.now() + 1, text: response.data.result, sender: "ai" },
      ]);
    } catch (error) {
      const isRateLimited =
        error.response?.status === 429 ||
        error.response?.data?.code === "RATE_LIMIT_EXCEEDED";
      const isOverloaded =
        error.response?.status === 503 ||
        error.response?.data?.code === "MODELS_OVERLOADED";
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          text: isRateLimited
            ? "Free API limit has been reached. Please try again later."
            : isOverloaded
              ? "AI models are temporarily overloaded. Please try again in a moment."
              : "I am offline right now. Try again in a moment.",
          sender: "ai",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleQuickPrompt = (prompt) => {
    setInputValue(prompt);
    inputRef.current?.focus();
  };

  const handleClear = () => {
    setMessages([]);
    setInputValue("");
    inputRef.current?.focus();
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-gradient-to-b from-[#e8eef7] to-[#dfe8f6] text-slate-800">
      {/* Soft blue glow rising from the bottom */}
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-64 bg-[radial-gradient(ellipse_at_bottom,_rgba(147,197,253,0.55)_0%,_rgba(191,219,254,0.28)_45%,_transparent_75%)]"
        aria-hidden="true"
      />

      <div className="relative mx-auto flex min-h-dvh w-full max-w-6xl flex-col px-4 sm:px-6 lg:h-dvh">
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-5 py-5 sm:py-6 lg:grid-cols-[320px_minmax(0,1fr)]">
          {/* FAQ column (left on desktop) */}
          <aside className="order-2 relative z-10 flex min-h-0 flex-col lg:order-1 lg:overflow-y-auto">
            <h2 className="px-1 pb-2 text-sm font-semibold uppercase tracking-[0.14em] text-slate-500">
              FAQ
            </h2>
            <div className="space-y-2.5 pb-2">
              {faqs.map((item) => (
                <div
                  key={item.q}
                  className="rounded-2xl border border-white/80 bg-white/70 p-4 shadow-sm backdrop-blur"
                >
                  <p className="text-[13px] font-semibold text-slate-800">
                    {item.q}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {item.a}
                  </p>
                </div>
              ))}
            </div>
          </aside>
          {/* Chatbot column (takes remaining width) */}
          <section className="order-1 flex min-h-[70vh] min-w-0 flex-col lg:order-2 lg:min-h-0">
            <header className="relative z-10 flex items-start justify-between gap-3 px-1 pb-3">
              <div>
                <h1 className="text-xl font-medium tracking-tight text-slate-800 sm:text-2xl">
                  Anatomy Explainer Bot
                </h1>
                <p className="mt-1.5 flex items-center gap-2 text-xs text-slate-500">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  Connected to Anatomy PDF
                </p>
              </div>
              <button
                type="button"
                onClick={handleClear}
                className="shrink-0 rounded-full border border-white/80 bg-white/70 px-3.5 py-1.5 text-xs font-medium text-slate-600 shadow-sm backdrop-blur transition hover:bg-white hover:text-slate-800"
              >
                New chat
              </button>
            </header>

            {/* About & how-to instructions */}
            <div className="relative z-10 mb-3 rounded-2xl border border-white/70 bg-white/60 px-4 py-3 text-xs leading-relaxed text-slate-600 backdrop-blur">
              <p>
                <span className="font-semibold text-slate-700">About:</span>{" "}
                Ask human anatomy questions and get answers grounded only in the
                provided Anatomy PDF.
              </p>
              <p className="mt-1">
                <span className="font-semibold text-slate-700">How to use:</span>{" "}
                Type a question below or pick a suggestion pill, then press the
                send arrow. Follow-ups remember your last 10 messages.
              </p>
            </div>

            <main className="relative z-10 flex min-h-0 flex-1 flex-col">
              {messages.length === 0 && !loading ? (
                <div className="flex flex-1 flex-col items-center justify-center gap-5 px-4 pb-6 text-center">
                  <AnatomyBadge className="h-11 w-11 rounded-2xl" />
                  <h2 className="text-2xl font-medium leading-snug tracking-tight text-slate-700 sm:text-3xl">
                    What would you
                    <br />
                    like to learn today?
                  </h2>
                </div>
              ) : (
                <div
                  id="chat-scroll"
                  className="flex-1 space-y-4 overflow-y-auto pb-6 pr-1 pt-2"
                >
                  {messages.map((message) => (
                    <div
                      key={message.id}
                      className={`flex ${
                        message.sender === "user" ? "justify-end" : "justify-start"
                      }`}
                    >
                      {message.sender === "user" ? (
                        <div className="max-w-[85%] rounded-2xl rounded-br-md bg-blue-100/80 px-4 py-2.5 text-[15px] leading-relaxed text-slate-800 sm:max-w-[75%]">
                          <p className="whitespace-pre-wrap">{message.text}</p>
                        </div>
                      ) : (
                        <div className="flex max-w-[92%] items-start gap-2.5 sm:max-w-[85%]">
                          <AnatomyBadge className="mt-1 h-7 w-7 shrink-0 rounded-lg" />
                          <div className="min-w-0 rounded-2xl rounded-tl-md border border-slate-100 bg-white px-4 py-3 text-[15px] leading-relaxed text-slate-700 shadow-sm">
                            <ReactMarkdown components={markdownComponents}>
                              {message.text ?? ""}
                            </ReactMarkdown>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}

                  {loading && (
                    <div className="flex items-start gap-2.5">
                      <AnatomyBadge className="mt-1 h-7 w-7 shrink-0 rounded-lg" />
                      <div className="flex items-center gap-2 rounded-2xl rounded-tl-md border border-slate-100 bg-white px-4 py-3 shadow-sm">
                        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-blue-500" />
                        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-blue-400 animation-delay-100" />
                        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-blue-300 animation-delay-200" />
                      </div>
                    </div>
                  )}

                  <div ref={messagesEndRef} />
                </div>
              )}
            </main>

            {/* Bottom composer */}
            <footer className="relative z-10 pb-1">
              <div className="mb-3 flex flex-wrap gap-2">
                {quickPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => handleQuickPrompt(prompt)}
                    className="inline-flex items-center gap-2 rounded-full border border-white/90 bg-white/80 px-3.5 py-2 text-xs font-medium text-slate-700 shadow-sm backdrop-blur transition hover:bg-white hover:text-slate-900"
                  >
                    <ChipIcon />
                    {prompt}
                  </button>
                ))}
              </div>

              <form
                onSubmit={handleSendMessage}
                className="flex items-center gap-1.5 rounded-full border border-white bg-white/90 py-1.5 pl-5 pr-1.5 shadow-[0_10px_30px_-12px_rgba(70,110,180,0.35)] backdrop-blur"
              >
                <input
                  ref={inputRef}
                  type="text"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  placeholder="Type a message..."
                  disabled={loading}
                  className="min-w-0 flex-1 border-0 bg-transparent px-1 py-2 text-sm text-slate-800 outline-none placeholder:text-slate-400 disabled:opacity-60"
                />
                <button
                  type="submit"
                  disabled={loading || !inputValue.trim()}
                  aria-label="Send message"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-600 to-indigo-500 text-white shadow-sm transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ArrowUpIcon />
                </button>
              </form>
            </footer>
          </section>

        </div>
      </div>
    </div>
  );
}
