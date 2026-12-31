import { NextResponse } from "next/server";
import { chatting } from "@/lib/rag";

export async function POST(req) {
  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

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
    const result = await chatting(
      queryFromUser,
      Array.isArray(history) ? history : []
    );
    return NextResponse.json({ result });
  } catch (error) {
    console.error("Chat generation failed:", error);
    return NextResponse.json(
      { error: "Something went wrong while generating an answer." },
      { status: 500 }
    );
  }
}
