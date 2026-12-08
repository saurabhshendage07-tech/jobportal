import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import ProtectedRoute from './components/common/ProtectedRoute';

// Public Pages
import Home from './pages/public/Home';
import Jobs from './pages/public/Jobs';
import JobDetail from './pages/public/JobDetail';
import Companies from './pages/public/Companies';
import { About, Contact } from './pages/public/About';
import Login from './pages/public/Login';
import Register from './pages/public/Register';

// Seeker Dashboard Pages
import SeekerDashboard from './pages/seeker/SeekerDashboard';
import SeekerJobs from './pages/seeker/SeekerJobs';
import SeekerProfile from './pages/seeker/SeekerProfile';
import SeekerApplications from './pages/seeker/SeekerApplications';
import SeekerSavedJobs from './pages/seeker/SeekerSavedJobs';
import SeekerInterviews from './pages/seeker/SeekerInterviews';

// Employer Dashboard Pages
import EmployerDashboard from './pages/employer/EmployerDashboard';
import EmployerPostJob from './pages/employer/EmployerPostJob';
import EmployerJobs from './pages/employer/EmployerJobs';
import EmployerApplicants from './pages/employer/EmployerApplicants';
import EmployerAttendance from './pages/employer/EmployerAttendance';
import EmployerEmployees from './pages/employer/EmployerEmployees';
import EmployerProfile from './pages/employer/EmployerProfile';

// Admin Panel Pages
import AdminDashboard from './pages/admin/AdminDashboard';
import AdminUsers from './pages/admin/AdminUsers';
import AdminEmployers from './pages/admin/AdminEmployers';
import AdminJobs from './pages/admin/AdminJobs';
import AdminCategories from './pages/admin/AdminCategories';
import AdminPlans from './pages/admin/AdminPlans';
import AdminCMS from './pages/admin/AdminCMS';
import AdminReports from './pages/admin/AdminReports';

function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              {/* Public Routes */}
              <Route path="/" element={<Home />} />
              <Route path="/jobs" element={<Jobs />} />
              <Route path="/jobs/:id" element={<JobDetail />} />
              <Route path="/companies" element={<Companies />} />
              <Route path="/about" element={<About />} />
              <Route path="/contact" element={<Contact />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />

              {/* Protected Candidate / Seeker Routes */}
              <Route
                path="/seeker"
                element={
                  <ProtectedRoute allowedRoles={['SEEKER']}>
                    <SeekerDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/seeker/jobs"
                element={
                  <ProtectedRoute allowedRoles={['SEEKER']}>
                    <SeekerJobs />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/seeker/profile"
                element={
                  <ProtectedRoute allowedRoles={['SEEKER']}>
                    <SeekerProfile />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/seeker/applications"
                element={
                  <ProtectedRoute allowedRoles={['SEEKER']}>
                    <SeekerApplications />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/seeker/saved-jobs"
                element={
                  <ProtectedRoute allowedRoles={['SEEKER']}>
                    <SeekerSavedJobs />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/seeker/interviews"
                element={
                  <ProtectedRoute allowedRoles={['SEEKER']}>
                    <SeekerInterviews />
                  </ProtectedRoute>
                }
              />

              {/* Protected Employer Routes */}
              <Route
                path="/employer"
                element={
                  <ProtectedRoute allowedRoles={['EMPLOYER']}>
                    <EmployerDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/employer/post-job"
                element={
                  <ProtectedRoute allowedRoles={['EMPLOYER']}>
                    <EmployerPostJob />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/employer/jobs"
                element={
                  <ProtectedRoute allowedRoles={['EMPLOYER']}>
                    <EmployerJobs />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/employer/applicants"
                element={
                  <ProtectedRoute allowedRoles={['EMPLOYER']}>
                    <EmployerApplicants />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/employer/attendance"
                element={
                  <ProtectedRoute allowedRoles={['EMPLOYER']}>
                    <EmployerAttendance />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/employer/employees"
                element={
                  <ProtectedRoute allowedRoles={['EMPLOYER']}>
                    <EmployerEmployees />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/employer/profile"
                element={
                  <ProtectedRoute allowedRoles={['EMPLOYER']}>
                    <EmployerProfile />
                  </ProtectedRoute>
                }
              />

              {/* Protected Admin Routes */}
              <Route
                path="/admin"
                element={
                  <ProtectedRoute allowedRoles={['ADMIN']}>
                    <AdminDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/users"
                element={
                  <ProtectedRoute allowedRoles={['ADMIN']}>
                    <AdminUsers />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/employers"
                element={
                  <ProtectedRoute allowedRoles={['ADMIN']}>
                    <AdminEmployers />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/jobs"
                element={
                  <ProtectedRoute allowedRoles={['ADMIN']}>
                    <AdminJobs />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/categories"
                element={
                  <ProtectedRoute allowedRoles={['ADMIN']}>
                    <AdminCategories />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/plans"
                element={
                  <ProtectedRoute allowedRoles={['ADMIN']}>
                    <AdminPlans />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/cms"
                element={
                  <ProtectedRoute allowedRoles={['ADMIN']}>
                    <AdminCMS />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/reports"
                element={
                  <ProtectedRoute allowedRoles={['ADMIN']}>
                    <AdminReports />
                  </ProtectedRoute>
                }
              />

              {/* 404 Fallback */}
              <Route
                path="*"
                element={
                  <div className="container py-5 text-center my-auto">
                    <h1 className="display-1 fw-bold text-navy">404</h1>
                    <h4 className="fw-bold mb-3">Page Not Found</h4>
                    <p className="text-muted mb-4">The page you requested does not exist or has been moved.</p>
                    <a href="/" className="btn btn-navy">Back to Homepage</a>
                  </div>
                }
              />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

export default App;
