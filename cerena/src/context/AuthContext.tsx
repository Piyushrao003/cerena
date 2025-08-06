// src/context/AuthContext.tsx
'use client';

import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signOut, User, createUserWithEmailAndPassword, signInWithEmailAndPassword } from 'firebase/auth';
import { auth, db } from '@/lib/firebase'; // Ensure db (Firestore) is imported
import { doc, setDoc, Timestamp, getDoc } from 'firebase/firestore'; // Firestore functions for user doc
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { FirebaseError } from 'firebase/app'; // ⭐ ADDED: Import FirebaseError ⭐

interface AuthContextType {
  user: User | null;
  loading: boolean;
  // ⭐ MODIFIED: Specify exact Promise return types for success or FirebaseError ⭐
  signInWithGoogle: () => Promise<{ user?: User; error?: FirebaseError | Error }>;
  signInWithEmail: (email: string, password: string) => Promise<{ user?: User; error?: FirebaseError | Error }>;
  signUpWithEmail: (email: string, password: string, displayName: string) => Promise<{ user?: User; error?: FirebaseError | Error }>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Effect to listen for Firebase Auth state changes
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setLoading(false); // Auth state is now known
    });
    // Cleanup subscription on unmount
    return () => unsubscribe();
  }, []);

  // Effect for smart redirection based on auth state and current path
  useEffect(() => {
    if (loading) return; // Do nothing until initial authentication check is complete

    if (user) {
      // User is logged in
      const redirectPath = searchParams.get('redirect'); // Get potential redirect URL from query params

      if (pathname === '/login') {
        // If the user just logged in and is on the /login page
        // Redirect them to the intended path, or to the homepage '/' if no specific redirect was requested
        router.push(redirectPath ? redirectPath : '/'); // ⭐ CORRECTED: Default redirect to homepage ⭐
      }
      // If user is logged in and not on /login, no redirection is needed by AuthContext here.
    } else {
      // User is NOT logged in
      // If they try to access protected pages (/chat or /quiz), redirect them to /login
      if (pathname.startsWith('/chat') || pathname.startsWith('/quiz')) {
        // Redirect to login, passing the original path as a 'redirect' query parameter
        router.push(`/login?redirect=${encodeURIComponent(pathname)}`);
      }
    }
  }, [user, loading, router, pathname, searchParams]); // Dependencies for the effect

  // Helper function to create/update user document in Firestore on signup/login
  const handleUserDoc = async (user: User, displayName?: string) => {
    const userDocRef = doc(db, "users", user.uid);
    const docSnap = await getDoc(userDocRef);

    if (!docSnap.exists()) {
      // Document does not exist, create it for a new user
      await setDoc(userDocRef, {
        uid: user.uid,
        email: user.email,
        displayName: displayName || user.displayName || user.email?.split('@')[0] || 'New User', // Provide a fallback displayName
        photoURL: user.photoURL || null,
        createdAt: Timestamp.now(),
        // Initialize other profile fields for a new user
        studyStreak: 0,
        totalSessions: 0,
        favoriteSubject: 'None',
        settings: { // Default settings
          notifications: true,
          darkMode: false,
          studyReminders: true,
          autoSave: true,
          language: "English",
        }
      });
      console.log("New user document created in Firestore.");
    }
    // No need to update if doc exists here, as subsequent updates will be handled by updateUserProfile
  };

  // Google Sign-In
  const signInWithGoogle = async () => {
    const provider = new GoogleAuthProvider();
    try {
      const result = await signInWithPopup(auth, provider);
      await handleUserDoc(result.user); // Create/update user doc on successful sign-in
      return { user: result.user };
    } catch (error: FirebaseError | Error) { // ⭐ MODIFIED: Specify error type ⭐
      console.error("Google sign-in error:", error);
      return { error: error as FirebaseError | Error }; // ⭐ MODIFIED: Explicitly cast error ⭐
    }
  };

  // Email/Password Sign-Up
  const signUpWithEmail = async (email: string, password: string, displayName: string) => {
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      // Create/update user doc with provided display name
      await handleUserDoc(userCredential.user, displayName);
      return { user: userCredential.user };
    } catch (error: FirebaseError | Error) { // ⭐ MODIFIED: Specify error type ⭐
      console.error("Email sign-up error:", error);
      return { error: error as FirebaseError | Error }; // ⭐ MODIFIED: Explicitly cast error ⭐
    }
  };

  // Email/Password Sign-In
  const signInWithEmail = async (email: string, password: string) => {
    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      return { user: userCredential.user };
    } catch (error: FirebaseError | Error) { // ⭐ MODIFIED: Specify error type ⭐
      console.error("Email sign-in error:", error);
      return { error: error as FirebaseError | Error }; // ⭐ MODIFIED: Explicitly cast error ⭐
    }
  };

  // User Logout
  const logout = async () => {
    try {
      await signOut(auth);
      router.push('/'); // Redirect to homepage after logout
      console.log("User logged out successfully.");
    } catch (error) {
      console.error("Logout error:", error);
    }
  };

  // Values exposed through the AuthContext
  const value = { user, loading, signInWithGoogle, signInWithEmail, signUpWithEmail, logout };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

// Custom hook to consume the AuthContext
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
