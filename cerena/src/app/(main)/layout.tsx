// src/app/(main)/layout.tsx
'use client';

import React, { useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';

// This is our "gatekeeper" layout. It protects all pages inside the (main) folder.
const MainLayout = ({ children }: { children: React.ReactNode }) => {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    // This is the security guard.
    // If loading is finished and there is NO user, it forces them to the login page.
    if (!loading && !user) {
      router.push('/login');
    }
  }, [user, loading, router]);

  // While we are verifying the user's login status, we show a simple loading screen.
  // This prevents any content from flashing before the security check is complete.
  if (loading || !user) {
    return (
      <div className="flex items-center justify-center h-screen bg-[#0d1117]">
        <p className="text-white text-lg">Verifying your session...</p>
      </div>
    );
  }

  // If the user is successfully verified, we show the actual page content
  // (which will be our chat/page.tsx or quiz/page.tsx).
  return <>{children}</>;
};

export default MainLayout;
