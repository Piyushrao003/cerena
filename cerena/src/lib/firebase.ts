// src/lib/firebase.ts

import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import {
  getFirestore,
  collection,
  addDoc,
  query,
  orderBy,
  getDocs,
  Timestamp,
  serverTimestamp,
  doc,
  setDoc,
  // updateDoc, // ⭐ REMOVED: This import is not directly used in the functions below, setDoc({ merge: true }) is used instead. ⭐
  getDoc,
  limit
} from "firebase/firestore";
import { v4 as uuidv4 } from 'uuid';

// ⭐ IMPORTANT: Your Firebase Configuration using Environment Variables ⭐
// Ensure these environment variables are set in your .env.local file for local development
// and in Vercel project's Environment Variables for deployment.
// They must be prefixed with NEXT_PUBLIC_ for Next.js to expose them to client-side code.
const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID // Optional
};

// Initialize Firebase App
// This prevents re-initialization errors during Next.js development (hot reloading)
const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();

// Get Firebase service instances (Auth and Firestore)
const auth = getAuth(app);
const db = getFirestore(app);

// -----------------------------------------------------------------------------
// ⭐ EXISTING CHAT FUNCTIONS (UNCHANGED) ⭐
// -----------------------------------------------------------------------------

export const createNewChatSession = async (userId: string, firstMessage: string) => {
    if (!userId) {
        console.warn("createNewChatSession: userId is missing.");
        return null;
    }
    try {
        const uniqueCode = uuidv4().split('-')[0]; // Generates a short unique ID part
        const customChatId = `c_${uniqueCode}`; // Prefix for chat IDs for clarity
        const chatDocRef = doc(db, "users", userId, "chats", customChatId); // Path: users/{userId}/chats/{chatId}

        await setDoc(chatDocRef, {
            title: firstMessage.substring(0, 40) + (firstMessage.length > 40 ? '...' : ''), // Title from first message
            createdAt: serverTimestamp(), // Firestore-generated timestamp
            userId: userId // Store userId for security rules verification
        });

        console.log(`New chat session created for user ${userId} with ID: ${customChatId}`);
        return customChatId;
    } catch (error: Error) { // ⭐ MODIFIED: Specify error type ⭐
        console.error("Error creating new chat session:", error);
        return null;
    }
}

export const saveChatMessage = async (userId: string, chatId: string, message: { sender: 'user' | 'bot', content: string }) => {
  if (!userId || !chatId || !message) {
      console.warn("saveChatMessage: Missing userId, chatId, or message data.");
      return;
  }
  try {
    const messagesCollectionRef = collection(db, "users", userId, "chats", chatId, "messages"); // Path: users/{userId}/chats/{chatId}/messages
    await addDoc(messagesCollectionRef, {
      ...message, // Spreads sender and content
      timestamp: serverTimestamp() // Firestore-generated timestamp
    });
    console.log(`Message saved to chat ${chatId} for user ${userId}.`);
  } catch (error: Error) { // ⭐ MODIFIED: Specify error type ⭐
    console.error("Error saving chat message: ", error);
  }
};

export const getChatHistory = async (userId: string, chatId: string) => {
  if (!userId || !chatId) {
      console.warn("getChatHistory: Missing userId or chatId.");
      return [];
  }
  try {
    const messagesCollectionRef = collection(db, "users", userId, "chats", chatId, "messages");
    const q = query(messagesCollectionRef, orderBy("timestamp", "asc")); // Order messages chronologically
    const querySnapshot = await getDocs(q); // Fetch all messages

    return querySnapshot.docs.map(doc => {
      const data = doc.data();
      return {
        id: doc.id,
        sender: data.sender,
        content: data.content,
        timestamp: (data.timestamp as Timestamp)?.toDate() || new Date() // Convert Firestore Timestamp to JS Date
      };
    });
  } catch (error: Error) { // ⭐ MODIFIED: Specify error type ⭐
    console.error("Error getting chat history: ", error);
    return []; // Return empty array on error
  }
};

export const getChatSessions = async (userId: string) => {
  if (!userId) {
      console.warn("getChatSessions: userId is missing.");
      return [];
  }
  try {
    const chatsCollectionRef = collection(db, "users", userId, "chats"); // Path: users/{userId}/chats
    const q = query(chatsCollectionRef, orderBy("createdAt", "desc"), limit(25)); // Get up to 25 most recent chats
    const querySnapshot = await getDocs(q);

    return querySnapshot.docs.map(doc => ({
      id: doc.id,
      title: doc.data().title || 'Untitled Chat', // Use existing title or default
    }));
  } catch (error: Error) { // ⭐ MODIFIED: Specify error type ⭐
    console.error("Error getting chat sessions:", error);
    return []; // Return empty array on error
  }
};

// -----------------------------------------------------------------------------
// ⭐ NEW FUNCTIONS FOR PROFILE DATA MANAGEMENT ⭐
// (These were previously added and remain unchanged, now fully integrated)
// -----------------------------------------------------------------------------

/**
 * Updates specific fields in a user's main profile document.
 * Creates the document if it doesn't exist (AuthContext's handleUserDoc also does this on first login).
 * @param userId The UID of the user.
 * @param data An object containing the fields to update (e.g., { studyStreak: 5, totalSessions: 10 }).
 */
