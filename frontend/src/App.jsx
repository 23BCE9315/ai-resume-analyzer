import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";
import { ResumeProvider } from "./context/ResumeContext";
import ProtectedRoute from "./components/ProtectedRoute";
import DashboardLayout from "./components/DashboardLayout";

import Landing from "./pages/Landing";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";

import DashboardHome from "./pages/DashboardHome";
import UploadResume from "./pages/UploadResume";
import ResumeAnalysisPage from "./pages/ResumeAnalysisPage";
import JobMatchPage from "./pages/JobMatchPage";
import ResumeOptimizerPage from "./pages/ResumeOptimizerPage";
import InterviewPrepPage from "./pages/InterviewPrepPage";
import InterviewPracticeChat from "./pages/InterviewPracticeChat";
import ChatbotPage from "./pages/ChatbotPage";
import CompanyReadinessPage from "./pages/CompanyReadinessPage";
import LearningRoadmapPage from "./pages/LearningRoadmapPage";
import ResumeQualityPage from "./pages/ResumeQualityPage";
import PortfolioPage from "./pages/PortfolioPage";
import CoverLetterPage from "./pages/CoverLetterPage";
import ExportCenterPage from "./pages/ExportCenterPage";
import SettingsPage from "./pages/SettingsPage";
import History from "./pages/History";

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ThemeProvider>
          <ResumeProvider>
            <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />

            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <DashboardLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<DashboardHome />} />
              <Route path="upload" element={<UploadResume />} />

              <Route path="analysis" element={<ResumeAnalysisPage />} />
              <Route path="job-match" element={<JobMatchPage />} />
              <Route path="optimizer" element={<ResumeOptimizerPage />} />
              <Route path="interview-prep" element={<InterviewPrepPage />} />
              <Route path="interview-practice" element={<InterviewPracticeChat />} />
              <Route path="chatbot" element={<ChatbotPage />} />
              <Route path="company-readiness" element={<CompanyReadinessPage />} />
              <Route path="roadmap" element={<LearningRoadmapPage />} />
              <Route path="quality" element={<ResumeQualityPage />} />
              <Route path="portfolio" element={<PortfolioPage />} />
              <Route path="cover-letter" element={<CoverLetterPage />} />
              <Route path="export" element={<ExportCenterPage />} />
              <Route path="history" element={<History />} />
              <Route path="settings" element={<SettingsPage />} />
            </Route>
          </Routes>
          </ResumeProvider>
        </ThemeProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;