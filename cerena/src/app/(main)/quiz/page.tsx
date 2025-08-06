// src/app/(main)/quiz/page.tsx
"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react"; // ⭐ ADDED: useMemo ⭐
import { useAuth } from "@/context/AuthContext";
import Link from "next/link"; // For profile dropdown links
import { useRouter } from "next/navigation"; // For redirection
import {
  Upload,
  Brain,
  Sparkles,
  Clock,
  Trophy,
  RotateCcw,
  CheckCircle,
  XCircle,
  FileText,
  Zap,
  User, // For profile dropdown
  LogOut, // For profile dropdown
  Settings, // For profile dropdown
  ChevronDown, // For profile dropdown
  ChevronRight,
  Lightbulb,
  ArrowRight,
  ArrowLeft,
} from "lucide-react";
import "@/styles/quiz.css";
import Image from 'next/image'; // ⭐ ADDED: Import Image for optimization ⭐

// TypeScript interfaces
interface Question {
  id: number;
  question: string;
  options: string[];
  correct_answer: string;
  explanation: string;
}

interface UserAnswers {
  [key: number]: string;
}

type ViewType = "form" | "loading" | "quiz" | "results"; // Added 'loading' view

const QuizPage: React.FC = () => {
  const { user, logout } = useAuth();
  const router = useRouter(); // Initialize useRouter

  // State management
  const [currentView, setCurrentView] = useState<ViewType>("form");
  const [loading, setLoading] = useState<boolean>(false); // Overall loading state for API calls
  const [loadingProgress, setLoadingProgress] = useState<number>(0); // For progress bar
  const [loadingMessage, setLoadingMessage] = useState<string>(""); // For dynamic loading messages

  const [currentQuestionIndex, setCurrentQuestionIndex] = useState<number>(0);
  const [userAnswers, setUserAnswers] = useState<UserAnswers>({});
  const [selectedAnswer, setSelectedAnswer] = useState<string>("");
  const [showSolution, setShowSolution] = useState<boolean>(false);
  const [answeredQuestions, setAnsweredQuestions] = useState<Set<number>>(
    new Set()
  );
  const [score, setScore] = useState<number>(0);
  const [timeElapsed, setTimeElapsed] = useState<number>(0);
  const [timerActive, setTimerActive] = useState<boolean>(false);

  const [showProfileDropdown, setShowProfileDropdown] =
    useState<boolean>(false);

  // Form input states
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [topicSelection, setTopicSelection] = useState<string>("");
  const [formError, setFormError] = useState<string>("");
  const [classLevel, setClassLevel] = useState<string>("HIGH_SCHOOL"); // Default value
  const [difficulty, setDifficulty] = useState<string>("MEDIUM"); // Default value
  const [numQuestions, setNumQuestions] = useState<number>(5); // Default number of questions

  // Loading messages for the progress bar (wrapped in useMemo for stability)
  const loadingMessages: string[] = useMemo(() => [ // ⭐ MODIFIED: Wrapped in useMemo ⭐
    "Analyzing your content...",
    "Understanding key concepts...",
    "Generating intelligent questions...",
    "Crafting answer options...",
    "Adding explanations...",
    "Finalizing your personalized quiz...",
  ], []); // Empty dependency array means it's created once

  // Quiz questions data (state will hold fetched questions)
  const [questions, setQuestions] = useState<Question[]>([]);

  // --- Effects ---

  // Timer effect for quiz duration
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (timerActive) {
      interval = setInterval(() => {
        setTimeElapsed((time) => time + 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [timerActive]); // Dependency on timerActive

  // Loading progress effect for quiz generation
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (loading) {
      setLoadingProgress(0); // Reset progress on new load
      setLoadingMessage(loadingMessages[0]); // Reset message
      interval = setInterval(() => {
        setLoadingProgress((prev) => {
          const newProgress = prev + 1; // Increment progress
          const messageIndex = Math.floor(newProgress / (100 / loadingMessages.length)); // Calculate message index
          if (messageIndex < loadingMessages.length && loadingMessages[messageIndex]) {
            setLoadingMessage(loadingMessages[messageIndex]); // Update message
          }
          if (newProgress >= 100) {
            clearInterval(interval);
            // After progress bar finishes, transition to quiz view
            setTimeout(() => {
              setLoading(false); // Stop overall loading
              setCurrentView("quiz"); // Switch to quiz view
              setTimerActive(true); // Start quiz timer
              setTimeElapsed(0); // Reset quiz time
              setLoadingProgress(0); // Reset progress for next use
            }, 500); // Small delay before transition
            return 100;
          }
          return newProgress;
        });
      }, 40); // Smooth progress animation interval
    }
    return () => clearInterval(interval);
  }, [loading, loadingMessages]); // Dependencies on loading state and memoized loadingMessages

  // --- Utility Functions ---

  // Formats time from seconds into MM:SS
  const formatTime = useCallback((seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  }, []); // No dependencies for this pure function

  // Determines score color for results view
  const getScoreColor = useCallback((): string => {
    const percentage = questions.length > 0 ? (score / questions.length) * 100 : 0;
    if (percentage >= 80) return "score-excellent";
    if (percentage >= 60) return "score-good";
    return "score-needs-improvement";
  }, [score, questions.length]); // Dependencies on score and questions length

  // Helper for profile dropdown (closes on outside click)
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (showProfileDropdown && !target.closest(".profile-dropdown-container")) {
        setShowProfileDropdown(false);
      }
    };
    if (showProfileDropdown) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [showProfileDropdown]);


  // --- Event Handlers ---

  // Handles generating a new quiz by sending data to the backend API
  const handleGenerateQuiz = async () => {
    // Validation: Either PDF file or topic selection must be provided
    if (!pdfFile && !topicSelection.trim()) {
      setFormError(
        "Please either upload a PDF file or enter a topic."
      );
      return;
    }

    setFormError(""); // Clear any previous form errors
    setLoading(true); // Start general loading
    setCurrentView("loading"); // Switch to loading view to show animation

    // Reset quiz states for a fresh start
    setQuestions([]);
    setFeedback('');
    setShowExplanation(false);
    setCurrentQuestionIndex(0);
    setScore(0);
    setSelectedAnswer(null); // Ensure selected answer is reset to null for quiz start

    try {
      const formData = new FormData();
      formData.append(
        "prompt",
        // Use topicSelection, or a default message if a file is uploaded
        topicSelection.trim() || `Create a quiz from the attached document. Subject: ${classLevel}, Difficulty: ${difficulty}, Questions: ${numQuestions}`
      );
      formData.append("mode", "quiz"); // Signals API for quiz generation
      if (pdfFile) {
        formData.append("file", pdfFile);
      }
      // Pass quiz generation parameters to the backend
      formData.append("classLevel", classLevel);
      formData.append("difficulty", difficulty);
      formData.append("numQuestions", numQuestions.toString());

      const response = await fetch("/api/quiz", { // Call your quiz API route
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to generate quiz.");
      }

      const data = await response.json();
      // The AI returns a JSON string, so it must be parsed.
      // ⭐ MODIFIED: Explicitly type quizData after parsing to match expected structure ⭐
      const quizData: { questions: Question[] } = JSON.parse(data.quizData.text);

      if (quizData.questions && Array.isArray(quizData.questions) && quizData.questions.length > 0) {
        let generatedQuestions = quizData.questions;

        // CRITICAL: Enforce the requested number of questions on the frontend by slicing
        if (generatedQuestions.length > numQuestions) {
          generatedQuestions = generatedQuestions.slice(0, numQuestions);
          console.warn(`AI generated ${quizData.questions.length} questions, but truncated to ${numQuestions} as requested.`);
        } else if (generatedQuestions.length < numQuestions) {
          console.warn(`AI generated only ${generatedQuestions.length} questions, which is less than the requested ${numQuestions}.`);
        }

        setQuestions(
          // Map to assign 1-based IDs for React keys and 1-based numbering in UI
          generatedQuestions.map((q: Question, index: number) => ({ // ⭐ MODIFIED: Type 'q' as Question ⭐
            ...q,
            id: index + 1,
          }))
        );
        // setCurrentView("quiz") and setTimerActive(true) are handled by the loadingProgress effect's setTimeout
      } else {
        throw new Error(
          "The AI didn't return questions in the correct format or returned an empty set."
        );
      }
    } catch (error: Error) { // Specify error type to avoid 'any' error
      console.error("Error generating quiz:", error);
      alert(`Failed to generate quiz: ${error.message}`);
      setCurrentView("form"); // Revert to form view on error
      setLoading(false); // Ensure loading is off
    } finally {
      // The `setLoading(false)` and `setCurrentView("quiz")` are handled by `loadingProgress` effect's `setTimeout`
      // This ensures the progress bar completes its animation.
      setAiInput(''); // Clear AI input field
      setUploadedFile(null); // Clear uploaded file
    }
  };

  // Handles submitting an answer for the current question
  const handleSubmitAnswer = () => {
    if (!selectedAnswer) { // Check if an answer is selected (selectedAnswer can be empty string)
      alert('Please select an answer first!');
      return;
    }

    const currentQuestion = questions[currentQuestionIndex];
    // Check if the selected answer's text matches the correct answer's text content
    // 'selectedAnswer' now directly holds the string content of the selected option
    if (selectedAnswer === currentQuestion.correct_answer) {
      setFeedback('Correct!');
      setScore(prev => prev + 1);
    } else {
      setFeedback('Incorrect!');
    }
    
    // Record the user's answer
    setUserAnswers(prev => ({
        ...prev,
        [currentQuestion.id]: selectedAnswer
    }));
    setAnsweredQuestions(prev => new Set([...prev, currentQuestion.id])); // Mark as answered

    setShowSolution(true); // Always show explanation after submission
  };

  // Handles navigating to the next question or finishing the quiz
  const handleNextQuestion = () => {
    setShowSolution(false); // Hide explanation for next question
    setFeedback(''); // Clear feedback
    setSelectedAnswer(null); // Clear selected answer by setting to null for next question

    if (currentQuestionIndex < questions.length - 1) {
      setCurrentQuestionIndex(prev => prev + 1); // Advance to next question
    } else {
      // Quiz finished
      setTimerActive(false); // Stop quiz timer
      alert(`Quiz finished! Your score: ${score} / ${questions.length}`);
      setQuestions([]); // Clear questions for next quiz
      setCurrentView("results"); // Switch to results view
    }
  };

  // Handles navigating to the previous question
  const handlePreviousQuestion = () => {
    if (currentQuestionIndex > 0) {
      setCurrentQuestionIndex(prev => prev - 1);
      const prevQuestion = questions[currentQuestionIndex - 1]; // Get the question we're going back to
      setSelectedAnswer(userAnswers[prevQuestion.id] || ""); // Restore previously selected answer
      setShowSolution(answeredQuestions.has(prevQuestion.id)); // Show solution if already answered
    }
  };

  // Handles file upload from the input
  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setPdfFile(file);
      // Clear form error if a file is selected
      if (formError) setFormError("");
    }
  };

  // Handles topic input change
  const handleTopicChange = (e: React.ChangeEvent<HTMLInputElement>): void => {
    setTopicSelection(e.target.value);
    // Clear form error if topic is being typed
    if (formError) setFormError("");
  };

  // Handles selecting an answer option
  const selectAnswer = (option: string): void => { // Changed type from 'string' to 'string | null'
    setSelectedAnswer(option);
  };

  // Handles login redirection (for the login button)
  const handleLogin = () => {
    // This sends the user to the login page and tells our AuthContext
    // to redirect them back to the quiz page after they are verified.
    router.push('/login?redirect=/quiz');
  };

  // Get current question for rendering
  const currentQuestion = questions[currentQuestionIndex]; // This will be undefined if questions is empty
  // Derivations for current question status
  const isAnswered = currentQuestion ? answeredQuestions.has(currentQuestion.id) : false;
  const isCorrect = currentQuestion && selectedAnswer ? selectedAnswer === currentQuestion.correct_answer : false;
  // Note: isCorrect and isAnswered are not directly used in the JSX of this file,
  // but are good for debugging or future conditional rendering if needed.

  return (
    <div className="quiz-container">
      {/* Background Effects */}
      <div className="background-pattern"></div>
      <div className="floating-orb orb-1"></div>
      <div className="floating-orb orb-2"></div>
      <div className="floating-orb orb-3"></div>

      <div className="main-content">
        {/* Profile Dropdown */}
        {user && (
          <div className="profile-section">
            <div className="profile-dropdown-container">
              <button
                onClick={() => setShowProfileDropdown(!showProfileDropdown)}
                className="profile-button"
              >
                <div className="profile-avatar">
                  {user.photoURL ? ( // Use next/image for avatar
                    <Image
                      src={user.photoURL}
                      alt="Profile"
                      className="profile-icon" // Assuming this class styles the image
                      width={32}
                      height={32}
                    />
                  ) : (
                    <User className="profile-icon" /> // Fallback icon
                  )}
                </div>
                <span className="profile-name">{user.displayName || user.email || "Guest User"}</span>
                <ChevronDown
                  className={`chevron-icon ${showProfileDropdown ? "rotated" : ""}`}
                />
              </button>

              {showProfileDropdown && (
                <div className="dropdown-menu">
                  <div className="dropdown-content">
                    <Link href="/profile" className="dropdown-item">
                      <User className="dropdown-icon" />
                      <span>Profile</span>
                    </Link>
                    <Link href="/profile" className="dropdown-item"> {/* Link to /profile for settings */}
                      <Settings className="dropdown-icon" />
                      <span>Settings</span>
                    </Link>
                    <div className="dropdown-divider"></div>
                    <button
                      onClick={logout}
                      className="dropdown-item logout-item"
                    >
                      <LogOut className="dropdown-icon" />
                      <span>Logout</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Login Button */}
        {!user && (
          <div className="login-section">
            <button onClick={handleLogin} className="login-button">
              <User className="login-icon" />
              <span>Login</span>
            </button>
          </div>
        )}

        <div className="content-wrapper">
          {/* Form View */}
          {currentView === "form" && (
            <div className="form-container">
              <div className="form-header">
                <div className="brand-icon">
                  <Brain className="brain-icon" />
                </div>
                <h1 className="brand-title">Cerena Quiz</h1>
                <p className="brand-subtitle">
                  Transform your PDFs into interactive quizzes powered by AI
                </p>
              </div>

              {formError && <div className="form-error">{formError}</div>}

              <div className="form-grid">
                <div className="form-group">
                  <label className="form-label">
                    <Upload className="label-icon" />
                    Upload PDF
                  </label>
                  <div className="file-input-container">
                    <input
                      type="file"
                      accept=".pdf"
                      onChange={handleFileUpload}
                      className="file-input"
                    />
                    <FileText className="file-icon" />
                    {pdfFile && <span className="file-name">{pdfFile.name}</span>}
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">
                    <Sparkles className="label-icon" />
                    Class Level
                  </label>
                  <select
                    value={classLevel}
                    onChange={(e) => setClassLevel(e.target.value)}
                    className="form-select"
                  >
                    <option value="">Select a level</option>
                    <option value="ELEMENTARY">Elementary</option>
                    <option value="MIDDLE_SCHOOL">Middle School</option>
                    <option value="HIGH_SCHOOL">High School</option>
                    <option value="COLLEGE">College</option>
                    <option value="ADVANCED">Advanced</option>
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">
                    <Brain className="label-icon" />
                    Topic Selection
                  </label>
                  <input
                    type="text"
                    placeholder="e.g., 'All Content' or 'Photosynthesis'"
                    value={topicSelection}
                    onChange={handleTopicChange}
                    className="form-input"
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">
                    <Zap className="label-icon" />
                    Difficulty
                  </label>
                  <select
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value)}
                    className="form-select"
                  >
                    <option value="">Select difficulty</option>
                    <option value="EASY">Easy</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HARD">Hard</option>
                  </select>
                </div>
              </div>

              <div className="form-group full-width">
                <label className="form-label">
                  <span className="hash-symbol">#</span>
                  <span className="label-text">Number of Questions</span>
                </label>
                <input
                  type="number"
                  min="1"
                  max="20"
                  value={numQuestions}
                  onChange={(e) =>
                    setNumQuestions(parseInt(e.target.value) || 5)
                  }
                  className="form-input"
                />
              </div>

              <button onClick={handleGenerateQuiz} className="generate-button">
                <Sparkles className="button-icon" />
                <span>Generate Quiz</span>
              </button>
            </div>
          )}

          {/* Enhanced Loading View */}
          {currentView === "loading" && ( // Ensure it only shows for 'loading' view
            <div className="loading-container">
              <div className="loading-content">
                <div className="loading-icon-container">
                  <Brain className="loading-brain" />
                  <div className="loading-spinner"></div>
                </div>

                <h2 className="loading-title">
                  Creating Your Personalized Quiz
                </h2>

                <div className="loading-message-container">
                  <p className="loading-subtitle">
                    Our AI is working its magic...
                  </p>
                  <p className="loading-message">{loadingMessage}</p>
                </div>

                <div className="progress-container">
                  <div className="progress-bar">
                    <div
                      className="progress-fill"
                      style={{ width: `${loadingProgress}%` }}
                    >
                      <div className="progress-shine"></div>
                    </div>
                  </div>
                  <p className="progress-text">
                    {Math.round(loadingProgress)}% Complete
                  </p>
                </div>

                <div className="loading-features">
                  <div className="feature-card">
                    <Brain className="feature-icon brain-feature" />
                    <h3 className="feature-title">AI Analysis</h3>
                    <p className="feature-description">
                      Deep understanding of your content
                    </p>
                  </div>
                  <div className="feature-card">
                    <Sparkles className="feature-icon sparkles-feature" />
                    <h3 className="feature-title">Smart Questions</h3>
                    <p className="feature-description">
                      Generating relevant quiz questions
                    </p>
                  </div>
                  <div className="feature-card">
                    <Lightbulb className="feature-icon lightbulb-feature" />
                    <h3 className="feature-title">Explanations</h3>
                    <p className="feature-description">
                      Adding detailed explanations
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Enhanced Quiz View */}
          {currentView === "quiz" && currentQuestion && ( // Ensure questions are available
            <div className="quiz-view">
              {/* Quiz Header */}
              <div className="quiz-header">
                <div className="quiz-header-content">
                  <h2 className="quiz-title">
                    <Brain className="quiz-brain-icon" />
                    Quiz in Progress
                  </h2>
                  <div className="quiz-stats">
                    <div className="stat-item">
                      <Clock className="stat-icon" />
                      {formatTime(timeElapsed)}
                    </div>
                    <div className="stat-item">
                      {currentQuestionIndex + 1} / {questions.length}
                    </div>
                  </div>
                </div>

                <div className="quiz-progress-bar">
                  <div
                    className="quiz-progress-fill"
                    style={{
                      width: `${
                        ((currentQuestionIndex + 1) / questions.length) * 100
                      }%`,
                    }}
                  ></div>
                </div>
              </div>

              {/* Question Card */}
              <div className="question-card">
                <div className="question-header">
                  <div className="question-number">
                    {currentQuestionIndex + 1}
                  </div>
                  <h3 className="question-text">{currentQuestion.question}</h3>
                </div>

                {/* Answer Options */}
                <div className="answer-options">
                  {currentQuestion.options.map((option, index) => {
                    const optionLetter = String.fromCharCode(65 + index);
                    const isSelected = selectedAnswer === option;
                    let buttonClass = "answer-option ";

                    if (showSolution) {
                      if (option === currentQuestion.correct_answer) {
                        buttonClass += "correct-answer";
                      } else if (
                        option === selectedAnswer &&
                        option !== currentQuestion.correct_answer
                      ) {
                        buttonClass += "incorrect-answer";
                      } else {
                        buttonClass += "neutral-answer";
                      }
                    } else {
                      if (isSelected) {
                        buttonClass += "selected-answer";
                      } else {
                        buttonClass += "unselected-answer";
                      }
                    }

                    return (
                      <button
                        key={index}
                        onClick={() => !showSolution && selectAnswer(option)}
                        disabled={showSolution}
                        className={buttonClass}
                      >
                        <div className="option-content">
                          <span className="option-letter">{optionLetter})</span>
                          <span className="option-text">{option}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Solution Display */}
                {showSolution && (
                  <div className="solution-container">
                    <div className="solution-content">
                      <Lightbulb className="solution-icon" />
                      <div className="solution-text">
                        <h4 className="solution-status">
                          {selectedAnswer === currentQuestion.correct_answer ? "🎉 Correct!" : "❌ Incorrect"}
                        </h4>
                        <p className="solution-explanation">
                          <span className="explanation-label">
                            Explanation:
                          </span>{" "}
                          {currentQuestion.explanation}
                        </p>
                        {selectedAnswer !== currentQuestion.correct_answer && ( // Only show correct answer if user was incorrect
                          <p className="correct-answer-text">
                            <span className="correct-label">
                              Correct Answer:
                            </span>{" "}
                            {currentQuestion.correct_answer}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* Action Buttons */}
                <div className="quiz-actions">
                  <button
                    onClick={handlePreviousQuestion}
                    disabled={currentQuestionIndex === 0}
                    className="action-button previous-button"
                  >
                    <ArrowLeft className="button-icon" />
                    <span>Previous</span>
                  </button>

                  {!showSolution ? (
                    <button
                      onClick={handleSubmitAnswer}
                      disabled={!selectedAnswer}
                      className="action-button submit-button"
                    >
                      <CheckCircle className="button-icon" />
                      <span>Submit Answer</span>
                    </button>
                  ) : (
                    <button
                      onClick={handleNextQuestion}
                      className={`action-button next-button ${
                        currentQuestionIndex === questions.length - 1
                          ? "finish-button"
                          : ""
                      }`}
                    >
                      <span>
                        {currentQuestionIndex === questions.length - 1
                          ? "Finish Quiz"
                          : "Next Question"}
                      </span>
                      {currentQuestionIndex === questions.length - 1 ? (
                        <Trophy className="button-icon" />
                      ) : (
                        <ArrowRight className="button-icon" />
                      )}
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Results View */}
          {currentView === "results" && (
            <div className="results-view">
              {/* Score Header */}
              <div className="results-header">
                <div className={`results-trophy ${getScoreColor()}`}>
                  <Trophy className="trophy-icon" />
                </div>
                <h2 className="results-title">Quiz Complete!</h2>
                <div className="results-score">
                  {score}/{questions.length}
                </div>
                <p className="results-percentage">
                  {((score / questions.length) * 100).toFixed(0)}% Correct
                </p>
                <div className="results-time">
                  <Clock className="time-icon" />
                  Time: {formatTime(timeElapsed)}
                </div>
              </div>

              {/* Answer Review */}
              <div className="review-section">
                <h3 className="review-title">Answer Review</h3>
                <div className="review-questions">
                  {questions.map((question, index) => {
                    const userAnswer = userAnswers[question.id];
                    const isCorrect = userAnswer === question.correct_answer;

                    return (
                      <div key={question.id} className="review-question">
                        <div className="review-question-header">
                          <div
                            className={`review-status ${
                              isCorrect ? "correct" : "incorrect"
                            }`}
                          >
                            {isCorrect ? (
                              <CheckCircle className="status-icon" />
                            ) : (
                              <XCircle className="status-icon" />
                            )}
                          </div>
                          <div className="review-question-content">
                            <h4 className="review-question-text">
                              {index + 1}. {question.question}
                            </h4>

                            <div className="review-options">
                              {question.options.map((option) => {
                                let optionClass = "review-option ";

                                if (option === question.correct_answer) {
                                  optionClass += "review-correct";
                                } else if (
                                  option === userAnswer &&
                                  !isCorrect
                                ) {
                                  optionClass += "review-incorrect";
                                } else {
                                  optionClass += "review-neutral";
                                }

                                return (
                                  <div key={option} className={optionClass}>
                                    {option}
                                  </div>
                                );
                              })}
                            </div>

                            <div className="review-explanation">
                              <p className="explanation-text">
                                <span className="explanation-label">
                                  Explanation:
                                </span>{" "}
                                {question.explanation}
                              </p>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <button onClick={restartQuiz} className="restart-button">
                <RotateCcw className="button-icon" />
                <span>Start New Quiz</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default QuizPage;