export const updateUserProfile = async (userId: string, data: {
    studyStreak?: number;
    totalSessions?: number;
    favoriteSubject?: string;
    lastActive?: Timestamp; // Or FieldValue.serverTimestamp() from firebase/firestore
    settings?: Record<string, any>; // For user settings object
    [key: string]: any; // Allows for flexible updates of other properties
}) => {
    if (!userId || !data) {
        console.warn("Attempted to update user profile with missing userId or data.");
        return;
    }
    try {
        const userDocRef = doc(db, "users", userId);
        // setDoc with { merge: true } updates fields without overwriting the entire document
        await setDoc(userDocRef, data, { merge: true });
        console.log(`User profile for ${userId} updated successfully.`);
    } catch (error: Error) { // ⭐ MODIFIED: Specify error type ⭐
        console.error("Error updating user profile:", error);
    }
};

/**
 * Saves a new quiz result for a user.
 * @param userId The UID of the user.
 * @param quizResult Data about the completed quiz (score, subject, difficulty, etc.).
 */
export const saveQuizResult = async (userId: string, quizResult: {
    score: number;
    totalQuestions: number;
    subject: string;
    difficulty: string;
    timeTakenSeconds: number;
    timestamp?: Timestamp; // Will default to serverTimestamp if not provided
}) => {
    if (!userId || !quizResult) {
        console.warn("Attempted to save quiz result with missing userId or quizResult data.");
        return null;
    }
    try {
        const quizResultsCollectionRef = collection(db, "users", userId, "quizResults");
        const docRef = await addDoc(quizResultsCollectionRef, {
            ...quizResult,
            timestamp: serverTimestamp(), // Ensure consistent server-generated timestamp
        });
        console.log(`Quiz result for ${userId} saved with ID: ${docRef.id}`);
        return docRef.id;
    } catch (error: Error) { // ⭐ MODIFIED: Specify error type ⭐
        console.error("Error saving quiz result:", error);
        return null;
    }
};

/**
 * Fetches recent quiz results for a user.
 * @param userId The UID of the user.
 * @param limitCount The maximum number of results to fetch (default: 5).
 */
export const getRecentQuizResults = async (userId: string, limitCount: number = 5) => {
    if (!userId) {
        console.warn("getRecentQuizResults: userId is missing.");
        return [];
    }
    try {
        const quizResultsCollectionRef = collection(db, "users", userId, "quizResults");
        const q = query(quizResultsCollectionRef, orderBy("timestamp", "desc"), limit(limitCount));
        const querySnapshot = await getDocs(q);

        return querySnapshot.docs.map(doc => {
            const data = doc.data();
            return {
                id: doc.id,
                score: data.score,
                totalQuestions: data.totalQuestions,
                subject: data.subject,
                difficulty: data.difficulty,
                timeTakenSeconds: data.timeTakenSeconds,
                timestamp: (data.timestamp as Timestamp)?.toDate() || new Date() // Convert Firestore Timestamp to JS Date
            };
        });
    } catch (error: Error) { // ⭐ MODIFIED: Specify error type ⭐
        console.error("Error getting recent quiz results:", error);
        return [];
    }
};

/**
 * Fetches aggregated usage statistics for a user.
 * Assumes a single 'usageSummary' document within the user's root.
 * @param userId The UID of the user.
 */
export const getUsageSummary = async (userId: string) => {
    if (!userId) {
        console.warn("getUsageSummary: userId is missing.");
        return null;
    }
    try {
        const usageDocRef = doc(db, "users", userId, "usageSummary"); // Path to the summary document
        const docSnap = await getDoc(usageDocRef);

        if (docSnap.exists()) {
            return docSnap.data() as {
                todayUsedMinutes?: number;
                weekUsedMinutes?: number;
                monthUsedMinutes?: number;
                [key: string]: any; // Allow other usage properties
            };
        } else {
            return null; // Document does not exist yet
        }
    } catch (error: Error) { // ⭐ MODIFIED: Specify error type ⭐
        console.error("Error fetching usage summary:", error);
        return null;
    }
};

/**
 * Updates aggregated usage statistics for a user.
 * Creates the document if it doesn't exist.
 * @param userId The UID of the user.
 * @param data An object containing usage fields to update (e.g., { todayUsedMinutes: 60 }).
 */
export const updateUsageSummary = async (userId: string, data: {
    todayUsedMinutes?: number;
    weekUsedMinutes?: number;
    monthUsedMinutes?: number;
    [key: string]: any; // Allow for flexible updates
}) => {
    if (!userId || !data) {
        console.warn("Attempted to update usage summary with missing userId or data.");
        return;
    }
    try {
        const usageDocRef = doc(db, "users", userId, "usageSummary");
        await setDoc(usageDocRef, data, { merge: true }); // Use merge: true to update specific fields
        console.log(`Usage summary for ${userId} updated successfully.`);
    } catch (error: Error) { // ⭐ MODIFIED: Specify error type ⭐
        console.error("Error updating usage summary:", error);
    }
};

// Export Firebase app, auth, and db instances
export { app, auth, db };
