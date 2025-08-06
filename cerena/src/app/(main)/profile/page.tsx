// src/app/(main)/profile/page.tsx
"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation"; // Added for navigation
import {
  Settings,
  MessageCircle,
  BarChart3,
  User,
  Mail,
  Shield,
  Bell,
  Palette,
  Book,
  Calendar,
  Trophy,
  Clock,
  Camera,
  Upload,
  X,
  ChevronRight,
  Star,
  Award,
  Target,
  TrendingUp, // Keep this if used elsewhere, or remove if truly unused
  LogOut, // Added for logout button
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import "@/styles/profile.css";
import { db } from "@/lib/firebase"; // Assumed db is your Firestore instance
import {
  // Removed unused Firestore imports: collection, query, orderBy, limit, getDocs
  doc,
  getDoc,
} from "firebase/firestore";
import {
  // Removed unused functions: updateUserProfile, saveQuizResult, updateUsageSummary
  getRecentQuizResults, // Used for fetching quiz data for aggregation
  getUsageSummary, // Used for fetching usage stats
} from "@/lib/firebase";
import Image from 'next/image'; // Added for image optimization

// Types for better type safety
interface UserDataDisplay {
  name: string;
  email: string;
  loginMethod: "manual" | "google" | "unknown";
  avatar: string | null;
  joinDate: string;
  studyStreak: number;
  totalSessions: number;
  favoriteSubject: string;
  // If you decide to fetch settings directly into displayUser, add it here:
  settings?: SettingsDisplay;
}

interface UsageStats {
  dailyLimit: number;
  weeklyLimit: number;
  monthlyLimit: number;
  todayUsed: number;
  weekUsed: number;
  monthUsed: number;
}

interface SettingsDisplay {
  notifications: boolean;
  darkMode: boolean; // Keeping this property even if not displayed
  studyReminders: boolean;
  autoSave: boolean;
  language: string;
}
interface Achievement {
  title: string;
  description: string;
  difficulty: string;
  solved: number;
  stars: number;
  nextMilestone: { next: number; progress: number };
  icon: React.ElementType;
  color: string;
}

// Interfaces for Quiz Data Aggregation
interface WeeklyScore {
  day: string;
  score: number;
  subject: string;
}

interface MonthlyProgress {
  month: string;
  average: number;
  sessions: number;
}

interface SubjectPerformance {
  subject: string;
  average: number;
  problems: number;
  difficulty: string; // e.g., 'Beginner', 'Intermediate', 'Advanced'
}

interface DifficultyBreakdown {
  difficulty: string;
  solved: number;
  total: number;
  accuracy: number;
}

interface QuizDataDisplay {
  weeklyScores: WeeklyScore[];
  monthlyProgress: MonthlyProgress[];
  subjectPerformance: SubjectPerformance[];
  difficultyBreakdown: DifficultyBreakdown[];
}

const ProfilePage: React.FC = () => {
  // AuthContext provides user, loading status, and logout function
  const { user: authUser, loading: authLoading, logout } = useAuth();
  const router = useRouter(); // For navigation
  
  // State for the consolidated user data to display in the UI
  const [displayUser, setDisplayUser] = useState<UserDataDisplay | null>(null);

  // State for usage statistics
  const [usageStats, setUsageStats] = useState<UsageStats>({
    dailyLimit: 120, // Default limit
    weeklyLimit: 600, // Default limit
    monthlyLimit: 2400, // Default limit
    todayUsed: 0,
    weekUsed: 0,
    monthUsed: 0,
  });

  // State for settings modal visibility and settings values
  const [showSettings, setShowSettings] = useState(false);
  const [settings, setSettings] = useState<SettingsDisplay>({
    notifications: true,
    darkMode: false, // This will not have an effect if you removed the dark mode logic
    studyReminders: true,
    autoSave: true,
    language: "English",
  });

  // State for avatar animation and progress report modal visibility
  const [isAnimating, setIsAnimating] = useState(false);
  const [showProgressReport, setShowProgressReport] = useState(false);

  // State for quiz data aggregation
  const [quizData, setQuizData] = useState<QuizDataDisplay>({
    weeklyScores: [],
    monthlyProgress: [],
    subjectPerformance: [],
    difficultyBreakdown: [],
  });

  // State for recent chat/quiz sessions for display
  const [recentChats, setRecentChats] = useState<any[]>([]); // Using any[] for now for simplicity, ideally define a type

  // --- Effects ---

  // Effect 1: Fetch User Profile Data from Firestore and populate displayUser
  useEffect(() => {
    if (authLoading) return; // Wait until Firebase auth state is completely known

    if (authUser) {
      // Initialize displayUser with data from authUser (Firebase Auth) as a fallback/initial value
      const initialDisplayUser: UserDataDisplay = {
        name: authUser.displayName || authUser.email || "Guest",
        email: authUser.email || "N/A",
        avatar: authUser.photoURL,
        loginMethod: authUser.providerData.some(
          (p) => p.providerId === "google.com"
        )
          ? "google"
          : "manual",
        joinDate: "Loading...", // Placeholder for Firestore data
        studyStreak: 0, // Placeholder for Firestore data
        totalSessions: 0, // Placeholder for Firestore data
        favoriteSubject: "Loading...", // Placeholder for Firestore data
        settings: settings, // Initial settings state value (can be overridden by Firestore)
      };
      setDisplayUser(initialDisplayUser);

      // Fetch additional user data from Firestore (db)
      const fetchUserDoc = async () => {
        try {
          const userDocRef = doc(db, "users", authUser.uid);
          const docSnap = await getDoc(userDocRef);

          if (docSnap.exists()) {
            const data = docSnap.data();
            setDisplayUser((prev) => ({
              ...prev!, // Use prev! because we know it's set just above
              joinDate: data.createdAt
                ? new Date(data.createdAt.toDate()).toLocaleDateString(
                    "en-IN",
                    { year: "numeric", month: "long", day: "numeric" }
                  )
                : "N/A",
              studyStreak: data.studyStreak || 0,
              totalSessions: data.totalSessions || 0,
              favoriteSubject: data.favoriteSubject || "N/A",
              name:
                data.displayName ||
                authUser.displayName ||
                authUser.email ||
                "Guest", // Firestore data takes precedence if available
              email: data.email || authUser.email || "N/A",
              loginMethod: data.loginMethod || initialDisplayUser.loginMethod,
              settings: data.settings || initialDisplayUser.settings, // Fetch settings if stored in Firestore
            }));
            // Also update the local settings state if fetched from Firestore
            if (data.settings) {
                setSettings(data.settings as SettingsDisplay);
            }
          } else {
            console.warn(
              "No user document found in Firestore for UID:",
              authUser.uid
            );
          }
        } catch (error) {
          console.error("Error fetching user document from Firestore:", error);
        }
      };
      fetchUserDoc();
    } else {
      // User is logged out, clear displayUser
      setDisplayUser(null);
    }
  }, [authUser, authLoading, settings]); // Added 'settings' to dependencies to avoid stale closure for initialDisplayUser.settings

  // Effect 2: Fetch Usage Statistics from Firestore
  useEffect(() => {
    if (!authUser || authLoading) return;

    const fetchStats = async () => {
      const summary = await getUsageSummary(authUser.uid);
      if (summary) {
        setUsageStats((prev) => ({
          ...prev,
          todayUsed: summary.todayUsedMinutes || 0,
          weekUsed: summary.weekUsedMinutes || 0,
          monthUsed: summary.monthUsedMinutes || 0,
        }));
      }
    };
    fetchStats();
  }, [authUser, authLoading]);

  // Effect 3: Fetch Quiz Data for Aggregation (Weekly Scores, Subject Perf, etc.)
  useEffect(() => {
    if (!authUser || authLoading) return;

    const aggregateQuizData = async () => {
      const allQuizResults = await getRecentQuizResults(authUser.uid, 500); // Fetch more to aggregate

      const weeklyScoresMap: Record<
        string,
        { totalScore: number; totalQuestions: number; lastSubject: string }
      > = {};
      const monthlyProgressMap: Record<
        string,
        { totalScore: number; totalSessions: number; totalQuestions: number }
      > = {};
      const subjectPerformanceMap: Record<
        string,
        {
          totalScore: number;
          totalProblems: number;
          count: number;
          avgDifficulty: number;
          difficultyCount: number;
        }
      > = {};
      const difficultyBreakdownMap: Record<
        string,
        { solved: number; total: number; accurate: number; count: number }
      > = {};

      allQuizResults.forEach((quiz) => {
        const date = new Date(quiz.timestamp);
        const dayOfWeek = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][
          date.getDay()
        ];
        const monthName = date.toLocaleString("en-IN", {
          month: "short",
          year: "numeric",
        });

        // Weekly Scores
        if (!weeklyScoresMap[dayOfWeek]) {
          weeklyScoresMap[dayOfWeek] = {
            totalScore: 0,
            totalQuestions: 0,
            lastSubject: "",
          };
        }
        weeklyScoresMap[dayOfWeek].totalScore += quiz.score;
        weeklyScoresMap[dayOfWeek].totalQuestions += quiz.totalQuestions;
        weeklyScoresMap[dayOfWeek].lastSubject = quiz.subject;

        // Monthly Progress
        if (!monthlyProgressMap[monthName]) {
          monthlyProgressMap[monthName] = {
            totalScore: 0,
            totalSessions: 0,
            totalQuestions: 0,
          };
        }
        monthlyProgressMap[monthName].totalScore += quiz.score;
        monthlyProgressMap[monthName].totalSessions += 1;
        monthlyProgressMap[monthName].totalQuestions += quiz.totalQuestions;

        // Subject Performance
        if (!subjectPerformanceMap[quiz.subject]) {
          subjectPerformanceMap[quiz.subject] = {
            totalScore: 0,
            totalProblems: 0,
            count: 0,
            avgDifficulty: 0,
            difficultyCount: 0,
          };
        }
        subjectPerformanceMap[quiz.subject].totalScore += quiz.score;
        subjectPerformanceMap[quiz.subject].totalProblems +=
          quiz.totalQuestions;
        subjectPerformanceMap[quiz.subject].count += 1;
        let difficultyValue = 0;
        if (quiz.difficulty === "Beginner") difficultyValue = 1;
        else if (quiz.difficulty === "Intermediate") difficultyValue = 2;
        else if (quiz.difficulty === "Advanced") difficultyValue = 3;
        subjectPerformanceMap[quiz.subject].avgDifficulty += difficultyValue;
        subjectPerformanceMap[quiz.subject].difficultyCount += 1;

        // Difficulty Breakdown
        if (!difficultyBreakdownMap[quiz.difficulty]) {
          difficultyBreakdownMap[quiz.difficulty] = {
            solved: 0,
            total: 0,
            accurate: 0,
            count: 0,
          };
        }
        difficultyBreakdownMap[quiz.difficulty].solved += quiz.score;
        difficultyBreakdownMap[quiz.difficulty].total += quiz.totalQuestions;
        difficultyBreakdownMap[quiz.difficulty].accurate += quiz.score;
        difficultyBreakdownMap[quiz.difficulty].count += 1;
      });

      // Convert maps to arrays for display with explicit type casting
      const sortedDays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
      const formattedWeeklyScores: WeeklyScore[] = Object.keys(weeklyScoresMap)
        .map((day) => ({
          day: day,
          score:
            weeklyScoresMap[day].totalQuestions > 0
              ? Math.round(
                  (weeklyScoresMap[day].totalScore /
                    weeklyScoresMap[day].totalQuestions) *
                    100
                )
              : 0,
          subject: weeklyScoresMap[day].lastSubject,
        }))
        .sort((a, b) => sortedDays.indexOf(a.day) - sortedDays.indexOf(b.day));

      const formattedMonthlyProgress: MonthlyProgress[] = Object.keys(
        monthlyProgressMap
      ).map((month) => ({
        month: month,
        average:
          monthlyProgressMap[month].totalQuestions > 0
            ? Math.round(
                (monthlyProgressMap[month].totalScore /
                  monthlyProgressMap[month].totalQuestions) *
                  100
              )
            : 0,
        sessions: monthlyProgressMap[month].totalSessions,
      }));

      const formattedSubjectPerformance: SubjectPerformance[] = Object.keys(
        subjectPerformanceMap
      ).map((subject) => ({
        subject: subject,
        average:
          subjectPerformanceMap[subject].totalProblems > 0
            ? Math.round(
                (subjectPerformanceMap[subject].totalScore /
                  subjectPerformanceMap[subject].totalProblems) *
                  100
              )
            : 0,
        problems: subjectPerformanceMap[subject].totalProblems,
        difficulty:
          subjectPerformanceMap[subject].difficultyCount > 0
            ? subjectPerformanceMap[subject].avgDifficulty /
                subjectPerformanceMap[subject].difficultyCount >
              2.5
              ? "Advanced"
              : subjectPerformanceMap[subject].avgDifficulty /
                  subjectPerformanceMap[subject].difficultyCount >
                1.5
              ? "Intermediate"
              : "Beginner"
            : "N/A",
      }));

      const formattedDifficultyBreakdown: DifficultyBreakdown[] = Object.keys(
        difficultyBreakdownMap
      ).map((diff) => ({
        difficulty: diff,
        solved: difficultyBreakdownMap[diff].solved,
        total: difficultyBreakdownMap[diff].total,
        accuracy:
          difficultyBreakdownMap[diff].total > 0
            ? Math.round(
                (difficultyBreakdownMap[diff].accurate /
                  difficultyBreakdownMap[diff].total) *
                  100
              )
            : 0,
      }));

      setQuizData({
        weeklyScores: formattedWeeklyScores,
        monthlyProgress: formattedMonthlyProgress,
        subjectPerformance: formattedSubjectPerformance,
        difficultyBreakdown: formattedDifficultyBreakdown,
      });
    };

    aggregateQuizData();
  }, [authUser, authLoading]);

  // Effect 4: Fetch Recent Chat/Quiz Sessions for display
  useEffect(() => {
    if (!authUser || authLoading) return;

    const fetchRecent = async () => {
      const fetchedQuizzes = await getRecentQuizResults(authUser.uid, 5); // Get last 5 quizzes
      const mappedSessions: RecentChatSession[] = fetchedQuizzes.map((quiz) => ({
        id: quiz.id,
        title: `${quiz.subject} Quiz`,
        date: quiz.timestamp.toLocaleString(),
        subject: quiz.subject,
        progress: Math.round((quiz.score / quiz.totalQuestions) * 100),
        difficulty: quiz.difficulty,
      }));
      setRecentChats(mappedSessions);
    };
    fetchRecent();
  }, [authUser, authLoading]); // Added getRecentQuizResults to dependencies (ESLint preference)

  // --- Utility functions with useCallback for performance ---
  const getAchievementStars = useCallback(
    (solved: number, type = "problems") => {
      if (type === "problems") {
        if (solved >= 100) return 3;
        if (solved >= 50) return 2;
        if (solved >= 5) return 1;
        return 0;
      }
      return 0;
    },
    []
  );

  const getNextMilestone = useCallback((solved: number) => {
    if (solved < 5) return { next: 5, progress: (solved / 5) * 100 };
    if (solved < 50) return { next: 50, progress: ((solved - 5) / 45) * 100 };
    if (solved < 100)
      return { next: 100, progress: ((solved - 50) / 50) * 100 };
    return { next: 100, progress: 100 };
  }, []);

  const handleProfilePictureUpload = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      if (file) {
        setIsAnimating(true);
        const reader = new FileReader();
        reader.onload = (e) => {
          setTimeout(() => {
            setDisplayUser((prev) => ({
              ...prev!,
              avatar: e.target?.result as string,
            }));
            setIsAnimating(false);
          }, 300);
        };
        reader.readAsDataURL(file);
      }
    },
    []
  );

  const formatTime = useCallback((minutes: number) => {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
  }, []);

  const getUsagePercentage = useCallback((used: number, limit: number) => {
    return Math.min((used / limit) * 100, 100);
  }, []);

  const getSubjectColor = useCallback((subject: string) => {
    const colors: Record<string, string> = {
      Mathematics: "bg-blue-100 text-blue-800",
      English: "bg-green-100 text-green-800",
      Chemistry: "bg-purple-100 text-purple-800",
      History: "bg-yellow-100 text-yellow-800",
      Physics: "bg-red-100 text-red-800",
    };
    return colors[subject] || "bg-gray-100 text-gray-800";
  }, []);

  const getDifficultyColor = useCallback((difficulty: string) => {
    const colors: Record<string, string> = {
      Beginner: "text-green-600",
      Intermediate: "text-yellow-600",
      Advanced: "text-red-600",
    };
    return colors[difficulty] || "text-gray-600";
  }, []);

  // Close settings on outside click with proper cleanup
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (showSettings && !target.closest(".settings-modal")) {
        setShowSettings(false);
      }
    };

    if (showSettings) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [showSettings]);

  // Quick action handlers
  const quickActions = [
    {
      icon: Book,
      label: "Start New Study Session",
      color: "hover:bg-blue-50 hover:text-blue-700",
      action: () => router.push('/'), // Redirect to homepage
    },
    {
      icon: Calendar,
      label: "Schedule Study Time",
      color: "hover:bg-green-50 hover:text-green-700",
      action: () => console.log("Schedule study time"),
    },
    {
      icon: BarChart3,
      label: "View Progress Report",
      color: "hover:bg-purple-50 hover:text-purple-700",
      action: () => setShowProgressReport(true),
    },
  ];

  // --- Derived Data (defined after loading checks) ---

  // Display a loading message until auth state is known AND displayUser is populated
  if (authLoading || !displayUser) {
    return (
      <div className="profile-container flex items-center justify-center min-h-screen text-gray-700 text-xl">
        <p>Loading user profile... Please wait.</p>
      </div>
    );
  }

  // Define achievementProgress here, NOW that displayUser and quizData are guaranteed to be structured
  const achievementProgress = {
    beginner: {
      solved:
        quizData.difficultyBreakdown.find((d) => d.difficulty === "Beginner")
          ?.solved || 0,
      stars: 1,
    },
    intermediate: {
      solved:
        quizData.difficultyBreakdown.find(
          (d) => d.difficulty === "Intermediate"
        )?.solved || 0,
      stars: 2,
    },
    advanced: {
      solved:
        quizData.difficultyBreakdown.find((d) => d.difficulty === "Advanced")
          ?.solved || 0,
      stars: 1,
    },
    streakDays: displayUser.studyStreak,
    totalSessions: displayUser.totalSessions,
    subjectsExplored: quizData.subjectPerformance.length, // Count unique subjects from quizData
  };

  // Define studyStats here, pulling directly from displayUser and usageStats
  const studyStats = [
    {
      label: "Study Streak",
      value: displayUser.studyStreak,
      unit: "days",
      icon: Trophy,
      color: "from-yellow-400 to-orange-500",
      change: "+3",
    },
    {
      label: "Total Sessions",
      value: displayUser.totalSessions,
      unit: "",
      icon: Book,
      color: "from-blue-400 to-blue-600",
      change: "+12",
    },
    {
      label: "Hours This Week",
      value: usageStats.weekUsed / 60,
      unit: "hrs",
      icon: Clock,
      color: "from-green-400 to-green-600",
      change: "+2.5",
    },
    {
      label: "Subjects Covered",
      value: achievementProgress.subjectsExplored,
      unit: "",
      icon: BarChart3,
      color: "from-purple-400 to-purple-600",
      change: "+1",
    },
  ];

  // Define achievements array (depends on achievementProgress)
  const achievements: Achievement[] = [
    {
      title: "Beginner Master",
      description: "Solve problems at beginner level",
      difficulty: "Beginner",
      solved: achievementProgress.beginner.solved,
      stars: getAchievementStars(achievementProgress.beginner.solved),
      nextMilestone: getNextMilestone(achievementProgress.beginner.solved),
      icon: Target,
      color: "from-green-400 to-green-600",
    },
    {
      title: "Intermediate Champion",
      description: "Master intermediate challenges",
      difficulty: "Intermediate",
      solved: achievementProgress.intermediate.solved,
      stars: getAchievementStars(achievementProgress.intermediate.solved),
      nextMilestone: getNextMilestone(achievementProgress.intermediate.solved),
      icon: Award,
      color: "from-yellow-400 to-orange-500",
    },
    {
      title: "Advanced Expert",
      description: "Conquer advanced problems",
      difficulty: "Advanced",
      solved: achievementProgress.advanced.solved,
      stars: getAchievementStars(achievementProgress.advanced.solved),
      nextMilestone: getNextMilestone(achievementProgress.advanced.solved),
      icon: Trophy,
      color: "from-red-400 to-red-600",
    },
    {
      title: "Streak Legend",
      description: `${achievementProgress.streakDays} day study streak`,
      difficulty: "Special",
      solved: achievementProgress.streakDays,
      stars:
        achievementProgress.streakDays >= 30
          ? 3
          : achievementProgress.streakDays >= 14
          ? 2
          : achievementProgress.streakDays >= 7
          ? 1
          : 0,
      nextMilestone: {
        next:
          achievementProgress.streakDays < 7
            ? 7
            : achievementProgress.streakDays < 14
            ? 14
            : 30,
        progress:
          achievementProgress.streakDays < 7
            ? (achievementProgress.streakDays / 7) * 100
            : achievementProgress.streakDays < 14
            ? ((achievementProgress.streakDays - 7) / 7) * 100
            : achievementProgress.streakDays < 30
            ? ((achievementProgress.streakDays - 14) / 16) * 100
            : 100,
      },
      icon: Star,
      color: "from-purple-400 to-purple-600",
    },
  ];

  return (
    <div className="profile-container">
      <div className="profile-wrapper">
        {/* Header */}

        <div className="profile-header">
          <div className="profile-header-content">
            <div className="profile-info">
              <div className="profile-avatar-section">
                {displayUser.avatar ? (
                  <Image // ⭐ OPTIMIZED: Use next/image for avatar ⭐
                    src={displayUser.avatar}
                    alt="Profile"
                    className={`profile-avatar ${
                      isAnimating ? "avatar-animating" : ""
                    }`}
                    width={80} // Example size, adjust based on your CSS
                    height={80} // Example size, adjust based on your CSS
                  />
                ) : (
                  <div
                    className={`profile-avatar-placeholder ${
                      isAnimating ? "avatar-animating" : ""
                    }`}
                  >
                    {displayUser.name
                      .split(" ")
                      .map((n) => n[0])
                      .join("")}{" "}
                  </div>
                )}
                <label
                  htmlFor="profile-upload"
                  className="profile-camera-button"
                >
                  <Camera className="camera-icon" />
                </label>
                <input
                  id="profile-upload"
                  type="file"
                  accept="image/*"
                  onChange={handleProfilePictureUpload}
                  className="hidden"
                />
              </div>
              <div className="profile-details">
                <h1 className="profile-name">{displayUser.name}</h1>{" "}
                <p className="profile-member-since">
                  Member since {displayUser.joinDate}
                </p>
                <div className="profile-rating">
                  <div className="star-rating">
                    <Star className="star filled" />
                    <Star className="star filled" />
                    <Star className="star filled" />
                    <Star className="star filled" />
                    <Star className="star" />
                  </div>
                  <span className="rating-text">4.2 avg rating</span>
                </div>
              </div>
            </div>
            <button
              onClick={() => setShowSettings(!showSettings)}
              className="settings-button"
            >
              <Settings className="settings-icon" />
            </button>
          </div>
        </div>

        <div className="profile-grid">
          {/* Left Column */}
          <div className="profile-left-column">
            {/* Account Information */}
            <div className="profile-card">
              <h2 className="card-title">
                <User className="title-icon" />
                Account Information
              </h2>

              <div className="account-info-list">
                <div className="account-info-item email-item">
                  <div className="info-content">
                    <div className="info-icon-wrapper blue">
                      <Mail className="info-icon" />
                    </div>
                    <div>
                      <p className="info-label">Email</p>
                      <p className="info-value">{displayUser.email}</p>
                    </div>
                  </div>
                  {displayUser.loginMethod === "manual" && (
                    <button className="change-button blue">Change</button>
                  )}
                  {displayUser.loginMethod === "google" && (
                    <span className="google-badge">Google Account</span>
                  )}
                </div>

                <div className="account-info-item password-item">
                  <div className="info-content">
                    <div className="info-icon-wrapper green">
                      <Shield className="info-icon" />
                    </div>
                    <div>
                      <p className="info-label">Password</p>
                      <p className="info-value">Last updated 30 days ago</p>
                    </div>
                  </div>
                  {displayUser.loginMethod === "manual" && (
                    <button className="change-button green">Change</button>
                  )}
                </div>
              </div>
            </div>

            {/* Usage Tracking */}
            <div className="profile-card">
              <h2 className="card-title">
                <Clock className="title-icon" />
                Usage Tracking
              </h2>

              <div className="usage-tracking">
                {/* Today's Usage */}
                <div className="usage-item">
                  <div className="usage-header">
                    <span className="usage-label">Today</span>
                    <span className="usage-stats">
                      {formatTime(usageStats.todayUsed)} /{" "}
                      {formatTime(usageStats.dailyLimit)}
                    </span>
                  </div>
                  <div className="progress-bar-container">
                    <div
                      className={`progress-bar ${
                        getUsagePercentage(
                          usageStats.todayUsed,
                          usageStats.dailyLimit
                        ) > 80
                          ? "progress-red"
                          : getUsagePercentage(
                              usageStats.todayUsed,
                              usageStats.dailyLimit
                            ) > 60
                          ? "progress-yellow"
                          : "progress-green"
                      }`}
                      style={{
                        width: `${getUsagePercentage(
                          usageStats.todayUsed,
                          usageStats.dailyLimit
                        )}%`,
                      }}
                    >
                      <div className="progress-shimmer"></div>
                    </div>
                  </div>
                </div>

                {/* Weekly Usage */}
                <div className="usage-item">
                  <div className="usage-header">
                    <span className="usage-label">This Week</span>
                    <span className="usage-stats">
                      {formatTime(usageStats.weekUsed)} /{" "}
                      {formatTime(usageStats.weeklyLimit)}
                    </span>
                  </div>
                  <div className="progress-bar-container">
                    <div
                      className={`progress-bar progress-delay-200 ${
                        getUsagePercentage(
                          usageStats.weekUsed,
                          usageStats.weeklyLimit
                        ) > 80
                          ? "progress-red"
                          : getUsagePercentage(
                              usageStats.weekUsed,
                              usageStats.weeklyLimit
                            ) > 60
                          ? "progress-yellow"
                          : "progress-blue"
                      }`}
                      style={{
                        width: `${getUsagePercentage(
                          usageStats.weekUsed,
                          usageStats.weeklyLimit
                        )}%`,
                      }}
                    >
                      <div className="progress-shimmer"></div>
                    </div>
                  </div>
                </div>

                {/* Monthly Usage */}
                <div className="usage-item">
                  <div className="usage-header">
                    <span className="usage-label">This Month</span>
                    <span className="usage-stats">
                      {formatTime(usageStats.monthUsed)} /{" "}
                      {formatTime(usageStats.monthlyLimit)}
                    </span>
                  </div>
                  <div className="progress-bar-container">
                    <div
                      className={`progress-bar progress-delay-500 ${
                        getUsagePercentage(
                          usageStats.monthUsed,
                          usageStats.monthlyLimit
                        ) > 80
                          ? "progress-red"
                          : getUsagePercentage(
                              usageStats.monthUsed,
                              usageStats.monthlyLimit
                            ) > 60
                          ? "progress-yellow"
                          : "progress-purple"
                      }`}
                      style={{
                        width: `${getUsagePercentage(
                          usageStats.monthUsed,
                          usageStats.monthlyLimit
                        )}%`,
                      }}
                    >
                      <div className="progress-shimmer"></div>
                    </div>
                  </div>
                </div>

                {/* Usage Tips */}
                <div className="usage-tips">
                  <p className="tip-text">
                    💡 <strong>Tip:</strong> You have{" "}
                    {formatTime(usageStats.dailyLimit - usageStats.todayUsed)}{" "}
                    remaining today.
                    {usageStats.todayUsed > usageStats.dailyLimit * 0.8 &&
                      " Consider taking a break to maintain focus!"}
                  </p>
                </div>
              </div>
            </div>

            {/* Recent Study Sessions */}
            <div className="profile-card">
              <h2 className="card-title">
                <MessageCircle className="title-icon" />
                Recent Study Sessions
              </h2>

              <div className="recent-sessions">
                {recentChats.map((chat, index) => (
                  <div
                    key={chat.id}
                    className="session-item"
                    style={{ animationDelay: `${index * 100}ms` }}
                  >
                    <div className="session-content">
                      <div className="session-header">
                        <h3 className="session-title">{chat.title}</h3>
                        <div className="session-badges">
                          <span
                            className={`subject-badge ${getSubjectColor(
                              chat.subject
                            )}`}
                          >
                            {chat.subject}
                          </span>
                          <span
                            className={`difficulty-badge ${getDifficultyColor(
                              chat.difficulty
                            )}`}
                          >
                            {chat.difficulty}
                          </span>
                        </div>
                      </div>
                      <p className="session-date">{chat.date}</p>
                      <div className="session-progress">
                        <div className="session-progress-bar">
                          <div
                            className="session-progress-fill"
                            style={{ width: `${chat.progress}%` }}
                          ></div>
                        </div>
                        <span className="session-progress-text">
                          {chat.progress}%
                        </span>
                      </div>
                    </div>
                    <button className="continue-button">
                      <span>Continue</span>
                      <ChevronRight className="continue-icon" />
                    </button>
                  </div>
                ))}
              </div>

              <button className="view-all-button">View All Sessions</button>
            </div>
          </div>

          {/* Right Column */}
          <div className="profile-right-column">
            {/* Study Statistics */}
            <div className="profile-card">
              <h2 className="card-title">
                <BarChart3 className="title-icon" />
                Study Stats
              </h2>

              <div className="study-stats-grid">
                {studyStats.map((stat, index) => (
                  <div
                    key={index}
                    className="study-stat-item"
                    style={{ animationDelay: `${index * 150}ms` }}
                  >
                    <div
                      className={`stat-icon bg-gradient-to-br ${stat.color}`}
                    >
                      <stat.icon className="stat-icon-svg" />
                    </div>
                    <p className="stat-value">{stat.value}</p>
                    <p className="stat-label">{stat.label}</p>
                    {stat.unit && <p className="stat-unit">{stat.unit}</p>}
                    <div className="stat-change">
                      <span className="stat-change-value">{stat.change}</span>
                    </div>
                    <div className="stat-hover-overlay"></div>
                  </div>
                ))}
              </div>
            </div>

            {/* Enhanced Achievements */}
            <div className="profile-card">
              <h2 className="card-title">
                <Award className="title-icon" />
                Achievements & Progress
              </h2>

              <div className="achievements-list">
                {achievements.map((achievement, index) => (
                  <div key={index} className="achievement-item">
                    <div className="achievement-header">
                      <div className="achievement-info">
                        <div
                          className={`achievement-icon bg-gradient-to-br ${achievement.color}`}
                        >
                          <achievement.icon className="achievement-icon-svg" />
                        </div>
                        <div>
                          <h3 className="achievement-title">
                            {achievement.title}
                          </h3>
                          <p className="achievement-description">
                            {achievement.description}
                          </p>
                          <div className="achievement-meta">
                            <span className="achievement-solved">
                              {achievement.solved} problems solved
                            </span>
                            {achievement.difficulty !== "Special" && (
                              <span
                                className={`achievement-difficulty ${
                                  achievement.difficulty === "Beginner"
                                    ? "difficulty-beginner"
                                    : achievement.difficulty === "Intermediate"
                                    ? "difficulty-intermediate"
                                    : "difficulty-advanced"
                                }`}
                              >
                                {achievement.difficulty}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Star Rating */}
                      <div className="achievement-stars">
                        {[1, 2, 3].map((star) => (
                          <Star
                            key={star}
                            className={`achievement-star ${
                              star <= achievement.stars
                                ? "star-earned"
                                : "star-unearned"
                            }`}
                          />
                        ))}
                      </div>
                    </div>

                    {/* Progress Bar */}
                    <div className="achievement-progress">
                      <div className="progress-header">
                        <span className="progress-label">
                          Progress to {achievement.nextMilestone.next}
                          {achievement.difficulty === "Special"
                            ? " days"
                            : " problems"}
                        </span>
                        <span className="progress-percentage">
                          {Math.round(achievement.nextMilestone.progress)}%
                        </span>
                      </div>
                      <div className="achievement-progress-bar">
                        <div
                          className={`achievement-progress-fill bg-gradient-to-r ${achievement.color}`}
                          style={{
                            width: `${achievement.nextMilestone.progress}%`,
                          }}
                        >
                          <div className="achievement-progress-shimmer"></div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Quick Actions */}
            <div className="profile-card">
              <h2 className="card-title">Quick Actions</h2>
              <div className="quick-actions">
                {quickActions.map((action, index) => (
                  <button
                    key={index}
                    onClick={action.action}
                    className={`quick-action-button ${action.color}`}
                  >
                    <div className="quick-action-content">
                      <action.icon className="quick-action-icon" />
                      <span className="quick-action-label">{action.label}</span>
                    </div>
                    <ChevronRight className="quick-action-chevron" />
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Progress Report Modal */}
        {showProgressReport && (
          <div className="modal-overlay">
            <div className="progress-modal">
              <div className="progress-modal-content">
                <div className="progress-modal-header">
                  <h2 className="progress-modal-title">
                    <BarChart3 className="progress-modal-icon" />
                    Progress Report
                  </h2>
                  <button
                    onClick={() => setShowProgressReport(false)}
                    className="modal-close-button"
                  >
                    <X className="close-icon" />
                  </button>
                </div>

                <div className="progress-report-grid">
                  {/* Weekly Quiz Scores */}
                  <div className="report-section weekly-scores">
                    <h3 className="report-section-title">Weekly Quiz Scores</h3>
                    <div className="weekly-scores-list">
                      {quizData.weeklyScores.map((day) => (
                        <div key={day.day} className="weekly-score-item">
                          <div className="score-day-info">
                            <div className="score-day-circle">{day.day}</div>
                            <span className="score-subject">{day.subject}</span>
                          </div>
                          <div className="score-progress">
                            <div className="score-bar">
                              <div
                                className="score-bar-fill"
                                style={{ width: `${day.score}%` }}
                              ></div>
                            </div>
                            <span className="score-percentage">
                              {day.score}%
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Monthly Progress */}
                  <div className="report-section monthly-progress">
                    <h3 className="report-section-title">Monthly Progress</h3>
                    <div className="monthly-progress-list">
                      {quizData.monthlyProgress.map((month, index) => (
                        <div
                          key={month.month}
                          className="monthly-progress-item"
                        >
                          <div className="month-header">
                            <span className="month-name">{month.month}</span>
                            <div className="month-stats">
                              <span className="month-sessions">
                                {month.sessions} sessions
                              </span>
                              <span className="month-average">
                                {month.average}%
                              </span>
                            </div>
                          </div>
                          <div className="month-progress-bar">
                            <div
                              className="month-progress-fill"
                              style={{
                                width: `${month.average}%`,
                                animationDelay: `${index * 200}ms`,
                              }}
                            ></div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Subject Performance */}
                  <div className="report-section subject-performance">
                    <h3 className="report-section-title">
                      Subject Performance
                    </h3>
                    <div className="subject-performance-list">
                      {quizData.subjectPerformance.map((subject, index) => (
                        <div key={subject.subject} className="subject-item">
                          <div className="subject-header">
                            <div>
                              <span className="subject-name">
                                {subject.subject}
                              </span>
                              <div className="subject-meta">
                                <span className="subject-problems">
                                  {subject.problems} problems
                                </span>
                                <span
                                  className={`subject-difficulty ${
                                    subject.difficulty === "Beginner"
                                      ? "difficulty-beginner"
                                      : subject.difficulty === "Intermediate"
                                      ? "difficulty-intermediate"
                                      : "difficulty-advanced"
                                  }`}
                                >
                                  {subject.difficulty}
                                </span>
                              </div>
                            </div>
                            <span className="subject-average">
                              {subject.average}%
                            </span>
                          </div>
                          <div className="subject-progress-bar">
                            <div
                              className="subject-progress-fill"
                              style={{
                                width: `${subject.average}%`,
                                animationDelay: `${index * 300}ms`,
                              }}
                            >
                              <div className="progress-shimmer"></div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Difficulty Breakdown */}
                  <div className="report-section difficulty-breakdown">
                    <h3 className="report-section-title">
                      Difficulty Analysis
                    </h3>
                    <div className="difficulty-breakdown-list">
                      {quizData.difficultyBreakdown.map((diff, index) => (
                        <div key={diff.difficulty} className="difficulty-item">
                          <div className="difficulty-header">
                            <div>
                              <span className="difficulty-name">
                                {diff.difficulty}
                              </span>
                              <div className="difficulty-stats">
                                {diff.solved}/{diff.total} solved •{" "}
                                {diff.accuracy}% accuracy
                              </div>
                            </div>
                            <div className="difficulty-completion">
                              <div className="completion-percentage">
                                {Math.round((diff.solved / diff.total) * 100)}%
                              </div>
                              <div className="completion-label">completed</div>
                            </div>
                          </div>
                          <div className="difficulty-progress-grid">
                            <div>
                              <div className="progress-mini-label">
                                Progress
                              </div>
                              <div className="progress-mini-bar">
                                <div
                                  className={`progress-mini-fill ${
                                    diff.difficulty === "Beginner"
                                      ? "progress-green"
                                      : diff.difficulty === "Intermediate"
                                      ? "progress-yellow"
                                      : "progress-red"
                                  }`}
                                  style={{
                                    width: `${
                                      (diff.solved / diff.total) * 100
                                    }%`,
                                    animationDelay: `${index * 200}ms`,
                                  }}
                                ></div>
                              </div>
                            </div>
                            <div>
                              <div className="progress-mini-label">
                                Accuracy
                              </div>
                              <div className="progress-mini-bar">
                                <div
                                  className="progress-mini-fill progress-blue"
                                  style={{
                                    width: `${diff.accuracy}%`,
                                    animationDelay: `${index * 200 + 100}ms`,
                                  }}
                                ></div>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Summary Stats */}
                <div className="summary-stats">
                  <div className="summary-stat blue">
                    <div className="summary-value">87%</div>
                    <div className="summary-label">Overall Average</div>
                  </div>
                  <div className="summary-stat green">
                    <div className="summary-value">135</div>
                    <div className="summary-label">Total Problems</div>
                  </div>
                  <div className="summary-stat purple">
                    <div className="summary-value">15</div>
                    <div className="summary-label">Day Streak</div>
                  </div>
                  <div className="summary-stat orange">
                    <div className="summary-value">5</div>
                    <div className="summary-label">Subjects</div>
                  </div>
                </div>

                <div className="progress-modal-footer">
                  <button
                    onClick={() => setShowProgressReport(false)}
                    className="close-report-button"
                  >
                    Close Report
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Settings Modal */}
        {showSettings && (
          <div className="modal-overlay">
            <div className="settings-modal">
              <div className="settings-modal-content">
                <div className="settings-modal-header">
                  <h2 className="settings-modal-title">Settings</h2>
                  <button
                    onClick={() => setShowSettings(false)}
                    className="modal-close-button"
                  >
                    <X className="close-icon" />
                  </button>
                </div>

                <div className="settings-sections">
                  <div className="settings-group">
                    <h3 className="settings-group-title">
                      <div className="settings-group-icon blue">
                        <Bell className="group-icon" />
                      </div>
                      Notifications
                    </h3>
                    <div className="settings-options">
                      {[
                        { key: "notifications", label: "Push Notifications" },
                        { key: "studyReminders", label: "Study Reminders" },
                      ].map(({ key, label }) => (
                        <label key={key} className="settings-toggle">
                          <span className="toggle-label">{label}</span>
                          <div className="toggle-wrapper">
                            <input
                              type="checkbox"
                              checked={settings[key as keyof SettingsDisplay]}
                              onChange={(e) =>
                                setSettings((prev) => ({
                                  ...prev,
                                  [key]: e.target.checked,
                                }))
                              }
                              className="toggle-input"
                            />
                            <div
                              className={`toggle-switch ${
                                settings[key as keyof SettingsDisplay]
                                  ? "toggle-active"
                                  : ""
                              }`}
                            >
                              <div className="toggle-handle"></div>
                            </div>
                          </div>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div className="settings-group">
                    <h3 className="settings-group-title">
                      <div className="settings-group-icon green">
                        <Book className="group-icon" />
                      </div>
                      Study Preferences
                    </h3>
                    <div className="settings-options">
                      <label className="settings-toggle">
                        <span className="toggle-label">Auto-save Sessions</span>
                        <div className="toggle-wrapper">
                          <input
                            type="checkbox"
                            checked={settings.autoSave}
                            onChange={(e) =>
                              setSettings((prev) => ({
                                ...prev,
                                autoSave: e.target.checked,
                              }))
                            }
                            className="toggle-input"
                          />
                          <div
                            className={`toggle-switch ${
                              settings.autoSave ? "toggle-active" : ""
                            }`}
                          >
                            <div className="toggle-handle"></div>
                          </div>
                        </div>
                      </label>

                      <div className="language-selector">
                        <label className="language-label">Language</label>
                        <select
                          value={settings.language}
                          onChange={(e) =>
                            setSettings((prev) => ({
                              ...prev,
                              language: e.target.value,
                            }))
                          }
                          className="language-select"
                        >
                          <option>English</option>
                          <option>Spanish</option>
                          <option>French</option>
                          <option>German</option>
                          <option>Japanese</option>
                          <option>Chinese</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Theme Selection */}
                  <div className="settings-group">
                    <h3 className="settings-group-title">
                      <div className="settings-group-icon indigo">
                        <Palette className="group-icon" />
                      </div>
                      Theme Color
                    </h3>
                    <div className="theme-colors">
                      {[
                        { name: "Blue", color: "theme-blue" },
                        { name: "Purple", color: "theme-purple" },
                        { name: "Green", color: "theme-green" },
                        { name: "Orange", color: "theme-orange" },
                      ].map((theme) => (
                        <button
                          key={theme.name}
                          className={`theme-color-button ${theme.color}`}
                          title={theme.name}
                        ></button>
                      ))}
                    </div>
                  </div>

                  {/* Data & Privacy */}
                  <div className="settings-group">
                    <h3 className="settings-group-title">
                      <div className="settings-group-icon red">
                        <Shield className="group-icon" />
                      </div>
                      Data & Privacy
                    </h3>
                    <div className="privacy-actions">
                      <button className="privacy-action-button">
                        <span>Download My Data</span>
                        <Upload className="privacy-action-icon" />
                      </button>
                      <button className="privacy-action-button danger">
                        <span>Delete Account</span>
                        <X className="privacy-action-icon" />
                      </button>
                      {/* ⭐ ADDED: Logout button in Settings Modal ⭐ */}
                      <button
                        onClick={logout} // Use the logout function from useAuth
                        className="privacy-action-button danger logout-button-settings"
                      >
                        <span>Logout</span>
                        <LogOut className="privacy-action-icon" />
                      </button>
                    </div>
                  </div>
                </div>

                <div className="settings-modal-footer">
                  <button
                    onClick={() => setShowSettings(false)}
                    className="save-settings-button"
                  >
                    Save Settings
                  </button>
                  <button
                    onClick={() => setShowSettings(false)}
                    className="cancel-settings-button"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Floating Action Button for Mobile */}
        <div className="floating-action-button">
          <button className="fab-button">
            <Book className="fab-icon" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default ProfilePage;
