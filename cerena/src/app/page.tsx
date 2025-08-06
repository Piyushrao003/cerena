// src/app/page.tsx
"use client";

import React, { useState, useEffect } from 'react';
import { useRouter } from "next/navigation";
import {
  BookOpen,
  MessageCircle,
  Brain,
  Calculator,
  Globe,
  Atom,
  Palette,
  Music,
  Dumbbell,
  Languages,
  Code,
  Camera,
  User, // For profile dropdown
  Settings, // For profile dropdown
  LogOut, // For profile dropdown
  ChevronDown // For profile dropdown
} from "lucide-react";
import Link from "next/link"; // For navigation links
import Image from 'next/image'; // ⭐ ADDED: Import Image for optimization ⭐
import "@/styles/Homepage.css";
import { useAuth } from "@/context/AuthContext"; // To get user status

interface Subject {
  name: string;
  icon: React.ElementType; // ⭐ MODIFIED: Use React.ElementType for icon type ⭐
  color: string;
  bgColor: string;
}

const Homepage: React.FC = () => {
  const [showClassModal, setShowClassModal] = useState<boolean>(false);
  const [selectedSubject, setSelectedSubject] = useState<string>('');
  const [showProfileDropdown, setShowProfileDropdown] = useState(false);

  const router = useRouter();
  const { user, logout } = useAuth(); // Get user and logout function from AuthContext

  // Effect to close profile dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (
        showProfileDropdown &&
        !target.closest(".profile-dropdown-container-homepage")
      ) {
        setShowProfileDropdown(false);
      }
    };

    if (showProfileDropdown) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showProfileDropdown]);


  const subjects: Subject[] = [
    {
      name: "Mathematics",
      icon: Calculator,
      color: "from-blue-500 to-blue-600",
      bgColor: "bg-blue-50",
    },
    {
      name: "Science",
      icon: Atom,
      color: "from-green-500 to-green-600",
      bgColor: "bg-green-50",
    },
    {
      name: "English",
      icon: BookOpen,
      color: "from-purple-500 to-purple-600",
      bgColor: "bg-purple-50",
    },
    {
      name: "History",
      icon: Globe,
      color: "from-amber-500 to-amber-600",
      bgColor: "bg-amber-50",
    },
    {
      name: "Art",
      icon: Palette,
      color: "from-pink-500 to-pink-600",
      bgColor: "bg-pink-50",
    },
    {
      name: "Music",
      icon: Music,
      color: "from-indigo-500 to-indigo-600",
      bgColor: "bg-indigo-50",
    },
    {
      name: "Physical Education",
      icon: Dumbbell,
      color: "from-red-500 to-red-600",
      bgColor: "bg-red-50",
    },
    {
      name: "Languages",
      icon: Languages,
      color: "from-teal-500 to-teal-600",
      bgColor: "bg-teal-50",
    },
    {
      name: "Computer Science",
      icon: Code,
      color: "from-gray-700 to-gray-800",
      bgColor: "bg-gray-50",
    },
    {
      name: "Photography",
      icon: Camera,
      color: "from-orange-500 to-orange-600",
      bgColor: "bg-orange-50",
    },
  ];

  const handleSubjectClick = (subjectName: string): void => {
    setSelectedSubject(subjectName);
    setShowClassModal(true);
  };

  const handleClassSelect = (classNumber: number): void => {
    console.log(`Navigating to ${selectedSubject} - Class ${classNumber}`);
    setShowClassModal(false);
    router.push(
      `/chat?subject=${encodeURIComponent(
        selectedSubject
      )}&class=${classNumber}`
    );
  };

  const handleNavigation = (destination: 'chat' | 'quiz'): void => {
    if (user) {
        // If logged in, go directly to the page
        router.push(`/${destination}`);
    } else {
        // If not logged in, go to login page with redirect param
        router.push(`/login?redirect=/${destination}`);
    }
  };

  return (
    <div className="homepage-container">
      {/* Header Section */}
      <header className="header">
        <div className="header-overlay"></div> {/* The overlay */}
        
        {/* header-content wraps all visible content and has higher z-index than overlay */}
        <div className="header-content">
          {/* header-center for centering content within header-content */}
          <div className="header-center"> 
            {/* ⭐ DROPDOWN MENU (ALWAYS VISIBLE, DYNAMIC CONTENT) ⭐ */}
            <div className="profile-section-homepage">
                <div className="profile-dropdown-container-homepage">
                    <button
                        onClick={() => {
                            if (user) { // If logged in, toggle dropdown
                                setShowProfileDropdown(!showProfileDropdown);
                            } else { // If not logged in, go to login page
                                router.push('/login');
                            }
                        }}
                        className="profile-button-homepage"
                    >
                        <div className="profile-avatar-homepage">
                            {user && user.photoURL ? ( // Show user's photo if logged in
                                <Image // ⭐ MODIFIED: Use Next.js Image component ⭐
                                    src={user.photoURL}
                                    alt="User Avatar"
                                    className="profile-img-homepage"
                                    width={32} // ⭐ ADD WIDTH AND HEIGHT ⭐
                                    height={32} // Adjust these to match your CSS for .profile-img-homepage
                                />
                            ) : (
                                <User className="profile-icon-homepage" /> // Show generic icon if logged out
                            )}
                        </div>
                        <span className="profile-name-homepage">
                            {user ? (user.displayName || user.email) : "Login / Sign Up"} {/* Dynamic text */}
                        </span>
                        {user && ( // Only show chevron if logged in
                            <ChevronDown className={`chevron-icon-homepage ${showProfileDropdown ? 'rotated' : ''}`} />
                        )}
                    </button>

                    {user && showProfileDropdown && ( // Only show dropdown items if logged in AND dropdown is open
                        <div className="dropdown-menu-homepage">
                            <div className="dropdown-content-homepage">
                                <Link href="/profile" className="dropdown-item-homepage">
                                    <User className="dropdown-icon-homepage" />
                                    <span>Profile</span>
                                </Link>
                                <Link href="/profile" className="dropdown-item-homepage">
                                    <Settings className="dropdown-icon-homepage" />
                                    <span>Settings</span>
                                </Link>
                                <div className="dropdown-divider-homepage"></div>
                                <button
                                    onClick={logout}
                                    className="dropdown-item-homepage logout-item-homepage"
                                >
                                    <LogOut className="dropdown-icon-homepage" />
                                    <span>Logout</span>
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </div>
            {/* ⭐ END DROPDOWN MENU ⭐ */}

            <div className="logo-container">
              <div className="logo-wrapper">
                {/* ⭐ MODIFIED: Replaced Brain icon with Image component for actual logo ⭐ */}
                <Image
                    src="/images/cerena-logo.png" // ⭐ Path to your actual logo image ⭐
                    alt="Cerena Logo"
                    className="logo-image" // You will need to define this class in Homepage.css
                    width={50} // Adjust based on your logo's actual size and desired display
                    height={50} // Adjust based on your logo's actual size and desired display
                />
              </div>
            </div>
            <h1 className="main-title">
              Cerena
            </h1>
            <p className="main-subtitle">
              Your AI-powered learning companion for academic excellence
            </p>

            <div className="intro-card">
              <h3 className="intro-title">
                Meet Your Personal AI Study Companion
              </h3>
              <p className="intro-description">
                Cerena is an innovative AI-powered educational platform designed to revolutionize how students learn.
                Our intelligent system adapts to your unique learning style, providing personalized assistance through
                interactive chat sessions and comprehensive practice modules.
              </p>
              <div className="intro-features">
                <div className="feature-item">
                  <div className="feature-title">🎯 Personalized Learning</div>
                  <p className="feature-description">AI adapts to your pace and learning preferences</p>
                </div>
                <div className="feature-item">
                  <div className="feature-title">📚 Complete Curriculum</div>
                  <p className="feature-description">All subjects from Class 1-12 in one platform</p>
                </div>
              </div>
            </div>

            {/* ⭐ CHAT & QUIZ BUTTONS (ALWAYS VISIBLE, DYNAMIC TEXT/BEHAVIOR) ⭐ */}
            <div className="login-buttons">
              <button
                id="chat-button"
                onClick={() => handleNavigation('chat')}
                className="login-btn login-btn-primary"
              >
                <MessageCircle className="btn-icon" />
                {user ? "Go to Chat" : "Login to Chat"} {/* Dynamic text */}
              </button>
              <button
                id="quiz-button"
                onClick={() => handleNavigation('quiz')}
                className="login-btn login-btn-secondary"
              >
                <Brain className="btn-icon" />
                {user ? "Go to Quiz & Practice" : "Login to Quiz & Practice"} {/* Dynamic text */}
              </button>
            </div>
            {/* ⭐ END CHAT & QUIZ BUTTONS ⭐ */}

          </div> {/* Closes header-center */}
        </div> {/* Closes header-content */}

        {/* Decorative elements for the header background */}
        <div className="decoration decoration-1"></div>
        <div className="decoration decoration-2"></div>
        <div className="decoration decoration-3"></div>
      </header>

      {/* Subjects Section */}
      <section className="subjects-section">
        <div className="section-container">
          <div className="section-header">
            <h2 className="section-title">Choose Your Subject</h2>
            <p className="section-subtitle">
              Select a subject to explore content tailored for different class levels
            </p>
          </div>

          <div className="subjects-grid">
            {subjects.map((subject, index) => {
              const IconComponent = subject.icon;
              return (
                <div
                  key={subject.name}
                  onClick={() => handleSubjectClick(subject.name)}
                  className={`subject-card ${subject.bgColor}`}
                  style={{ animationDelay: `${index * 100}ms` }}
                >
                  <div className={`subject-icon bg-gradient-to-r ${subject.color}`}>
                    <IconComponent className="icon" />
                  </div>
                  <h3 className="subject-title">{subject.name}</h3>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Restored Features and Stats Sections */}
      <section className="features-section">
        <div className="section-container">
          <div className="section-header">
            <h2 className="section-title">Why Choose Cerena AI?</h2>
            <p className="section-subtitle">
              Advanced artificial intelligence technology designed specifically for educational excellence
            </p>
          </div>
          <div className="features-grid">
            <div className="feature-card">
              <div className="feature-icon feature-icon-blue">
                <Brain className="icon" />
              </div>
              <h3 className="feature-card-title">Smart Learning</h3>
              <p className="feature-card-description">
                Adaptive AI algorithms that learn your pace and customize content for optimal understanding
              </p>
            </div>
            <div className="feature-card">
              <div className="feature-icon feature-icon-purple">
                <MessageCircle className="icon" />
              </div>
              <h3 className="feature-card-title">Interactive Chat</h3>
              <p className="feature-card-description">
                Real-time conversations with AI tutors for instant doubt resolution and concept clarification
              </p>
            </div>
            <div className="feature-card">
              <div className="feature-icon feature-icon-green">
                <BookOpen className="icon" />
              </div>
              <h3 className="feature-card-title">Comprehensive Content</h3>
              <p className="feature-card-description">
                Complete curriculum coverage from Class 1-12 across all major subjects and boards
              </p>
            </div>
            <div className="feature-card">
              <div className="feature-icon feature-icon-orange">
                <Calculator className="icon" />
              </div>
              <h3 className="feature-card-title">Smart Assessment</h3>
              <p className="feature-card-description">
                AI-powered quizzes and practice tests that adapt to your learning progress
              </p>
            </div>
          </div>
        </div>
      </section>
      <section className="stats-section">
        <div className="section-container">
          <div className="stats-header">
            <h2 className="stats-title">Trusted by Students Worldwide</h2>
            <p className="stats-subtitle">
              Join millions of students who are already accelerating their learning with Cerena
            </p>
          </div>
          <div className="stats-grid">
            <div className="stat-item">
              <div className="stat-number">2M+</div>
              <div className="stat-label">Active Students</div>
            </div>
            <div className="stat-item">
              <div className="stat-number">150+</div>
              <div className="stat-label">Countries Served</div>
            </div>
            <div className="stat-item">
              <div className="stat-number">99.2%</div>
              <div className="stat-label">Student Satisfaction</div>
            </div>
            <div className="stat-item">
              <div className="stat-number">24/7</div>
              <div className="stat-label">AI Support</div>
            </div>
          </div>
        </div>
      </section>

      {/* Class Selection Modal */}
      {showClassModal && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h3 className="modal-title">
                Select Class for {selectedSubject}
              </h3>
              <p className="modal-subtitle">
                Choose your grade level to access relevant content
              </p>
            </div>
            <div className="modal-body">
              <div className="class-grid">
                {[...Array(12)].map((_, i) => {
                  const classNumber = i + 1;
                  return (
                    <button
                      key={classNumber}
                      onClick={() => handleClassSelect(classNumber)}
                      className="class-button"
                    >
                      <div className="class-number">{classNumber}</div>
                      <div className="class-label">Class</div>
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="modal-footer">
              <button
                onClick={() => setShowClassModal(false)}
                className="cancel-button"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="footer">
        <div className="footer-container">
          <div className="footer-content">
            <div className="footer-brand">
              <Brain className="footer-logo" />
              <span className="footer-brand-text">Cerena</span>
            </div>
            <p className="footer-description">
              Empowering students with AI-driven learning experiences. By using
              our service, you agree to our terms and allow us to use anonymized
              data for research purposes to improve educational outcomes.
            </p>
            <div className="footer-links">
              <a href="#" className="footer-link">
                Terms & Conditions
              </a>
              <a href="#" className="footer-link">
                Privacy Policy
              </a>
              <a href="#" className="footer-link">
                FAQ
              </a>
              <a href="#" className="footer-link">
                Contact Us
              </a>
            </div>
            <div className="footer-bottom">
              <div className="copyright">
                © 2025 Cerena AI. All rights reserved.
              </div>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Homepage;
