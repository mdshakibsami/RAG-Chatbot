import { useState, useRef, useEffect } from "react";
import axios from "axios";

const quickPrompts = [
  "Define human anatomy and its two major branches",
  "Explain the Greek roots of the word anatomy",
  "Contrast gross (macroscopic) vs microscopic (histology) anatomy",
  "Summarize how tissues are prepared and stained for histology (H&E)",
  "List the structural levels of organization from atom to organism",
  "Name the dorsal vs ventral body cavities and key organs",
  "Describe the standard anatomical planes and what they separate",
];

function App() {
  const [messages, setMessages] = useState([]);
  const [inputValue, setInputValue] = useState("");
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSendMessage = async (e) => {
    e.preventDefault();

    if (!inputValue.trim()) return;

    const userMessage = {
      id: Date.now(),
      text: inputValue,
      sender: "user",
    };

    setMessages((prev) => [...prev, userMessage]);
    setInputValue("");
    setLoading(true);

    try {
      const response = await axios.post("http://localhost:3000/chat", {
        // const response = await axios.post("https://rag-chatbot-backend1.onrender.com/chat", {
        message: userMessage,
      });

      const aiMessage = {
        id: Date.now() + 1,
        text: response.data.result,
        sender: "ai",
      };

      setMessages((prev) => [...prev, aiMessage]);
    } catch (error) {
      const fallback = {
        id: Date.now() + 1,
        text: "I am offline right now. Try again in a moment.",
        sender: "ai",
      };

      setMessages((prev) => [...prev, fallback]);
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
    <div className="min-h-screen bg-slate-100 text-slate-900">
      <div className="mx-auto flex min-h-screen max-w-4xl flex-col px-4 py-6 md:px-6 md:py-8">
        <header className="mb-4 flex flex-col gap-3 border-b border-slate-200 pb-4">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-600">
                Anatomy mode
              </p>
              <h1 className="text-2xl font-semibold text-slate-900">
                Human Anatomy Chat
              </h1>
              <p className="text-sm text-slate-600">
                Clear, concise answers about structures, systems, and clinical
                landmarks.
              </p>
            </div>
            <button
              type="button"
              onClick={handleClear}
              className="self-start rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 shadow-sm transition hover:border-slate-300 hover:shadow"
            >
              New chat
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {quickPrompts.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => handleQuickPrompt(prompt)}
                className="rounded-full border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700 transition hover:border-emerald-300 hover:text-emerald-700"
              >
                {prompt}
              </button>
            ))}
          </div>
        </header>

        <main className="flex flex-1 flex-col gap-4">
          <section className="flex-1 rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex h-full flex-col">
              <div className="flex items-center gap-2 border-b border-slate-200 px-4 py-3 text-xs text-slate-500">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                Specialized in human anatomy
              </div>

              <div
                className="flex-1 space-y-4 overflow-y-auto px-4 py-5"
                id="chat-scroll"
              >
                {messages.length === 0 && !loading && (
                  <div className="flex h-full flex-col items-center justify-center gap-2 text-center text-slate-500">
                    <p className="text-lg font-semibold text-slate-800">
                      Ask about anatomy
                    </p>
                    <p className="text-sm">
                      Structures, relations, innervation, blood supply, surface
                      landmarks, or clinical correlations.
                    </p>
                  </div>
                )}

                {messages.map((message) => (
                  <div
                    key={message.id}
                    className={`flex gap-3 ${
                      message.sender === "user"
                        ? "flex-row-reverse"
                        : "flex-row"
                    }`}
                  >
                    <div
                      className={`mt-1 h-8 w-8 shrink-0 rounded-full text-center text-[11px] font-semibold leading-8 ${
                        message.sender === "user"
                          ? "bg-emerald-600 text-white"
                          : "bg-slate-200 text-slate-700"
                      }`}
                    >
                      {message.sender === "user" ? "You" : "AI"}
                    </div>
                    <div
                      className={`max-w-2xl rounded-2xl border px-4 py-3 text-sm leading-relaxed shadow-sm ${
                        message.sender === "user"
                          ? "border-emerald-100 bg-emerald-50 text-emerald-900"
                          : "border-slate-200 bg-white text-slate-800"
                      }`}
                    >
                      <p className="whitespace-pre-wrap text-[15px] leading-relaxed">
                        {message.text}
                      </p>
                    </div>
                  </div>
                ))}

                {loading && (
                  <div className="flex items-center gap-3 text-sm text-slate-600">
                    <div className="mt-1 h-8 w-8 shrink-0 rounded-full bg-slate-200 text-center text-[11px] font-semibold leading-8 text-slate-700">
                      AI
                    </div>
                    <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
                      <div className="flex gap-1">
                        <span className="h-2 w-2 animate-bounce rounded-full bg-emerald-500" />
                        <span className="h-2 w-2 animate-bounce rounded-full bg-emerald-400 animation-delay-100" />
                        <span className="h-2 w-2 animate-bounce rounded-full bg-emerald-300 animation-delay-200" />
                      </div>
                      Thinking…
                    </div>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <form
              onSubmit={handleSendMessage}
              className="flex flex-col gap-3 md:flex-row md:items-center"
            >
              <div className="relative flex-1">
                <input
                  ref={inputRef}
                  type="text"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  placeholder="Ask about a region, structure, or clinical scenario"
                  disabled={loading}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 shadow-inner outline-none transition focus:border-emerald-300 focus:ring-2 focus:ring-emerald-100 disabled:opacity-60"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 active:translate-y-[1px] disabled:opacity-60"
              >
                {loading ? "Sending" : "Send"}
              </button>
            </form>
            <p className="mt-2 text-xs text-slate-500">
              Grounded in anatomy. Keep questions specific for best results.
            </p>
          </section>
        </main>
      </div>
    </div>
  );
}

export default App;
