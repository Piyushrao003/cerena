// src/app/api/quiz/route.ts

import { GoogleGenerativeAI } from "@google/generative-ai";
import { NextRequest, NextResponse } from "next/server";

// Initialize the Google Generative AI client
// Ensure GEMINI_API_KEY is set in your .env.local file for local development
// and in Vercel project's Environment Variables for deployment.
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "");

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const prompt = formData.get('prompt') as string;
    const file = formData.get('file') as Blob | null;
    const classLevel = formData.get('classLevel') as string;
    const difficulty = formData.get('difficulty') as string;
    const numQuestions = parseInt(formData.get('numQuestions') as string || '5', 10);

    // --- Input Validation ---
    if (!prompt && !file) {
      return NextResponse.json({ error: "Please provide a topic or upload a file." }, { status: 400 });
    }
    if (!genAI.apiKey) {
      console.error("Gemini API key not found. Ensure GEMINI_API_KEY is set in your environment variables.");
      return NextResponse.json({ error: "Server configuration error: Gemini API key missing." }, { status: 500 });
    }

    // --- Prepare Content for Gemini ---
    const modelName = "gemini-1.5-flash"; // Using a fast and multimodal model

    const requestParts: (
        { text: string } |
        { inlineData: { data: string; mimeType: string } }
    )[] = [];

    // Add file data if present
    // Note: For best text extraction from PDFs, consider parsing the PDF to text on the frontend
    // using a library like pdf.js and sending the extracted text as part of the 'prompt'.
    if (file) {
      const mimeType = file.type || 'application/octet-stream';
      const arrayBuffer = await file.arrayBuffer();
      const base64 = Buffer.from(arrayBuffer).toString('base64');
      requestParts.push({
        inlineData: {
          data: base64,
          mimeType: mimeType,
        },
      });
    }

    // Add the text prompt, ensuring it's always an object { text: string }
    if (prompt.trim()) {
      requestParts.push({ text: prompt });
    } else if (!file) { // This case should ideally be caught by initial validation
      return NextResponse.json({ error: "No content provided for quiz generation after processing." }, { status: 400 });
    }

    // Final check to ensure requestParts is not empty
    if (requestParts.length === 0) {
        return NextResponse.json({ error: "No valid input parts could be constructed for the AI. Please provide text or a valid file." }, { status: 400 });
    }

    // --- Quiz Generation System Instruction for Gemini ---
    // This detailed instruction guides Gemini to produce the exact JSON format and content.
    const quizSystemInstruction = `
      You are an expert quiz generator named Cerena. Your goal is to create accurate and engaging multiple-choice quizzes.
      
      Your task is to create a multiple-choice quiz based on the provided content.
      Each question must have exactly 4 options (A, B, C, D) and a single correct answer.
      Crucially, for each question, you MUST also provide a detailed, clear, and concise explanation for why the correct answer is right and why the other options are incorrect.

      The output MUST be a JSON array of question objects, strictly adhering to this format:

      [
        {
          "id": 1, // Unique ID for the question, starting from 1
          "question": "Your question text here?",
          "options": ["Option A", "Option B", "Option C", "Option D"],
          "correct_answer": "Correct Option Text (e.g., 'Option C')", // Ensure this matches one of the options exactly
          "explanation": "Detailed explanation for why this is the correct answer and why others are incorrect."
        },
        // ... more question objects
      ]

      Ensure the JSON is perfectly formed and contains no additional text, markdown, or conversational filler outside the JSON array.
      Do not include any preamble or postamble. Just the JSON array.

      Generate approximately ${numQuestions} questions. (Using "approximately" now to avoid AI getting stuck if it can't hit exactly)
      ${classLevel ? `The quiz should be suitable for a ${classLevel} class level.` : ''}
      ${difficulty ? `The difficulty level should be ${difficulty}.` : ''}
    `;

    // --- Configure Gemini Model and Generation ---
    const model = genAI.getGenerativeModel({
      model: modelName,
      systemInstruction: quizSystemInstruction,
    });

    const result = await model.generateContent({
      contents: [{ role: 'user', parts: requestParts }], // Correct structure for multimodal input with systemInstruction
      generationConfig: {
        responseMimeType: "application/json",
      },
    });

    const aiResponse = result.response;
    const aiQuizJsonString = aiResponse.text();

    if (!aiQuizJsonString) {
      throw new Error("Gemini did not return any content in its response.");
    }

    let parsedQuizArray;
    try {
        parsedQuizArray = JSON.parse(aiQuizJsonString);
    } catch (parseError) {
        console.error("Failed to parse AI response as JSON:", parseError);
        return NextResponse.json(
            { error: "AI returned invalid quiz format. Check AI's JSON output.", details: aiQuizJsonString },
            { status: 500 }
        );
    }

    // Validate if the parsed data is an array
    if (!Array.isArray(parsedQuizArray)) {
        console.error("AI returned valid JSON, but it is not an array of question objects.");
        console.error("AI Response Text:", aiQuizJsonString);
        return NextResponse.json(
            { error: "AI did not return questions in an array format.", details: aiQuizJsonString },
            { status: 500 }
        );
    }

    // ⭐ CRITICAL FIX: Enforce the exact number of questions by slicing the array ⭐
    let finalQuestions = parsedQuizArray;

    if (parsedQuizArray.length > numQuestions) {
        finalQuestions = parsedQuizArray.slice(0, numQuestions);
        console.warn(`AI generated ${parsedQuizArray.length} questions, truncating to ${numQuestions}.`);
    } else if (parsedQuizArray.length < numQuestions) {
        console.warn(`AI generated only ${parsedQuizArray.length} questions, less than the requested ${numQuestions}.`);
    }

    if (finalQuestions.length === 0) {
        return NextResponse.json(
            { error: "AI failed to generate any usable questions from the provided content.", details: aiQuizJsonString },
            { status: 500 }
        );
    }

    // Wrap the AI's JSON string (now processed) into the expected 'quizData.text' format for the frontend.
    const finalResponseData = {
        questions: finalQuestions // Use the post-processed array
    };

    return NextResponse.json({ quizData: { text: JSON.stringify(finalResponseData) } });

  } catch (error: Error) { // ⭐ MODIFIED: Specify error type from 'any' to 'Error' ⭐
    console.error("API Error (src/app/api/quiz/route.ts):", error);
    return NextResponse.json(
      { error: `Failed to generate quiz: ${(error as Error).message}` },
      { status: 500 }
    );
  }
}
