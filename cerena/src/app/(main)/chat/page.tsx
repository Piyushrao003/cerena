// src/app/(main)/chat/page.tsx
"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import "@/styles/chat.css";
import {
  createNewChatSession,
  getChatSessions,
  getChatHistory,
  saveChatMessage,
} from "@/lib/firebase";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import Image from 'next/image'; // Added: Import Image for optimization

// Helper component for client-side timestamp rendering
const ClientTimestamp = ({ timestamp }: { timestamp: Date }) => {
  const [isMounted, setIsMounted] = useState(false);
  useEffect(() => {
    setIsMounted(true);
  }, []);
  if (!isMounted) return null;
  return (
    <span className="message-time">
      {timestamp.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
    </span>
  );
};

// Interfaces for Message and ChatSession
interface Message {
  id: string;
  content: string;
  sender: "user" | "bot";
  timestamp: Date;
}

interface ChatSession {
  id: string;
  title: string;
}

// Main ChatPage Component
const ChatPage = () => {
  // --- States ---
  const { user, logout, loading: authLoading } = useAuth();
  
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [chatSessions, setChatSessions] = useState<ChatSession[]>([]);
  const [currentChatId, setCurrentChatId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false); // For AI response loading (input area)
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isSessionsLoading, setIsSessionsLoading] = useState(true); // Indicates chat sessions are being fetched
  const [isMessagesLoading, setIsMessagesLoading] = useState(false); // Indicates current chat messages are being fetched

  // --- Refs for UI elements ---
  const dropdownRef = useRef<HTMLDivElement>(null);
  const chatBodyRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // --- Callbacks (memoized functions) ---

  const loadChatSessions = useCallback(async () => {
    if (!user) {
        setChatSessions([]);
        setCurrentChatId(null);
        setIsSessionsLoading(false);
        return;
    }

    setIsSessionsLoading(true);
    try {
        const sessions = await getChatSessions(user.uid);
        setChatSessions(sessions as ChatSession[]);

        if (sessions.length > 0) {
            // Only set currentChatId if nothing is selected OR if the current one is somehow invalid/missing
            if (!currentChatId || !sessions.some(s => s.id === currentChatId)) {
                setCurrentChatId(sessions[0].id);
            }
        } else {
            setCurrentChatId(null);
        }
    } catch (error) {
        console.error("Error loading chat sessions:", error);
        setChatSessions([]);
        setCurrentChatId(null);
    } finally {
        setIsSessionsLoading(false);
    }
  }, [user, currentChatId, setChatSessions, setCurrentChatId, setIsSessionsLoading]); // Added setters to dependencies for ESLint compliance

  const startNewChat = useCallback(() => {
    setCurrentChatId(null);
    setMessages([{
        id: 'initial-welcome',
        content: 'Hello! I\'m Cerena. How can I help you with your studies today?',
        sender: 'bot',
        timestamp: new Date()
    }]);
    setLoading(false);
    setMessage('');
    if (window.innerWidth < 768) {
      setIsSidebarOpen(false);
    }
  }, [setMessages, setLoading, setMessage, setIsSidebarOpen]);

  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!message.trim() || loading || !user) {
      return;
    }

    const userMessageContent = message.trim();
    let currentSessionId = currentChatId;

    setLoading(true);

    const userMessage: Message = {
      id: Date.now().toString(),
      content: userMessageContent,
      sender: 'user',
      timestamp: new Date()
    };

    if (currentSessionId === null) {
        setMessages([userMessage]);
        setMessage('');

        const newId = await createNewChatSession(user.uid, userMessageContent);
        if (!newId) {
            console.error("Failed to create new chat session in DB.");
            setLoading(false);
            return;
        }
        currentSessionId = newId;
        setCurrentChatId(newId);
        
        await saveChatMessage(user.uid, currentSessionId, { sender: 'user', content: userMessageContent });
        await loadChatSessions();
    } else {
        setMessages(prev => [...prev, userMessage]);
        setMessage('');
        await saveChatMessage(user.uid, currentSessionId, { sender: 'user', content: userMessageContent });
    }

    try {
      const formData = new FormData();
      formData.append('prompt', userMessageContent);

      const response = await fetch('/api/chat', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'AI response failed.');
      }

      const data = await response.json();
      const botResponseContent = data.text;

      const botResponse: Message = {
        id: (Date.now() + 1).toString(),
        content: botResponseContent,
        sender: 'bot',
        timestamp: new Date()
      };
      setMessages(prev => [...prev, botResponse]);

      await saveChatMessage(user.uid, currentSessionId, { sender: 'bot', content: botResponseContent });

    } catch (apiError: Error) {
      console.error("Error during AI response or saving bot message:", apiError);
      const errorResponse: Message = {
        id: (Date.now() + 1).toString(),
        content: `Sorry, I encountered an error: ${apiError.message || 'Please try again.'}`,
        sender: "bot",
        timestamp: new Date(),
      };
      setMessages(prev => [...prev, errorResponse]);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const getInitials = (name?: string | null, email?: string | null) => {
    if (name) return name.charAt(0).toUpperCase();
    if (email) return email.charAt(0).toUpperCase();
    return "U";
  };

  // --- Effects ---

  // Effect 1: Loads chat sessions initially and whenever user/auth state changes
  useEffect(() => {
    if (user && !authLoading) {
      loadChatSessions();
    }
  }, [user, authLoading, loadChatSessions]);

  // Effect 2: Loads messages for the currently selected chat (or sets welcome for new/logged out)
  useEffect(() => {
    const fetchAndSetMessages = async () => {
      if (!user) {
        setMessages([]);
        setIsMessagesLoading(false);
        return;
      }

      if (currentChatId) {
        setIsMessagesLoading(true);
        try {
          const history = await getChatHistory(user.uid, currentChatId);
          setMessages(history as Message[]);
        } catch (error) {
          console.error("Error fetching chat history:", error);
          setMessages([{
            id: 'error-load-history',
            content: 'Failed to load chat history. Please try again or start a new chat.',
            sender: 'bot',
            timestamp: new Date()
          }]);
        } finally {
          setIsMessagesLoading(false);
        }
      } else { // If no currentChatId selected (new chat state or no chats at all for the user)
        setMessages([{
          id: 'initial-welcome',
          content: 'Hello! I\'m Cerena. How can I help you with your studies today?',
          sender: 'bot',
          timestamp: new Date()
        }]);
        setIsMessagesLoading(false);
      }
    };
    fetchAndSetMessages();
  }, [user, currentChatId, getChatHistory, setMessages, setIsMessagesLoading]); // ⭐ MODIFIED: Corrected dependencies ⭐

  // Effect 3: Scrolls chat body to bottom when messages or AI loading state changes
  useEffect(() => {
    if (chatBodyRef.current) {
      const timeoutId = setTimeout(() => {
        chatBodyRef.current!.scrollTop = chatBodyRef.current!.scrollHeight;
      }, 50);
      return () => clearTimeout(timeoutId);
    }
  }, [messages, loading, isMessagesLoading]);

  // Effect 4: Auto-resizes textarea based on content
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    }
  }, [message]);

  // Effect 5: Closes profile dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsDropdownOpen(false);
      }
    };
    if (isDropdownOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isDropdownOpen]);

  // --- Render (JSX) ---
  return (
    <div className="chat-layout">
      <aside className={`sidebar ${isSidebarOpen ? "" : "closed"}`}>
        <div className="sidebar-content">
          <div className="sidebar-header">
            <h2>Cerena</h2>
            <button
              className="sidebar-close-btn"
              onClick={() => setIsSidebarOpen(false)}
              aria-label="Close sidebar"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>
          <button className="new-chat-btn" onClick={startNewChat}>
            <span>+ New Chat</span>
          </button>
          <div className="chat-history">
            <h3>Recent Chats</h3>
            {/* Conditional messages for chat history loading/empty states */}
            {authLoading && <p className="loading-chats-message">Loading authentication...</p>}
            {!authLoading && !user && <p className="no-chats-message">Please log in to see your chats.</p>}
            
            {/* Loading sessions */}
            {!authLoading && user && isSessionsLoading && chatSessions.length === 0 && currentChatId === null && (
                <p className="loading-chats-message">Loading chats...</p>
            )}
            {/* No chats after loading */}
            {!authLoading && user && !isSessionsLoading && chatSessions.length === 0 && (
              <p className="no-chats-message">No chats yet. Start a new conversation!</p>
            )}
            
            {/* Render chat sessions if user is logged in and not loading sessions */}
            {!authLoading && user && chatSessions.length > 0 && chatSessions.map((session) => (
              <div
                key={session.id}
                className={`chat-history-item ${session.id === currentChatId ? 'active' : ''}`}
                onClick={() => {
                  if (currentChatId === session.id) { // If clicking active chat, just close sidebar on mobile
                    if (window.innerWidth < 768) setIsSidebarOpen(false);
                    return;
                  }
                  setCurrentChatId(session.id); // Set active chat
                  if (window.innerWidth < 768) setIsSidebarOpen(false); // Close sidebar on mobile
                }}
              >
                <span>{session.title}</span>
              </div>
            ))}
          </div>
        </div>
      </aside>
      {isSidebarOpen && (
        <div
          className="sidebar-overlay"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}
      <div className="chat-container">
        <header className="chat-header">
          <button
            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
            className="sidebar-toggle-btn hamburger-btn"
            aria-label="Toggle sidebar"
          >
            <div className={`hamburger ${isSidebarOpen ? "active" : ""}`}>
              <span></span>
              <span></span>
              <span></span>
            </div>
          </button>
          <div className="header-title">
            <h1>Chat with Cerena</h1>
          </div>
          <div className="profile-section" ref={dropdownRef}>
            <button
              onClick={() => setIsDropdownOpen(!isDropdownOpen)}
              className="profile-btn"
              aria-label="Profile menu"
              aria-expanded={isDropdownOpen}
            >
              <div className="profile-avatar">
                {user?.photoURL ? (
                  <Image // OPTIMIZED: Use next/image for user avatar
                    src={user.photoURL}
                    alt="Profile"
                    className="profile-image"
                    width={40} // Adjust width/height based on your CSS for .profile-image
                    height={40}
                  />
                ) : (
                  <span className="profile-initials">
                    {getInitials(user?.displayName, user?.email)}
                  </span>
                )}
              </div>
            </button>
            {isDropdownOpen && (
              <div className="profile-dropdown">
                <div className="profile-info">
                  <div className="profile-avatar-large">
                    {user?.photoURL ? (
                      <Image // OPTIMIZED: Use next/image for large avatar
                        src={user.photoURL}
                        alt="Profile"
                        className="profile-image"
                        width={60} // Adjust width/height based on your CSS for .profile-avatar-large
                        height={60}
                      />
                    ) : (
                      <span className="profile-initials">
                        {getInitials(user?.displayName, user?.email)}
                      </span>
                    )}
                  </div>
                  <div className="profile-details">
                    <p className="profile-name">
                      {user?.displayName || "Welcome"}
                    </p>
                    <p className="profile-email">{user?.email}</p>
                  </div>
                </div>
                <div className="profile-menu">
                  <Link href="/profile" className="menu-item">
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <circle cx="12" cy="8" r="5" />
                      <path d="M20 21a8 8 0 0 0-16 0" />
                    </svg>
                    Profile
                  </Link>
                  <Link href="/profile" className="menu-item">
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 0 2l-.15.08a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l-.22-.38a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1 0-2l.15-.08a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                    Settings
                  </Link>
                  <button onClick={logout} className="menu-item logout-btn">
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                      <polyline points="16 17 21 12 16 7" />
                      <line x1="21" y1="12" x2="9" y2="12" />
                    </svg>
                    Logout
                  </button>
                </div>
              </div>
            )}
          </div>
        </header>
        <main className="chat-body" ref={chatBodyRef}>
          {isMessagesLoading ? ( // Show message loading indicator
              <div className="chat-message bot">
                <div className="message-avatar">C</div>
                <div className="message-content typing-indicator">
                  <span className="dot"></span><span className="dot"></span><span className="dot"></span>
                </div>
              </div>
          ) : (
            // Conditional rendering for welcome message vs. actual messages
            messages.length === 0 && currentChatId === null && !isSessionsLoading && user ? (
              <div className="chat-message bot">
                <div className="message-avatar">C</div>
                <div className="message-content">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    Hello! I'm Cerena. How can I help you with your studies today?
                  </ReactMarkdown>
                  <ClientTimestamp timestamp={new Date()} />
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <div key={msg.id} className={`chat-message ${msg.sender}`}>
                  <div className="message-avatar">
                    {msg.sender === "bot" ? (
                      <span>C</span>
                    ) : (
                      <span>{getInitials(user?.displayName, user?.email)}</span>
                    )}
                  </div>
                  <div className="message-content">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                      {msg.content}
                    </ReactMarkdown>
                    <ClientTimestamp timestamp={msg.timestamp} />
                  </div>
                </div>
              ))
            )
          )}
          {loading && ( // This is for AI typing indicator, not history loading
            <div className="chat-message bot">
              <div className="message-avatar">C</div>
              <div className="message-content typing-indicator">
                <span className="dot"></span>
                <span className="dot"></span>
                <span className="dot"></span>
              </div>
            </div>
          )}
        </main>
        <footer className="chat-footer">
          <div className="chat-input-container">
            <div className="chat-input-wrapper">
              <textarea
                ref={textareaRef}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask Cerena anything..."
                className="chat-input"
                rows={1}
                maxLength={2000}
              />
              <button
                className="send-btn"
                onClick={handleSendMessage}
                disabled={!message.trim() || loading || isMessagesLoading}
                aria-label="Send message"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <line x1="22" y1="2" x2="11" y2="13"></line>
                  <polygon points="22 2 15 22 11 13 2 9 22 2"></polygon>
                </svg>
              </button>
            </div>
          </div>
          <p className="warning-text">
            Cerena may produce inaccurate information. Please verify important
            details.
          </p>
        </footer>
      </div>
    </div>
  );
};

export default ChatPage;
