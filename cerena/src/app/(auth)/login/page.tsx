// src/app/(auth)/login/page.tsx
'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
// import Link from 'next/link'; // ⭐ FIX: Removed unused import 'Link' as per warning ⭐
import {
  User, Mail, Lock, LogIn, UserPlus,
  Chrome // Replaced 'Google' icon with 'Chrome' from lucide-react (as 'Google' might not be exported directly)
} from 'lucide-react';

const LoginPage: React.FC = () => {
  const [isLoginView, setIsLoginView] = useState(true); // true for login, false for signup
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState(''); // For signup
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const router = useRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname();
  // Ensure useAuth return type allows for user and error objects as defined in AuthContext.tsx
  const { signInWithGoogle, signInWithEmail, signUpWithEmail, user } = useAuth();

  // Handle authentication action (login or signup)
  // ⭐ FIX: Explicitly type the `authPromise` parameter and caught `err` to satisfy strict ESLint/TS rules ⭐
  const handleAuthAction = useCallback(async (
    // authPromise is expected to return { user: User } on success or { error: Error | string } on failure.
    // The 'import('firebase/auth').User' ensures correct Firebase User type
    authPromise: Promise<{ user?: import('firebase/auth').User; error?: Error | string }>
  ) => {
    setLoading(true);
    setError(null);
    try {
      const result = await authPromise;

      if (result.error) {
        // Safely access error message, handling string or Error objects
        setError(typeof result.error === 'string' ? result.error : result.error.message || "An authentication error occurred.");
      } else if (result.user) {
        // AuthContext useEffect already handles redirection after login.
        console.log("Authentication successful, AuthContext will redirect.");
      }
    } catch (err: unknown) { // ⭐ FIX: Catch as 'unknown' for type safety ⭐
      // Safely convert unknown error to string for display
      setError((err instanceof Error ? err.message : String(err)) || "An unexpected error occurred.");
    } finally {
      setLoading(false);
    }
  }, [setLoading, setError]); // Dependencies for useCallback: setters are stable.

  // Effect to clear error message when switching between login/signup views
  useEffect(() => {
    setError(null);
  }, [isLoginView]);

  // Effect to redirect if user is already logged in and on the login page
  // (This is mostly a safeguard, as AuthContext handles most redirection)
  useEffect(() => {
    if (user && router && searchParams && pathname === '/login') {
      const redirect = searchParams.get('redirect');
      router.push(redirect || '/'); // Redirect to previous page or homepage
    }
  }, [user, router, searchParams, pathname]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoginView) {
      await handleAuthAction(signInWithEmail(email, password));
    } else {
      if (!displayName.trim()) {
        setError("Display name is required for signup.");
        return;
      }
      await handleAuthAction(signUpWithEmail(email, password, displayName));
    }
  };

  const handleGoogleSignIn = async () => {
    await handleAuthAction(signInWithGoogle());
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100 p-4">
      <div className="bg-white p-8 rounded-lg shadow-lg w-full max-w-md">
        <h2 className="text-2xl font-bold text-center mb-6 text-gray-800">
          {isLoginView ? 'Login to Cerena' : 'Sign Up for Cerena'}
        </h2>

        {error && <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded relative mb-4" role="alert">{error}</div>}

        <form onSubmit={handleSubmit}>
          {!isLoginView && (
            <div className="mb-4">
              <label htmlFor="displayName" className="block text-gray-700 text-sm font-bold mb-2">Display Name</label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
                <input
                  type="text"
                  id="displayName"
                  className="shadow appearance-none border rounded w-full py-2 px-3 pl-10 text-gray-700 leading-tight focus:outline-none focus:shadow-outline"
                  placeholder="Your Name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  required={!isLoginView}
                />
              </div>
            </div>
          )}
          <div className="mb-4">
            <label htmlFor="email" className="block text-gray-700 text-sm font-bold mb-2">Email</label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
              <input
                type="email"
                id="email"
                className="shadow appearance-none border rounded w-full py-2 px-3 pl-10 text-gray-700 leading-tight focus:outline-none focus:shadow-outline"
                placeholder="email@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
          </div>
          <div className="mb-6">
            <label htmlFor="password" className="block text-gray-700 text-sm font-bold mb-2">Password</label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
              <input
                type="password"
                id="password"
                className="shadow appearance-none border rounded w-full py-2 px-3 pl-10 text-gray-700 leading-tight focus:outline-none focus:shadow-outline"
                placeholder="********"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
          </div>
          <div className="flex items-center justify-between mb-4">
            <button
              type="submit"
              className="bg-blue-500 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded focus:outline-none focus:shadow-outline w-full flex items-center justify-center gap-2"
              disabled={loading}
            >
              {loading ? (
                <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
              ) : (
                <>
                  {isLoginView ? <LogIn size={20} /> : <UserPlus size={20} />}
                  {isLoginView ? 'Login' : 'Sign Up'}
                </>
              )}
            </button>
          </div>
        </form>

        <div className="text-center text-sm text-gray-600 mb-4">- OR -</div>

        <button
          onClick={handleGoogleSignIn}
          className="bg-red-500 hover:bg-red-600 text-white font-bold py-2 px-4 rounded focus:outline-none focus:shadow-outline w-full flex items-center justify-center gap-2 mb-4"
          disabled={loading}
        >
          <Chrome size={20} /> {/* Replaced Google with Chrome icon */}
          {isLoginView ? 'Login with Google' : 'Sign Up with Google'}
        </button>

        <div className="text-center">
          <button
            onClick={() => setIsLoginView(!isLoginView)}
            className="text-blue-500 hover:text-blue-800 text-sm"
          >
            {isLoginView ? 'Need an account? Sign Up' : 'Already have an account? Login'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
