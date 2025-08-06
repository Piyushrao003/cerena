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
  getDoc,
  limit
} from "firebase/firestore";
import { v4 as uuidv4 } from 'uuid';

// IMPORTANT: Your Firebase Configuration using Environment Variables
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
const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();

// Get Firebase service instances
const auth = getAuth(app);
const db = getFirestore(app);

// -----------------------------------------------------------------------------
// EXISTING CHAT FUNCTIONS (No changes needed in this section)
// -----------------------------------------------------------------------------

export const createNewChatSession = async (userId: string, firstMessage: string) => {
    if (!userId) {
        console.warn("createNewChatSession: userId is missing.");
        return null;
    }
    try {
        const uniqueCode = uuidv4().split('-')[0];
        const customChatId = `c_${uniqueCode}`;
        const chatDocRef = doc(db, "users", userId, "chats", customChatId);

        await setDoc(chatDocRef, {
            title: firstMessage.substring(0, 40) + (firstMessage.length > 40 ? '...' : ''),
            createdAt: serverTimestamp(),
            userId: userId
        });

        console.log(`New chat session created for user ${userId} with ID: ${customChatId}`);
        return customChatId;
    } catch (error: Error) {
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
    const messagesCollectionRef = collection(db, "users", userId, "chats", chatId, "messages");
    await addDoc(messagesCollectionRef, {
      ...message,
      timestamp: serverTimestamp()
    });
    console.log(`Message saved to chat ${chatId} for user ${userId}.`);
  } catch (error: Error) {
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
    const q = query(messagesCollectionRef, orderBy("timestamp", "asc"));
    const querySnapshot = await getDocs(q);

    return querySnapshot.docs.map(doc => {
      const data = doc.data();
      return {
        id: doc.id,
        sender: data.sender,
        content: data.content,
        timestamp: (data.timestamp as Timestamp)?.toDate() || new Date()
      };
    });
  } catch (error: Error) {
    console.error("Error getting chat history: ", error);
    return [];
  }
};

export const getChatSessions = async (userId: string) => {
  if (!userId) {
      console.warn("getChatSessions: userId is missing.");
      return [];
  }
  try {
    const chatsCollectionRef = collection(db, "users", userId, "chats");
    const q = query(chatsCollectionRef, orderBy("createdAt", "desc"), limit(25));
    const querySnapshot = await getDocs(q);

    return querySnapshot.docs.map(doc => ({
      id: doc.id,
      title: doc.data().title || 'Untitled Chat',
    }));
  } catch (error: Error) {
    console.error("Error getting chat sessions:", error);
    return [];
  }
};

// -----------------------------------------------------------------------------
// NEW FUNCTIONS FOR PROFILE DATA MANAGEMENT (Definitive Fix for 'any' errors)
// -----------------------------------------------------------------------------

/**
 * Interface for user profile data (strictly defined for updateUserProfile).
 * All properties to be updated MUST be explicitly listed here.
 * Removed index signature to avoid @typescript-eslint/no-explicit-any.
 */
interface UserProfileUpdateData {
    studyStreak?: number;
    totalSessions?: number;
    favoriteSubject?: string;
    lastActive?: Timestamp;
    // Explicitly define settings structure
    settings?: {
        notifications?: boolean;
        darkMode?: boolean;
        studyReminders?: boolean;
        autoSave?: boolean;
        language?: string;
        // If settings object has other dynamic properties, they must be added here as well,
        // or ensure this sub-object's type is handled with less strictness by ESLint/TypeScript.
        // For example, if you need truly dynamic keys within settings:
        // [key: string]: unknown; // But this might be flagged if ESLint is extremely strict.
    };
    // Add other top-level fields that are updated via this function explicitly here:
    displayName?: string;
    photoURL?: string;
    email?: string;
    loginMethod?: 'manual' | 'google' | 'unknown';
}

