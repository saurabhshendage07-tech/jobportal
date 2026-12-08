# NextRole — Complete Enterprise Job Portal Website
**Production-Grade Recruitment Platform with Admin, Employer, and Job Seeker Dashboards**

![NextRole Banner](https://images.unsplash.com/photo-1521737604893-d14cc237f11d?auto=format&fit=crop&w=1200&q=80)

---

## 🌟 Executive Overview

**NextRole** is a modern, enterprise-ready full-stack recruitment platform designed to connect talent with high-growth organizations. Built strictly following production standards, it features three completely isolated, role-protected dashboard portals:
1. **🛡️ Administrator Panel (`/admin`)**: Platform governance, user suspension, employer verification, job moderation, pricing plan management, transaction & invoice audit, homepage CMS (promotional video and carousel images), workforce attendance oversight, and CSV reports.
2. **💼 Employer / Job Poster Panel (`/employer`)**: Multi-stage hiring ATS pipeline (Applied, Under Review, Shortlisted, Interview Scheduled, Selected, Rejected), job posting with screening questions, paid job-posting credit checkout powered by Razorpay with HMAC signature verification, employee directory, manual attendance logging, and face/PIN biometric punch.
3. **🎯 Job Seeker / Candidate Panel (`/seeker`)**: Profile completion scoring, resume uploads, multi-faceted job search and filtering, screening questionnaire submission, duplicate application prevention, application progress tracking, interview schedules, and bookmarked jobs.

---

## 🛠️ Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 18, Vite, React Router v6, Bootstrap 5.3, Bootstrap Icons, Custom CSS |
| **Styling & Theme** | Navy Primary (`#0f2a4a`), Crisp White background, Blue accents, Dark/Light Mode toggle |
| **Backend** | Node.js (v18+), Express.js REST APIs, CORS, Helmet, Cookie-Parser, Multer |
| **Database & ORM** | MySQL 8.0, Prisma ORM 5.x (29 relational models with foreign keys & indexes) |
| **Authentication** | JSON Web Tokens (JWT) + Secure HTTP-only cookies & Bearer headers, bcrypt password hashing |
| **Payments** | Razorpay INR Orders & Cryptographic HMAC-SHA256 signature verification with Invoicing |
| **Attendance & Biometrics** | Camera device stream with Informed Consent, Face Liveness Provider interface, and 4-digit PIN non-biometric fallback |
| **Email Notifications** | Nodemailer SMTP service with automatic console logging fallback |
| **Testing** | Node test runner with 21 automated integration tests |

---

## 🚀 Quick Start Guide

### 1. Prerequisites
- **Node.js** v18.x or v20+ / v22+
- **MySQL 8.0** running locally on port `3306` (or configured via environment variable)
- **Git**

### 2. Environment Configuration
Copy `.env.example` in both `server/` and `client/` directories:

```bash
# In server directory:
cp server/.env.example server/.env
```

Ensure your `server/.env` contains your MySQL database connection:
```env
PORT=5000
NODE_ENV=development
FRONTEND_URL=http://localhost:5173
DATABASE_URL="mysql://root:root@localhost:3306/job_portal_db"
JWT_SECRET=super_secret_jwt_recruitment_portal_key_2026_xyz
RAZORPAY_KEY_ID=rzp_test_sampleKey123
RAZORPAY_KEY_SECRET=sampleSecretKey998877
FACE_VERIFICATION_PROVIDER=
```

### 3. Database Initialization & Seeding
```bash
cd server
npm install

# Push database schema to MySQL
npx prisma db push

# Seed realistic demo data (users, jobs, categories, plans, employees, carousel slides)
node src/prisma/seed.js
```

### 4. Run Backend & Frontend Servers
In terminal 1 (Backend):
```bash
cd server
node src/server.js
# Backend runs at http://localhost:5000
```

In terminal 2 (Frontend):
```bash
cd client
npm install
npm run dev
# Frontend runs at http://localhost:5173
```

---

## 🔑 Demo Login Credentials

The seed script initializes verified demo accounts for all three user roles:

| Role | Email | Password | Access Dashboard | Features Available |
| :--- | :--- | :--- | :--- | :--- |
| **👑 Platform Administrator** | `admin@jobportal.com` | `Admin@123` | `/admin` | Complete system control, CMS, financial audits, moderation |
| **💼 Verified Employer** | `employer@apextech.com` | `Employer@123` | `/employer` | Active posting credits, ATS candidate review, employee attendance |
| **⏳ Pending Employer** | `contact@novalogistics.com` | `Employer@123` | `/employer` | Verification documents submitted, awaiting admin approval |
| **🎯 Candidate / Seeker** | `rahul.sharma@example.com` | `Seeker@123` | `/seeker` | 90% profile completion, resume uploaded, 3 active applications |
| **🎯 Candidate / Seeker** | `priya.patel@example.com` | `Seeker@123` | `/seeker` | Frontend specialist, interview scheduled |

*Tip: On the `/login` page, you can click the quick demo buttons to auto-populate any of these accounts in 1-click!*

---

## 🖥️ Core Dashboard Portals

### 1. 🛡️ Administrator Panel (`/admin`)
- **Executive KPI Cards**: Real-time totals for Users, Candidates, Employers, Active Jobs, Pending Approvals, Total Applications, Paid Posts, and Platform Revenue in INR.
- **User Management (`/admin/users`)**: Search, filter by role, activate/suspend accounts with audit trail.
- **Employer Verification (`/admin/employers`)**: Inspect company registration numbers, tax IDs, and document uploads. Approve or reject with reasons.
- **Job Moderation (`/admin/jobs`)**: Review pending postings, mark as Featured, or reject policy violations.
- **Categories & Taxonomies (`/admin/categories`)**: Manage job categories, icons, and active counts.
- **Paid Posting Plans (`/admin/plans`)**: Configure Free Trial, Starter Basic, Professional Growth, and Enterprise Prime plans with pricing in INR, duration, and credit allowances.
- **Financial Audit & Invoicing (`/admin/payments`)**: View transaction records, order IDs, payment gateways, status (SUCCESS/PENDING/FAILED), and download invoices.
- **Homepage CMS Editor (`/admin/cms`)**: 
  - Manage the **60-second recruitment promotional video** URL, poster, and title.
  - Manage the **exactly 3 promotional carousel slides** (images, headlines, subtext, call-to-action buttons).
- **Workforce Attendance (`/admin/attendance`)**: View all organization attendance logs, face verification sessions, liveness scores, and manual corrections.
- **Data Export (`/admin/reports`)**: Export users, jobs, applications, and payments to standardized CSV files.

---

### 2. 💼 Employer / Job Poster Panel (`/employer`)
- **Dashboard Overview**: Summary cards for posted jobs, active openings, total candidate applications, shortlisted talent, scheduled interviews, and remaining credits.
- **Paid Job Posting System**:
  - Direct integration with Razorpay checkout modal.
  - Server-side cryptographic HMAC-SHA256 signature verification.
  - Deducting credits and auto-generating official PDF-ready tax invoices (`INV-2026-xxxx`).
  - Idempotent order tracking preventing double billing.
- **Job Posting Form (`/employer/jobs/new`)**:
  - Comprehensive attributes: Title, category, openings, salary ranges (INR), employment type (Full-time, Part-time, Contract, Internship), workplace type (Remote, Hybrid, Onsite), experience level, responsibilities, and application deadline.
  - **Screening Questions**: Add custom questions (e.g. "Years of experience?", "Notice period?") with required flags.
- **Applicant Tracking System (ATS) (`/employer/applicants`)**:
  - Filter by job, hiring stage, and search by candidate name/skills.
  - Multi-stage pipeline: `APPLIED` ➔ `UNDER_REVIEW` ➔ `SHORTLISTED` ➔ `INTERVIEW_SCHEDULED` ➔ `SELECTED` / `REJECTED`.
  - Schedule interviews with meeting links (Google Meet/Zoom), dates, times, and instructions.
  - Add private hiring notes visible only to the hiring team.
- **Workforce Attendance Management (`/employer/attendance`)**:
  - **Manual Attendance**: Record check-in, check-out, and notes for any registered employee.
  - **Employee Directory (`/employer/employees`)**: Add employee IDs, designations, emails, and 4-digit PINs.
  - **Attendance Corrections**: Request and approve time adjustments with mandatory reason logs.

---

### 3. 🎯 Job Seeker / Candidate Panel (`/seeker`)
- **Interactive Profile Builder (`/seeker/profile`)**:
  - Dynamic profile completion score indicator (0 - 100%).
  - Resume upload support (PDF, DOCX) with secure storage.
  - Education, work history, skills badges, certifications, and portfolio URL.
- **Smart Job Discovery (`/jobs`)**:
  - Multi-faceted search: Keyword, title, location, category, job type, salary range.
  - Verified employer badge indicator.
  - Detailed job specifications with company overview.
- **Application Workflow (`/jobs/:id`)**:
  - One-click application with saved profile resume or custom upload.
  - Interactive screening questionnaire response modal.
  - Prevention of accidental duplicate applications.
- **Application Tracker (`/seeker/applications`)**:
  - Real-time hiring stage badge tracking.
  - Review submitted answers and application timestamps.
  - Permission-controlled application withdrawal.
- **Interview Calendar (`/seeker/interviews`)**:
  - Track upcoming interviews with meeting URLs and employer notes.

---

## 📷 Face Verification & Attendance Architecture

The platform provides a dual-method workforce attendance system adhering to global privacy standards and the Indian Digital Personal Data Protection (DPDP) Act:

### 1. Face Verification Attendance
- **Informed Consent Modal**: Prior to activating the device camera, employees are presented with clear terms regarding biometric processing, explaining that identity verification confirms the session without permanent biometric surveillance.
- **Camera Stream Capture**: High-resolution video stream captured directly in the browser via `navigator.mediaDevices.getUserMedia`.
- **Liveness & Identity Check**: Captured frame is transmitted over secure HTTPS to the backend verification service ([server/src/services/faceVerificationService.js](file:///d:/job/server/src/services/faceVerificationService.js)).
- **Unconfigured Provider Notice**: When third-party biometric credentials (e.g., AWS Rekognition, Azure Face API) are not configured, the system **never fakes success with random math**. It shows a transparent "Verification service not configured" notice guiding administrators on setting API keys or switching to PIN attendance.
- **Sandbox Test Mode**: An explicit toggle allows testing verification in development mode with simulated liveness confidence scores (0.95+).

### 2. Non-Biometric PIN Alternative
- An inclusive, privacy-preserving alternative allowing employees to punch in/out using their authorized 4-digit PIN, ensuring no employee is excluded due to camera or privacy preferences.

---

## 🔒 Security & Data Protection Measures

- **Password Security**: Passwords hashed using `bcrypt` with 10 salt rounds.
- **Role-Based Authorization (RBAC)**: Server-side route middleware `authMiddleware.js` strictly validates user identity and roles (`ADMIN`, `EMPLOYER`, `SEEKER`). Unauthorized attempts return `403 Forbidden`.
- **Cryptographic Payment Integrity**: Razorpay webhook and payment callbacks verify signatures using `crypto.createHmac('sha256', secret)`.
- **File Upload Safeguards**: Multer restricts uploads to whitelisted MIME types (`application/pdf`, `application/msword`, `image/jpeg`, `image/png`, `video/mp4`) with size limits (10MB for resumes, 50MB for video).
- **SQL Injection Prevention**: Prisma ORM enforces parameterized queries across all database operations.
- **Audit Logging**: Every attendance modification, correction, verification session, and user suspension creates an immutable audit trail.

---

## 🧪 Automated Testing

An automated integration test suite validates all critical system workflows:

```bash
cd server
node tests/run-tests.js
```

### Test Coverage (21 Automated Tests):
1. **Health Check**: Server up and database responsive (200 OK).
2. **Job Discovery**: Search query execution and category retrieval.
3. **Seeded Assets**: Seeded Node.js jobs, 8 categories, 3 carousel slides, 60-sec video URL.
4. **Authentication**: Admin, Employer, and Candidate JWT generation.
5. **Security Enforcement**: Seeker access to `/admin` blocked (403), Seeker access to `/employer` blocked (403), Unauthenticated access blocked (401).
6. **Application Workflow**: Duplicate application prevention check.
7. **Payment Verification**: Plan retrieval, Razorpay order creation, cryptographic HMAC verification, and tax invoice generation.
8. **Workforce Attendance**: Biometric provider status inspection, employee retrieval, manual attendance logging, and non-biometric PIN punch.

---

## 📦 Directory Structure

```
d:/job/
├── client/                      # React 18 + Vite Frontend
│   ├── src/
│   │   ├── components/
│   │   │   └── common/          # Navbar, Footer, ProtectedRoute, DashboardLayout, Modals
│   │   ├── context/             # AuthContext, ThemeContext, ToastContext
│   │   ├── pages/
│   │   │   ├── admin/           # AdminDashboard, Users, Employers, Jobs, Plans, CMS...
│   │   │   ├── employer/        # EmployerDashboard, PostJob, Applicants, Attendance...
│   │   │   ├── seeker/          # SeekerDashboard, Profile, Applications, Interviews...
│   │   │   └── public/          # Home, Jobs, JobDetail, Companies, Pricing, Login, Register
│   │   ├── services/            # Axios API client modules
│   │   ├── App.jsx              # Application Route Hierarchy
│   │   ├── index.css            # Custom Navy Theme & Bootstrap 5 Design Tokens
│   │   └── main.jsx
│   ├── package.json
│   └── vite.config.js
│
├── server/                      # Node.js + Express Backend
│   ├── prisma/
│   │   └── schema.prisma        # 29 Relational Database Models
│   ├── src/
│   │   ├── controllers/         # auth, admin, employer, seeker, jobs controllers
│   │   ├── middleware/          # authMiddleware, uploadMiddleware
│   │   ├── prisma/
│   │   │   └── seed.js          # Realistic demo dataset seeder
│   │   ├── routes/              # Express REST API routes
│   │   ├── services/            # razorpayService, faceVerificationService, emailService
│   │   └── server.js            # Express application entrypoint
│   ├── tests/
│   │   └── run-tests.js         # 21-point automated integration test suite
│   ├── uploads/                 # Secure file uploads folder
│   ├── package.json
│   └── .env.example
│
└── README.md                    # Project Architecture & Documentation
```

---

## 📄 License
This project is developed for enterprise recruitment automation. All rights reserved.
