"use client";

import React, { useState, useEffect } from "react";
import { useAuth } from "@/context/AuthContext";
import Link from "next/link";
import { useRouter } from "next/navigation";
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
  User,
  LogOut,
  Settings,
  ChevronDown,
  ChevronRight,
  Lightbulb,
  ArrowRight,
  ArrowLeft,
} from "lucide-react";
import "@/styles/quiz.css";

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

type ViewType = "form" | "quiz" | "results";

const QuizPage: React.FC = () => {
  const { user, logout } = useAuth();
  const router = useRouter();
  // State management
  const [currentView, setCurrentView] = useState<ViewType>("form");
  const [loading, setLoading] = useState<boolean>(false);
  const [loadingProgress, setLoadingProgress] = useState<number>(0);
  const [loadingMessage, setLoadingMessage] = useState<string>("");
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

  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [topicSelection, setTopicSelection] = useState<string>("");
  const [formError, setFormError] = useState<string>("");
  const [classLevel, setClassLevel] = useState<string>("");
  const [difficulty, setDifficulty] = useState<string>("");
  const [numQuestions, setNumQuestions] = useState<number>(5);

  // Loading messages
  const loadingMessages: string[] = [
    "Analyzing your content...",
    "Understanding key concepts...",
    "Generating intelligent questions...",
    "Crafting answer options...",
    "Adding explanations...",
    "Finalizing your personalized quiz...",
  ];

  // Sample questions data
  const [questions, setQuestions] = useState<Question[]>([]);

  // Timer effect
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (timerActive) {
      interval = setInterval(() => {
        setTimeElapsed((time) => time + 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [timerActive]);

  // Loading progress effect
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (loading) {
      interval = setInterval(() => {
        setLoadingProgress((prev) => {
          const newProgress = prev + 1;
          const messageIndex = Math.floor(newProgress / 17); // Change message every ~17%
          if (messageIndex < loadingMessages.length) {
            setLoadingMessage(loadingMessages[messageIndex]);
          }
          if (newProgress >= 100) {
            clearInterval(interval);
            setTimeout(() => {
              setLoading(false);
              setCurrentView("quiz");
              setTimerActive(true);
              setTimeElapsed(0);
              setLoadingProgress(0);
            }, 500);
            return 100;
          }
          return newProgress;
        });
      }, 40); // Smooth progress animation
    }
    return () => clearInterval(interval);
  }, [loading, loadingMessages]);

  // Utility functions
  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs
      .toString()
      .padStart(2, "0")}`;
  };

  const getScoreColor = (): string => {
    const percentage = (score / questions.length) * 100;
    if (percentage >= 80) return "score-excellent";
    if (percentage >= 60) return "score-good";
    return "score-needs-improvement";
  };

  // Event handlers
  const handleGenerateQuiz = async () => {
    // Validation: Either PDF file or topic selection must be provided
    if (!pdfFile && !topicSelection.trim()) {
      setFormError(
        "Please either upload a PDF file or enter a topic selection"
      );
      return;
    }

    setFormError("");
    setLoading(true);
    setCurrentView("loading"); // Switch to your loading view

    try {
      const formData = new FormData();
      formData.append(
        "prompt",
        topicSelection || `Create a quiz from the attached document.`
      );
      formData.append("mode", "quiz"); // This tells our API to use the "Quiz Master"
      if (pdfFile) {
        formData.append("file", pdfFile);
      }

      const response = await fetch("/api/quiz", {
        // We use our dedicated /api/quiz route
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to generate quiz.");
      }

      // ... (rest of the handleGenerateQuiz function above this block)

      const data = await response.json();
      const quizData = JSON.parse(data.quizData.text);

      // ⭐⭐⭐ CRITICAL CHANGE IN FRONTEND: Enforce numQuestions here ⭐⭐⭐
      if (quizData.questions && Array.isArray(quizData.questions) && quizData.questions.length > 0) {
        let generatedQuestions = quizData.questions;

        // If the AI generated more questions than requested, truncate them
        if (generatedQuestions.length > numQuestions) {
          generatedQuestions = generatedQuestions.slice(0, numQuestions);
          console.warn(`AI generated ${quizData.questions.length} questions, but truncated to ${numQuestions} as requested.`);
        } else if (generatedQuestions.length < numQuestions) {
          // Optional: Handle case where AI generated fewer than requested
          console.warn(`AI generated only ${generatedQuestions.length} questions, which is less than the requested ${numQuestions}.`);
          // You might set a formError here or display a message to the user if a minimum is required
        }

        setQuestions(
          generatedQuestions.map((q: any, index: number) => ({
            ...q,
            id: index + 1,
          }))
        );
        setCurrentView("quiz");
        setTimerActive(true);
        setTimeElapsed(0);
      } else {
        throw new Error(
          "The AI didn't return questions in the correct format or returned an empty set."
        );
      }
      // ⭐⭐⭐ END CRITICAL CHANGE ⭐⭐⭐

    } catch (error) {
      console.error("Error generating quiz:", error);
      alert(`Failed to generate quiz: ${error.message}`);
      setCurrentView("form");
    } finally {
      setLoading(false);
    }
  };

// ... (rest of your QuizPage component)

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>): void => {
    const file = e.target.files?.[0] || null;
    setPdfFile(file);
    if (formError) setFormError("");
  };

  const handleTopicChange = (e: React.ChangeEvent<HTMLInputElement>): void => {
    setTopicSelection(e.target.value);
    if (formError) setFormError("");
  };

  const selectAnswer = (answer: string): void => {
    setSelectedAnswer(answer);
  };
  const handleLogin = () => {
  // This sends the user to the login page and tells our AuthContext
  // to redirect them back to the quiz page after they are verified.
  router.push('/login?redirect=/quiz');
};

  const submitAnswer = (): void => {
    if (!selectedAnswer) return;

    const currentQuestion = questions[currentQuestionIndex];
    setUserAnswers((prev) => ({
      ...prev,
      [currentQuestion.id]: selectedAnswer,
    }));
    setAnsweredQuestions((prev) => new Set([...prev, currentQuestion.id]));
    setShowSolution(true);
  };

  const nextQuestion = (): void => {
    if (currentQuestionIndex < questions.length - 1) {
      setCurrentQuestionIndex((prev) => prev + 1);
      setSelectedAnswer("");
      setShowSolution(false);
    } else {
      // Quiz finished, calculate score and show results
      let correctCount = 0;
      questions.forEach((q) => {
        if (userAnswers[q.id] === q.correct_answer) {
          correctCount++;
        }
      });
      setScore(correctCount);
      setTimerActive(false);
      setCurrentView("results");
    }
  };

  const previousQuestion = (): void => {
    if (currentQuestionIndex > 0) {
      setCurrentQuestionIndex((prev) => prev - 1);
      const prevQuestion = questions[currentQuestionIndex - 1];
      setSelectedAnswer(userAnswers[prevQuestion.id] || "");
      setShowSolution(answeredQuestions.has(prevQuestion.id));
    }
  };

  const restartQuiz = (): void => {
    setUserAnswers({});
    setSelectedAnswer("");
    setShowSolution(false);
    setAnsweredQuestions(new Set());
    setCurrentQuestionIndex(0);
    setScore(0);
    setTimeElapsed(0);
    setTimerActive(false);
    setCurrentView("form");
    setPdfFile(null);
    setTopicSelection("");
    setFormError("");
    setClassLevel("");
    setDifficulty("");
    setNumQuestions(5);
  };

  // Get current question and states
  const currentQuestion = questions[currentQuestionIndex];
  const isAnswered = answeredQuestions.has(currentQuestion?.id);
  const isCorrect =
    userAnswers[currentQuestion?.id] === currentQuestion?.correct_answer;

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
                  <User className="profile-icon" />
                </div>
                <span className="profile-name">{user.displayName || user.email || "Guest User"}</span>
                <ChevronDown
                  className={`chevron-icon ${
                    showProfileDropdown ? "rotated" : ""
                  }`}
                />
              </button>

              {showProfileDropdown && (
                <div className="dropdown-menu">
                  <div className="dropdown-content">
                    <Link href="/profile" className="dropdown-item">
                      <User className="dropdown-icon" />
                      <span>Profile</span>
                    </Link>
                    <Link href="/settings" className="dropdown-item">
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
                      onChange={handleFileChange}
                      className="file-input"
                    />
                    <FileText className="file-icon" />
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
          {loading && (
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
          {currentView === "quiz" && currentQuestion && (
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
                          {isCorrect ? "🎉 Correct!" : "❌ Incorrect"}
                        </h4>
                        <p className="solution-explanation">
                          <span className="explanation-label">
                            Explanation:
                          </span>{" "}
                          {currentQuestion.explanation}
                        </p>
                        {!isCorrect && (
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
                    onClick={previousQuestion}
                    disabled={currentQuestionIndex === 0}
                    className="action-button previous-button"
                  >
                    <ArrowLeft className="button-icon" />
                    <span>Previous</span>
                  </button>

                  {!showSolution ? (
                    <button
                      onClick={submitAnswer}
                      disabled={!selectedAnswer}
                      className="action-button submit-button"
                    >
                      <CheckCircle className="button-icon" />
                      <span>Submit Answer</span>
                    </button>
                  ) : (
                    <button
                      onClick={nextQuestion}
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
