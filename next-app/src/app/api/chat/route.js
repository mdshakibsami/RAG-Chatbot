import { NextResponse } from "next/server";
import { chatting } from "@/lib/rag";

export async function POST(req) {
  // Parse request JSON safely
  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  // Validate incoming chat message
  const { message, history = [] } = body ?? {};
  const queryFromUser = typeof message?.text === "string" ? message.text.trim() : "";

  if (!queryFromUser) {
    return NextResponse.json({ error: "Message is required." }, { status: 400 });
  }
  if (queryFromUser.length > 2000) {
    return NextResponse.json(
      { error: "Message must be 2000 characters or fewer." },
      { status: 400 }
    );
  }

  try {
    // Generate answer via RAG pipeline
    const result = await chatting(
      queryFromUser,
      Array.isArray(history) ? history : []
    );
    return NextResponse.json({ result });
  } catch (error) {
    // Return friendly 429 on quota exhaustion
    if (error?.code === "RATE_LIMIT_EXCEEDED" || error?.status === 429) {
      console.error("Rate limit reached:", error?.message);
      return NextResponse.json(
        {
          error: "Free API limit has been reached. Please try again later.",
          code: "RATE_LIMIT_EXCEEDED",
        },
        { status: 429 }
      );
    }

    // Surface temporary model overload clearly
    if (error?.status === 503) {
      console.error("Models overloaded:", error?.message);
      return NextResponse.json(
        {
          error:
            error?.message ||
            "AI models are temporarily overloaded. Please try again in a moment.",
          code: "MODELS_OVERLOADED",
        },
        { status: 503 }
      );
    }

    console.error("Chat generation failed:", error);
    return NextResponse.json(
      { error: "Something went wrong while generating an answer." },
      { status: 500 }
    );
  }
}
