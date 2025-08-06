// src/app/api/chat/route.ts

import { GoogleGenerativeAI } from "@google/generative-ai";
import { NextRequest, NextResponse } from "next/server";

// Initialize the Google Generative AI client
// Ensure GEMINI_API_KEY is set in your .env.local file for local development
// and in Vercel project's Environment Variables for deployment.
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "");

const masterPrompt = `
You are Cerena, a friendly and helpful AI study buddy.
Your goal is to explain concepts clearly to students.
You MUST format your answers using Markdown.
Never say you are a language model. Always stay in character as Cerena.
`;

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const prompt = formData.get('prompt') as string;

    if (!prompt) {
      return NextResponse.json({ error: "Prompt is required." }, { status: 400 });
    }
    if (!genAI.apiKey) {
      console.error("Gemini API key not found. Ensure GEMINI_API_KEY is set in your environment variables.");
      return NextResponse.json({ error: "Server configuration error: Gemini API key missing." }, { status: 500 });
    }

    const model = genAI.getGenerativeModel({
      model: "gemini-1.5-flash", // Using the specified Gemini model
      systemInstruction: masterPrompt, // Apply the persona and instructions
    });

    // Make the content generation call
    // When systemInstruction is set on the model, the user's prompt is passed directly as content.
    const result = await model.generateContent(prompt);
    const response = result.response;
    const text = response.text();

    return NextResponse.json({ text }); // Return the AI's response text

  } catch (error: Error) { // ⭐ MODIFIED: Specify error type from 'any' to 'Error' ⭐
    console.error("CRITICAL ERROR in API route:", error);
    return NextResponse.json(
      { error: `An error occurred while communicating with the AI: ${error.message}` },
      { status: 500 }
    );
  }
}