/**
 * Updates specific fields in a user's main profile document.
 * @param userId The UID of the user.
 * @param data An object containing the fields to update.
 */
export const updateUserProfile = async (userId: string, data: UserProfileUpdateData) => { // ⭐ FIX: Explicitly type 'data' with strict interface ⭐
    if (!userId || !data) {
        console.warn("Attempted to update user profile with missing userId or data.");
        return;
    }
    try {
        const userDocRef = doc(db, "users", userId);
        await setDoc(userDocRef, data, { merge: true });
        console.log(`User profile for ${userId} updated successfully.`);
    } catch (error: Error) {
        console.error("Error updating user profile:", error);
    }
};

/**
 * Saves a new quiz result for a user. (No changes needed in this function)
 * @param userId The UID of the user.
 * @param quizResult Data about the completed quiz (score, subject, difficulty, etc.).
 */
export const saveQuizResult = async (userId: string, quizResult: {
    score: number;
    totalQuestions: number;
    subject: string;
    difficulty: string;
    timeTakenSeconds: number;
    timestamp?: Timestamp;
}) => {
    if (!userId || !quizResult) {
        console.warn("Attempted to save quiz result with missing userId or quizResult data.");
        return null;
    }
    try {
        const quizResultsCollectionRef = collection(db, "users", userId, "quizResults");
        const docRef = await addDoc(quizResultsCollectionRef, {
            ...quizResult,
            timestamp: serverTimestamp(),
        });
        console.log(`Quiz result for ${userId} saved with ID: ${docRef.id}`);
        return docRef.id;
    } catch (error: Error) {
        console.error("Error saving quiz result:", error);
        return null;
    }
};

/**
 * Fetches recent quiz results for a user. (No changes needed in this function)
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
                id: data.id, // Ensure ID is extracted if needed
                score: data.score,
                totalQuestions: data.totalQuestions,
                subject: data.subject,
                difficulty: data.difficulty,
                timeTakenSeconds: data.timeTakenSeconds,
                timestamp: (data.timestamp as Timestamp)?.toDate() || new Date()
            };
        });
    } catch (error: Error) {
        console.error("Error getting recent quiz results:", error);
        return [];
    }
};

/**
 * Interface for Usage Summary Data (strictly defined for getUsageSummary and updateUsageSummary).
 * Removed index signature to satisfy strict ESLint rules.
 */
interface UsageSummaryData {
    todayUsedMinutes?: number;
    weekUsedMinutes?: number;
    monthUsedMinutes?: number;
    // Add any other specific usage summary fields here.
}

/**
 * Fetches aggregated usage statistics for a user.
 * @param userId The UID of the user.
 */
export const getUsageSummary = async (userId: string) => {
    if (!userId) {
        console.warn("getUsageSummary: userId is missing.");
        return null;
    }
    try {
        const usageDocRef = doc(db, "users", userId, "usageSummary");
        const docSnap = await getDoc(usageDocRef);

        if (docSnap.exists()) {
            return docSnap.data() as UsageSummaryData; // ⭐ FIX: Explicitly cast to UsageSummaryData ⭐
        } else {
            return null;
        }
    } catch (error: Error) {
        console.error("Error fetching usage summary:", error);
        return null;
    }
};

/**
 * Updates aggregated usage statistics for a user.
 * @param userId The UID of the user.
 * @param data An object containing usage fields to update.
 */
export const updateUsageSummary = async (userId: string, data: UsageSummaryData) => { // ⭐ FIX: Explicitly type 'data' with strict interface ⭐
    if (!userId || !data) {
        console.warn("Attempted to update usage summary with missing userId or data.");
        return;
    }
    try {
        const usageDocRef = doc(db, "users", userId, "usageSummary");
        await setDoc(usageDocRef, data, { merge: true });
        console.log(`Usage summary for ${userId} updated successfully.`);
    } catch (error: Error) {
        console.error("Error updating usage summary:", error);
    }
};

export { app, auth, db };
