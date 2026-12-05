import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import ProtectedRoute from "./components/ProtectedRoute";
import Layout from "./components/Layout";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Students from "./pages/Students";
import FaceRegistration from "./pages/FaceRegistration";
import FaceRecognition from "./pages/FaceRecognition";
import AttendanceSessions from "./pages/AttendanceSessions";
import TakeAttendance from "./pages/TakeAttendance";
import AttendanceRecords from "./pages/AttendanceRecords";
import AttendanceReports from "./pages/AttendanceReports";

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route path="/" element={<Dashboard />} />
            <Route path="/students" element={<Students />} />
            <Route path="/face-registration/:studentId" element={<FaceRegistration />} />
            <Route
              path="/face-registration"
              element={<Navigate to="/students" replace />}
            />
            <Route path="/face-recognition" element={<FaceRecognition />} />
            <Route path="/attendance-sessions" element={<AttendanceSessions />} />
            <Route path="/take-attendance/:sessionId" element={<TakeAttendance />} />
            <Route path="/take-attendance" element={<Navigate to="/attendance-sessions" replace />} />
            <Route path="/attendance-records" element={<AttendanceRecords />} />
            <Route path="/attendance-reports" element={<AttendanceReports />} />
            {/* Legacy redirects */}
            <Route path="/attendance" element={<Navigate to="/attendance-sessions" replace />} />
            <Route path="/attendance-history" element={<Navigate to="/attendance-records" replace />} />
            <Route path="/reports" element={<Navigate to="/attendance-reports" replace />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;