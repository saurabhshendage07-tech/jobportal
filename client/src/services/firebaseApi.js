import {
  EmailAuthProvider,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  reauthenticateWithCredential,
  signInWithEmailAndPassword,
  signOut,
  updatePassword as fbUpdatePassword,
  updateProfile,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, isFirebaseConfigured, missingFirebaseEnvVars } from './firebase';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_COMPANIES,
  DEFAULT_FEATURED_JOBS,
  DEFAULT_PLANS,
  DEFAULT_SLIDES,
} from '../data/defaultShowcaseData';

const EXTRA_CATALOG_JOBS = [
  {
    id: '7',
    title: 'Frontend React.js & TypeScript Developer',
    companyName: 'Apex Global Technologies',
    employerId: '1',
    location: 'Bengaluru / Remote',
    workplaceType: 'REMOTE',
    employmentType: 'FULL_TIME',
    minSalary: 1000000,
    maxSalary: 1600000,
    experienceMin: 2,
    experienceMax: 5,
    openings: 2,
    isFeatured: false,
    description: 'Craft responsive, accessible, high-performance web applications using React, Vite, and Bootstrap 5.',
    category: { id: 1, name: 'Technology & Engineering', slug: 'technology-engineering' },
    employer: { id: 1, companyName: 'Apex Global Technologies', verificationStatus: 'APPROVED', city: 'Bengaluru, Karnataka' },
    skills: [{ id: 101, name: 'React.js' }, { id: 102, name: 'TypeScript' }, { id: 103, name: 'Bootstrap 5' }],
  },
  {
    id: '8',
    title: 'Software Engineering Intern (Full Stack)',
    companyName: 'Apex Global Technologies',
    employerId: '1',
    location: 'Remote (India)',
    workplaceType: 'REMOTE',
    employmentType: 'INTERNSHIP',
    minSalary: 360000,
    maxSalary: 480000,
    experienceMin: 0,
    experienceMax: 1,
    openings: 5,
    isFeatured: false,
    description: '6-month paid engineering mentorship track working on live React and cloud applications.',
    category: { id: 1, name: 'Technology & Engineering', slug: 'technology-engineering' },
    employer: { id: 1, companyName: 'Apex Global Technologies', verificationStatus: 'APPROVED', city: 'Bengaluru, Karnataka' },
    skills: [{ id: 104, name: 'JavaScript' }, { id: 105, name: 'React.js' }, { id: 106, name: 'Git' }],
  },
  {
    id: '9',
    title: 'Cloud DevOps & Site Reliability Engineer',
    companyName: 'Apex Global Technologies',
    employerId: '1',
    location: 'Bengaluru, Karnataka',
    workplaceType: 'HYBRID',
    employmentType: 'FULL_TIME',
    minSalary: 1500000,
    maxSalary: 2200000,
    experienceMin: 3,
    experienceMax: 7,
    openings: 2,
    isFeatured: false,
    description: 'Drive automation, Kubernetes clusters, Terraform IaC, and 99.99% uptime across AWS infrastructure.',
    category: { id: 1, name: 'Technology & Engineering', slug: 'technology-engineering' },
    employer: { id: 1, companyName: 'Apex Global Technologies', verificationStatus: 'APPROVED', city: 'Bengaluru, Karnataka' },
    skills: [{ id: 107, name: 'Kubernetes' }, { id: 108, name: 'AWS' }, { id: 109, name: 'Docker' }],
  },
  {
    id: '10',
    title: 'Motion & Brand Visual Designer',
    companyName: 'Apex Global Technologies',
    employerId: '1',
    location: 'Mumbai, Maharashtra',
    workplaceType: 'HYBRID',
    employmentType: 'FULL_TIME',
    minSalary: 800000,
    maxSalary: 1300000,
    experienceMin: 2,
    experienceMax: 5,
    openings: 1,
    isFeatured: false,
    description: 'Shape campaign visuals, interactive product walkthroughs, and marketing design assets.',
    category: { id: 4, name: 'Design & Creative', slug: 'design-creative' },
    employer: { id: 1, companyName: 'Apex Global Technologies', verificationStatus: 'APPROVED', city: 'Bengaluru, Karnataka' },
    skills: [{ id: 110, name: 'Figma' }, { id: 111, name: 'Motion Design' }, { id: 112, name: 'Branding' }],
  },
  {
    id: '11',
    title: 'Enterprise B2B Account Executive',
    companyName: 'Apex Global Technologies',
    employerId: '1',
    location: 'Delhi NCR (Hybrid)',
    workplaceType: 'HYBRID',
    employmentType: 'FULL_TIME',
    minSalary: 1200000,
    maxSalary: 2000000,
    experienceMin: 3,
    experienceMax: 7,
    openings: 2,
    isFeatured: true,
    description: 'Partner with HR Directors and CHROs to onboard enterprise teams onto NextHire.',
    category: { id: 5, name: 'Sales & Marketing', slug: 'sales-marketing' },
    employer: { id: 1, companyName: 'Apex Global Technologies', verificationStatus: 'APPROVED', city: 'Bengaluru, Karnataka' },
    skills: [{ id: 113, name: 'Enterprise Sales' }, { id: 114, name: 'B2B SaaS' }, { id: 115, name: 'CRM' }],
  },
  {
    id: '12',
    title: 'Enterprise Customer Success Manager',
    companyName: 'Apex Global Technologies',
    employerId: '1',
    location: 'Remote (India)',
    workplaceType: 'REMOTE',
    employmentType: 'FULL_TIME',
    minSalary: 800000,
    maxSalary: 1250000,
    experienceMin: 2,
    experienceMax: 5,
    openings: 2,
    isFeatured: false,
    description: 'Drive smooth onboarding, product adoption, and renewal growth for enterprise accounts.',
    category: { id: 8, name: 'Customer Success & Support', slug: 'customer-success-support' },
    employer: { id: 1, companyName: 'Apex Global Technologies', verificationStatus: 'APPROVED', city: 'Bengaluru, Karnataka' },
    skills: [{ id: 116, name: 'Customer Success' }, { id: 117, name: 'SaaS Onboarding' }],
  },
  {
    id: '13',
    title: 'Senior Financial Analyst & Risk Specialist',
    companyName: 'Zenith Healthcare & Life Sciences',
    employerId: '2',
    location: 'Mumbai, Maharashtra',
    workplaceType: 'ONSITE',
    employmentType: 'FULL_TIME',
    minSalary: 1100000,
    maxSalary: 1700000,
    experienceMin: 3,
    experienceMax: 6,
    openings: 1,
    isFeatured: false,
    description: 'Oversee capital allocation, budget forecasting, and corporate risk assessment.',
    category: { id: 3, name: 'Banking & Financial Services', slug: 'banking-financial-services' },
    employer: { id: 2, companyName: 'Zenith Healthcare & Life Sciences', verificationStatus: 'APPROVED', city: 'Mumbai, Maharashtra' },
    skills: [{ id: 118, name: 'Financial Modeling' }, { id: 119, name: 'Risk Assessment' }, { id: 120, name: 'Excel' }],
  },
  {
    id: '14',
    title: 'FinTech Compliance & Audit Specialist',
    companyName: 'Zenith Healthcare & Life Sciences',
    employerId: '2',
    location: 'Mumbai, Maharashtra',
    workplaceType: 'HYBRID',
    employmentType: 'FULL_TIME',
    minSalary: 900000,
    maxSalary: 1400000,
    experienceMin: 2,
    experienceMax: 5,
    openings: 1,
    isFeatured: false,
    description: 'Oversee payment reconciliation, GST invoicing compliance, and regulatory reviews.',
    category: { id: 3, name: 'Banking & Financial Services', slug: 'banking-financial-services' },
    employer: { id: 2, companyName: 'Zenith Healthcare & Life Sciences', verificationStatus: 'APPROVED', city: 'Mumbai, Maharashtra' },
    skills: [{ id: 121, name: 'Compliance' }, { id: 122, name: 'Financial Audit' }, { id: 123, name: 'GST' }],
  },
  {
    id: '15',
    title: 'Hospital Operations & Quality Assurance Lead',
    companyName: 'Zenith Healthcare & Life Sciences',
    employerId: '2',
    location: 'Pune, Maharashtra',
    workplaceType: 'ONSITE',
    employmentType: 'FULL_TIME',
    minSalary: 1100000,
    maxSalary: 1600000,
    experienceMin: 3,
    experienceMax: 7,
    openings: 2,
    isFeatured: false,
    description: 'Drive NABH quality standards, clinical workflow audits, and patient experience KPIs.',
    category: { id: 2, name: 'Healthcare & Life Sciences', slug: 'healthcare-life-sciences' },
    employer: { id: 2, companyName: 'Zenith Healthcare & Life Sciences', verificationStatus: 'APPROVED', city: 'Mumbai, Maharashtra' },
    skills: [{ id: 124, name: 'Healthcare Operations' }, { id: 125, name: 'NABH Standards' }],
  },
  {
    id: '16',
    title: 'Enterprise Growth Marketing Manager',
    companyName: 'Zenith Healthcare & Life Sciences',
    employerId: '2',
    location: 'Pune / Mumbai',
    workplaceType: 'HYBRID',
    employmentType: 'FULL_TIME',
    minSalary: 1000000,
    maxSalary: 1500000,
    experienceMin: 3,
    experienceMax: 7,
    openings: 2,
    isFeatured: false,
    description: 'Drive B2B wellness partnerships and multi-channel digital performance campaigns.',
    category: { id: 5, name: 'Sales & Marketing', slug: 'sales-marketing' },
    employer: { id: 2, companyName: 'Zenith Healthcare & Life Sciences', verificationStatus: 'APPROVED', city: 'Mumbai, Maharashtra' },
    skills: [{ id: 126, name: 'Digital Marketing' }, { id: 127, name: 'SEO' }, { id: 128, name: 'HubSpot' }],
  },
  {
    id: '17',
    title: 'Supply Chain & Cold-Chain Operations Manager',
    companyName: 'Zenith Healthcare & Life Sciences',
    employerId: '2',
    location: 'Pune, Maharashtra',
    workplaceType: 'ONSITE',
    employmentType: 'FULL_TIME',
    minSalary: 1000000,
    maxSalary: 1500000,
    experienceMin: 4,
    experienceMax: 8,
    openings: 1,
    isFeatured: false,
    description: 'Optimize medical inventory distribution, warehouse SLA adherence, and regional fleet routing.',
    category: { id: 7, name: 'Supply Chain & Logistics', slug: 'supply-chain-logistics' },
    employer: { id: 2, companyName: 'Zenith Healthcare & Life Sciences', verificationStatus: 'APPROVED', city: 'Mumbai, Maharashtra' },
    skills: [{ id: 129, name: 'Supply Chain' }, { id: 130, name: 'Logistics' }, { id: 131, name: 'ERP' }],
  },
];

const INITIAL_JOBS = [
  ...DEFAULT_FEATURED_JOBS.map((j) => ({
    ...j,
    id: String(j.id),
    employerId: j.companyName.includes('Zenith') ? '2' : '1',
    description:
      j.description ||
      `We are hiring a ${j.title} at ${j.companyName} in ${j.location}. Apply through NextHire for streamlined screening and fast interviews.`,
    responsibilities:
      '• Collaborate cross-functionally with engineering, product, and business teams.\n• Deliver high-quality outcomes aligned with project milestones.\n• Mentor peers and maintain strong operational standards.',
    qualifications:
      '• Relevant degree or equivalent practical experience.\n• Strong problem-solving, communication, and domain expertise.',
    employer: {
      id: j.companyName.includes('Zenith') ? '2' : '1',
      companyName: j.companyName,
      verificationStatus: 'APPROVED',
      city: j.companyName.includes('Zenith') ? 'Mumbai, Maharashtra' : 'Bengaluru, Karnataka',
    },
  })),
  ...EXTRA_CATALOG_JOBS.map((j) => ({
    ...j,
    responsibilities:
      '• Deliver measurable impact across key deliverables.\n• Collaborate with stakeholders and maintain high engineering/operational quality.',
    qualifications:
      '• Relevant industry experience matching listed skills.\n• Strong communication and ownership mindset.',
  })),
];

let seedPromise = null;

const createApiError = (status, message) => {
  const err = new Error(message);
  err.status = status;
  err.data = { success: false, message };
  return err;
};

export const isValidEmail = (raw) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(raw || '').trim());

export const normalizeIndianMobile = (raw) => {
  const cleaned = String(raw || '').replace(/[\s()-]/g, '');
  const withoutCountry = cleaned.startsWith('+91')
    ? cleaned.slice(3)
    : cleaned.length === 12 && cleaned.startsWith('91')
      ? cleaned.slice(2)
      : cleaned.length === 11 && cleaned.startsWith('0')
        ? cleaned.slice(1)
        : cleaned;
  return /^[6-9]\d{9}$/.test(withoutCountry) ? withoutCountry : null;
};

export const isValidIndianMobile = (raw) => Boolean(normalizeIndianMobile(raw));

export const OTP_WORKER_URL = (import.meta.env.VITE_OTP_WORKER_URL || 'http://localhost:8787').replace(
  /\/+$/,
  ''
);

const mapFirebaseAuthError = (err) => {
  const code = err?.code || '';
  const rawMessage = err?.message || 'Firebase authentication failed.';

  if (code === 'auth/email-already-in-use') {
    return createApiError(409, `[${code}] An account with this email address already exists.`);
  }
  if (code === 'auth/invalid-email') {
    return createApiError(400, `[${code}] Please enter a valid email address.`);
  }
  if (code === 'auth/weak-password') {
    return createApiError(400, `[${code}] Password must be at least 6 characters long.`);
  }
  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found'
  ) {
    return createApiError(401, `[${code}] Invalid email or password.`);
  }
  if (code === 'auth/too-many-requests') {
    return createApiError(429, `[${code}] ${rawMessage}`);
  }
  if (code === 'auth/operation-not-allowed') {
    return createApiError(
      400,
      `[${code}] Email/Password sign-in is disabled in Firebase Console. Enable it under Authentication > Sign-in method.`
    );
  }
  return createApiError(err?.status || 500, code ? `[${code}] ${rawMessage}` : rawMessage);
};

const postWorkerJson = async (workerPath, payload = {}, bearerToken = '') => {
  let res;
  try {
    res = await fetch(`${OTP_WORKER_URL}${workerPath}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(bearerToken ? { Authorization: `Bearer ${bearerToken}` } : {}),
      },
      body: JSON.stringify(payload),
    });
  } catch {
    throw createApiError(
      503,
      `Unable to reach the OTP backend service (${OTP_WORKER_URL}). Ensure the Cloudflare Worker is running.`
    );
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok || data?.success === false) {
    const err = createApiError(res.status || 500, data?.message || 'OTP request failed.');
    err.data = { ...data, success: false, message: data?.message || 'OTP request failed.' };
    throw err;
  }
  return data;
};

const callOtpWorker = async (workerPath, payload = {}) => {
  ensureConfigured();
  const fbUser = auth.currentUser;
  if (!fbUser) {
    throw createApiError(401, 'Please sign in or complete registration details first.');
  }

  const idToken = await fbUser.getIdToken();
  return postWorkerJson(workerPath, payload, idToken);
};

const reloadVerifiedFirebaseUser = async (data = {}) => {
  // Reload Firebase Auth profile and force-refresh the ID token so email_verified=true
  // is reflected immediately in Firebase Auth claims and Firestore Security Rules.
  const fbUser = auth.currentUser;
  await fbUser.reload();
  await fbUser.getIdToken(true);
  const refreshed = auth.currentUser;
  const tokenResult = refreshed ? await refreshed.getIdTokenResult() : null;

  if (!refreshed?.emailVerified || tokenResult?.claims?.email_verified !== true) {
    throw createApiError(
      500,
      'Verification status could not be confirmed on your Firebase ID token. Please try again.'
    );
  }

  return {
    verified: true,
    uid: refreshed.uid,
    email: refreshed.email,
    mobile: data?.mobile || null,
    mobileVerified: Boolean(data?.mobileVerified),
    verifiedAt: data?.verifiedAt || new Date().toISOString(),
  };
};

export const sendEmailVerificationOtp = async () => {
  ensureConfigured();
  const fbUser = auth.currentUser;
  if (!fbUser || !fbUser.email) {
    throw createApiError(401, 'Authenticated email session is required to request an OTP.');
  }
  return callOtpWorker('/api/otp/send', { email: fbUser.email });
};

export const verifyEmailVerificationOtp = async (otpCode) => {
  ensureConfigured();
  const fbUser = auth.currentUser;
  if (!fbUser || !fbUser.email) {
    throw createApiError(401, 'Authenticated email session is required to verify your OTP.');
  }
  const cleanOtp = String(otpCode || '').trim();
  if (!/^\d{6}$/.test(cleanOtp)) {
    throw createApiError(400, 'Please enter a valid 6-digit verification code.');
  }

  const data = await callOtpWorker('/api/otp/verify', {
    otp: cleanOtp,
    email: fbUser.email,
  });

  return reloadVerifiedFirebaseUser(data);
};

export const sendMobileVerificationOtp = async (mobile) => {
  ensureConfigured();
  const fbUser = auth.currentUser;
  if (!fbUser) {
    throw createApiError(401, 'Please complete registration details first.');
  }
  const normalizedMobile = normalizeIndianMobile(mobile);
  if (!normalizedMobile) {
    throw createApiError(400, 'Please enter a valid 10-digit Indian mobile number.');
  }
  return callOtpWorker('/api/otp/mobile/send', { mobile: normalizedMobile });
};

export const verifyMobileVerificationOtp = async (mobile, otpCode) => {
  ensureConfigured();
  const fbUser = auth.currentUser;
  if (!fbUser) {
    throw createApiError(401, 'Authenticated registration session is required to verify your OTP.');
  }
  const normalizedMobile = normalizeIndianMobile(mobile);
  if (!normalizedMobile) {
    throw createApiError(400, 'Please enter a valid 10-digit Indian mobile number.');
  }
  const cleanOtp = String(otpCode || '').trim();
  if (!/^\d{6}$/.test(cleanOtp)) {
    throw createApiError(400, 'Wrong OTP! Please enter a valid 6-digit verification code.');
  }

  const data = await callOtpWorker('/api/otp/mobile/verify', {
    mobile: normalizedMobile,
    otp: cleanOtp,
  });

  return reloadVerifiedFirebaseUser(data);
};

export const loginWithMobileAndPassword = async (mobile, password) => {
  ensureConfigured();
  const normalizedMobile = normalizeIndianMobile(mobile);
  if (!normalizedMobile) {
    throw createApiError(400, 'Please enter a valid 10-digit Indian mobile number.');
  }
  if (!password) {
    throw createApiError(400, 'Please enter your password.');
  }
  const data = await postWorkerJson('/api/auth/mobile-login', {
    mobile: normalizedMobile,
    password,
  });
  return data;
};

export const sendForgotPasswordMobileOtp = async (mobile) => {
  const normalizedMobile = normalizeIndianMobile(mobile);
  if (!normalizedMobile) {
    throw createApiError(400, 'Please enter a valid 10-digit Indian mobile number.');
  }
  return postWorkerJson('/api/otp/mobile/forgot-send', { mobile: normalizedMobile });
};

export const verifyForgotPasswordMobileOtp = async (mobile, otpCode) => {
  const normalizedMobile = normalizeIndianMobile(mobile);
  if (!normalizedMobile) {
    throw createApiError(400, 'Please enter a valid 10-digit Indian mobile number.');
  }
  const cleanOtp = String(otpCode || '').trim();
  if (!/^\d{6}$/.test(cleanOtp)) {
    throw createApiError(400, 'Wrong OTP! Please enter a valid 6-digit OTP code.');
  }
  return postWorkerJson('/api/otp/mobile/forgot-verify', {
    mobile: normalizedMobile,
    otp: cleanOtp,
  });
};

export const resetPasswordWithMobileToken = async ({ mobile, resetToken, newPassword }) => {
  const normalizedMobile = normalizeIndianMobile(mobile);
  if (!normalizedMobile) {
    throw createApiError(400, 'Please enter a valid 10-digit Indian mobile number.');
  }
  if (!newPassword || String(newPassword).length < 6) {
    throw createApiError(400, 'New password must be at least 6 characters long.');
  }
  return postWorkerJson('/api/otp/mobile/forgot-reset', {
    mobile: normalizedMobile,
    resetToken,
    newPassword,
  });
};

export const startEmailPasswordRegistration = async ({
  role,
  fullName,
  email,
  password,
  companyName,
  mobile,
  otpChannel = 'MOBILE',
}) => {
  ensureConfigured();
  if (!['SEEKER', 'EMPLOYER'].includes(role)) {
    throw createApiError(
      403,
      'Only Seeker and Job Poster accounts can register here. Admin access is restricted.'
    );
  }
  const cleanFullName = String(fullName || '').trim();
  const cleanEmail = String(email || '').trim().toLowerCase();
  const normalizedMobile = mobile ? normalizeIndianMobile(mobile) : null;

  if (!cleanFullName || !cleanEmail || !password) {
    throw createApiError(400, 'Full name, email address, and password are required.');
  }
  if (!isValidEmail(cleanEmail)) {
    throw createApiError(400, 'Please enter a valid email address.');
  }
  if (otpChannel === 'MOBILE' && !normalizedMobile) {
    throw createApiError(400, 'Please enter a valid 10-digit Indian mobile number.');
  }
  if (String(password).length < 6) {
    throw createApiError(400, 'Password must be at least 6 characters long.');
  }
  if (role === 'EMPLOYER' && !String(companyName || '').trim()) {
    throw createApiError(400, 'Company name is required for Job Poster registration.');
  }

  if (auth.currentUser) {
    await signOut(auth).catch(() => {});
  }

  let fbUser;
  try {
    const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
    fbUser = cred.user;
  } catch (createErr) {
    if (createErr?.code === 'auth/email-already-in-use') {
      let existingCred;
      try {
        existingCred = await signInWithEmailAndPassword(auth, cleanEmail, password);
      } catch {
        throw createApiError(
          409,
          'An account with this email address already exists. Please sign in instead.'
        );
      }
      await existingCred.user.reload().catch(() => {});
      if (existingCred.user.emailVerified) {
        await signOut(auth).catch(() => {});
        throw createApiError(409, 'This email is already registered and verified. Please sign in.');
      }
      fbUser = existingCred.user;
    } else {
      throw mapFirebaseAuthError(createErr);
    }
  }

  await updateProfile(fbUser, { displayName: cleanFullName }).catch(() => {});

  const otpRes =
    otpChannel === 'MOBILE'
      ? await sendMobileVerificationOtp(normalizedMobile)
      : await sendEmailVerificationOtp();

  return {
    otpSent: true,
    otpChannel,
    alreadyVerified: Boolean(otpRes.alreadyVerified),
    email: cleanEmail,
    mobile: normalizedMobile,
    resendAfterSeconds: otpRes.resendAfterSeconds || 60,
    expiresInSeconds: otpRes.expiresInSeconds || 300,
    message: otpRes.message,
  };
};

const sanitize = (value) => {
  if (value === undefined) return null;
  if (value === null || typeof value !== 'object') return value;
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(sanitize);
  const out = {};
  for (const [k, v] of Object.entries(value)) {
    if (v !== undefined) out[k] = sanitize(v);
  }
  return out;
};

const makeId = (prefix) => `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

const toIso = (val) => {
  if (!val) return new Date().toISOString();
  if (typeof val === 'string') return val;
  if (typeof val.toDate === 'function') return val.toDate().toISOString();
  return new Date(val).toISOString();
};

const waitForAuthUser = () =>
  new Promise((resolve) => {
    if (!auth) {
      resolve(null);
      return;
    }
    if (auth.currentUser) {
      resolve(auth.currentUser);
      return;
    }
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      unsub();
      resolve(fbUser);
    });
  });

const ensureConfigured = () => {
  if (!isFirebaseConfigured || !auth || !db) {
    throw createApiError(
      500,
      `Firebase is not configured. Please save client/.env.local with: ${missingFirebaseEnvVars.join(', ')}`
    );
  }
};

const seedCatalogIfEmpty = async () => {
  ensureConfigured();
  if (seedPromise) return seedPromise;

  seedPromise = (async () => {
    try {
      const catSnap = await getDocs(query(collection(db, 'categories'), limit(1)));
      if (!catSnap.empty) return;

      const batch = writeBatch(db);
      const nowIso = new Date().toISOString();

      DEFAULT_CATEGORIES.forEach((cat) => {
        batch.set(doc(db, 'categories', String(cat.id)), {
          ...cat,
          description: `${cat.name} opportunities`,
          createdAt: nowIso,
        });
      });

      DEFAULT_COMPANIES.forEach((comp) => {
        batch.set(doc(db, 'posters', String(comp.id)), {
          id: String(comp.id),
          userId: String(comp.id),
          companyName: comp.companyName,
          industry: comp.industry,
          city: comp.city,
          companySize: '500-1000 employees',
          businessEmail: comp.id === 1 ? 'careers@apextech.io' : 'talent@zenithhealth.org',
          businessPhone: comp.id === 1 ? '+91 80 4123 4567' : '+91 22 2654 7890',
          verificationStatus: 'APPROVED',
          creditsRemaining: 25,
          featuredCreditsRemaining: 5,
          createdAt: nowIso,
        });
      });

      INITIAL_JOBS.forEach((job) => {
        batch.set(doc(db, 'jobs', String(job.id)), {
          ...sanitize(job),
          id: String(job.id),
          categoryId: job.category?.id || 1,
          status: 'ACTIVE',
          isPaid: true,
          viewsCount: 120,
          salaryCurrency: 'INR',
          applicationMethod: 'PORTAL',
          deadline: new Date(Date.now() + 35 * 24 * 60 * 60 * 1000).toISOString(),
          screeningQuestions: [
            {
              id: `q_${job.id}_1`,
              question: 'How many years of relevant experience do you have?',
              questionType: 'text',
              isRequired: true,
            },
            {
              id: `q_${job.id}_2`,
              question: 'What is your current notice period?',
              questionType: 'text',
              isRequired: true,
            },
          ],
          createdAt: nowIso,
          updatedAt: nowIso,
        });
      });

      DEFAULT_PLANS.forEach((plan) => {
        batch.set(doc(db, 'plans', String(plan.id)), {
          ...plan,
          isActive: true,
        });
      });

      DEFAULT_SLIDES.forEach((slide, idx) => {
        batch.set(doc(db, 'cms', `slide_${idx + 1}`), {
          id: idx + 1,
          ...slide,
          orderIndex: idx + 1,
          isActive: true,
          docType: 'carousel_slide',
        });
      });

      batch.set(doc(db, 'cms', 'promo_video'), {
        title: 'Discover the Future of Intelligent Recruitment',
        description:
          'Watch how NextHire bridges ambitious professionals and top enterprises with verified credentials and seamless collaboration.',
        videoUrl: 'builtin://nexthire-overview',
        posterUrl:
          'https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?auto=format&fit=crop&w=1200&q=80',
        durationText: '1:00 min',
        docType: 'promo_video',
      });

      await batch.commit();
    } catch (err) {
      // Allow public pages to fall back cleanly if Firestore rules require auth for writes
      console.warn('[Firebase Catalog Seed] Skipped:', err?.code || err?.message);
    }
  })().finally(() => {
    seedPromise = null;
  });

  return seedPromise;
};

const getAllDocs = async (collectionName) => {
  const snap = await getDocs(collection(db, collectionName));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
};

const normalizePlanRecord = (p) => {
  let parsedFeatures = p.features;
  if (typeof p.features === 'string') {
    try {
      parsedFeatures = JSON.parse(p.features);
    } catch {
      parsedFeatures = p.features
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);
    }
  }
  const fallbackEmployees =
    p.code === 'STARTER' ? 3 : p.code === 'BASIC' ? 10 : p.code === 'STANDARD' ? 30 : 100;
  const cleanFeatures = (Array.isArray(parsedFeatures) ? parsedFeatures : []).filter(
    (line) => !/days?\s*(plan|listing)?\s*validity/i.test(String(line || ''))
  );
  return {
    ...p,
    price: Number(p.price) || 0,
    jobPostingLimit: Number(p.jobPostingLimit) || 1,
    employeeLimit: Number(p.employeeLimit ?? fallbackEmployees) || 0,
    validityDays: Number(p.validityDays) || 30,
    featuredJobs: Number(p.featuredJobs) || 0,
    isActive: p.isActive !== false,
    features: cleanFeatures,
  };
};

const getNormalizedPlans = async () => {
  await seedCatalogIfEmpty();
  const rawPlans = await getAllDocs('plans');
  if (rawPlans.length === 0) {
    return DEFAULT_PLANS.map(normalizePlanRecord).sort((a, b) => a.price - b.price);
  }

  const migrated = await Promise.all(
    rawPlans.map(async (plan) => {
      const isLegacyFreeTrial =
        String(plan.code || '').toUpperCase() === 'FREE' ||
        String(plan.name || '').trim().toLowerCase() === 'free trial';
      if (isLegacyFreeTrial) {
        const replacement = { ...DEFAULT_PLANS[0], id: plan.id };
        await setDoc(doc(db, 'plans', String(plan.id)), sanitize(replacement)).catch(() => {});
        return replacement;
      }
      return plan;
    })
  );

  return migrated.map(normalizePlanRecord).sort((a, b) => a.price - b.price);
};

export const subscribeToPlans = ({ includeInactive = false } = {}, onPlans) => {
  if (!db || typeof onPlans !== 'function') return () => {};
  getNormalizedPlans().catch(() => {});
  return onSnapshot(
    collection(db, 'plans'),
    (snapshot) => {
      const raw = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
      const source = raw.length > 0 ? raw : DEFAULT_PLANS;
      const list = source
        .filter((p) => {
          const isLegacyFree =
            String(p.code || '').toUpperCase() === 'FREE' ||
            String(p.name || '').trim().toLowerCase() === 'free trial';
          return !isLegacyFree;
        })
        .map(normalizePlanRecord)
        .filter((p) => (includeInactive ? true : p.isActive !== false))
        .sort((a, b) => a.price - b.price);
      onPlans(list);
    },
    (err) => {
      console.warn('[Plans Realtime] Listener warning:', err?.message);
    }
  );
};

export const subscribeToPosterSubscription = (employerId, onStats) => {
  if (!db || !employerId || typeof onStats !== 'function') return () => {};
  return onSnapshot(
    doc(db, 'posters', String(employerId)),
    (snap) => {
      if (!snap.exists()) return;
      const profile = snap.data();
      const hasActive = Boolean(profile.hasActiveSubscription);
      onStats({
        hasActiveSubscription: hasActive,
        planName: hasActive ? profile.subscriptionPlan || 'Active Plan' : 'No Active Plan',
        creditsRemaining: hasActive ? (profile.creditsRemaining ?? 0) : 0,
        featuredCreditsRemaining: hasActive ? (profile.featuredCreditsRemaining ?? 0) : 0,
        employeeLimit: hasActive ? (profile.employeeLimit ?? 3) : 0,
        expiresAt: hasActive ? profile.subscriptionExpiresAt || null : null,
      });
    },
    () => {}
  );
};

const getAllUsersForAdmin = async () => {
  try {
    return await getAllDocs('users');
  } catch (err) {
    const errCode = String(err?.code || '').toLowerCase();
    const errMsg = String(err?.message || '');
    if (!errCode.includes('permission-denied') && !/missing or insufficient permissions/i.test(errMsg)) {
      throw err;
    }
    const [admins, posters, seekers] = await Promise.all([
      getAllDocs('admins').catch(() => []),
      getAllDocs('posters').catch(() => []),
      getAllDocs('seekers').catch(() => []),
    ]);
    const byId = new Map();
    seekers.forEach((s) =>
      byId.set(String(s.id), {
        id: s.id,
        uid: s.userId || s.id,
        fullName: s.fullName || 'Seeker',
        email: s.email || '',
        phone: s.phone || null,
        role: 'SEEKER',
        isActive: s.isActive ?? true,
        isVerified: true,
        createdAt: s.createdAt,
      })
    );
    posters.forEach((p) => {
      if (!p.email && !p.businessEmail && !p.userId) return;
      byId.set(String(p.id), {
        id: p.id,
        uid: p.userId || p.id,
        fullName: p.fullName || p.companyName || 'Employer',
        email: p.email || p.businessEmail || '',
        phone: p.phone || p.businessPhone || null,
        role: 'EMPLOYER',
        isActive: p.isActive ?? true,
        isVerified: true,
        createdAt: p.createdAt,
      });
    });
    admins.forEach((a) =>
      byId.set(String(a.id), {
        id: a.id,
        uid: a.uid || a.id,
        fullName: a.fullName || 'Platform Administrator',
        email: a.email || '',
        phone: a.phone || null,
        role: 'ADMIN',
        isActive: a.isActive ?? true,
        isVerified: true,
        createdAt: a.createdAt,
      })
    );
    return Array.from(byId.values());
  }
};

const buildFullUser = async (fbUser, userRecord) => {
  const uid = fbUser.uid;
  const canonicalId = userRecord.profileId || uid;
  const fullUser = {
    id: canonicalId,
    uid,
    email: userRecord.email || fbUser.email,
    fullName: userRecord.fullName || fbUser.displayName || 'User',
    phone: userRecord.phone || fbUser.phoneNumber || null,
    role: userRecord.role,
    isVerified: userRecord.isVerified ?? true,
    emailVerified: userRecord.emailVerified ?? fbUser.emailVerified ?? false,
    mobileVerified: userRecord.mobileVerified ?? Boolean(fbUser.phoneNumber),
    emailVerifiedAt: userRecord.emailVerifiedAt || null,
    mobileVerifiedAt: userRecord.mobileVerifiedAt || null,
    isActive: userRecord.isActive ?? true,
    avatar: userRecord.avatar || null,
    createdAt: toIso(userRecord.createdAt),
    seekerProfile: null,
    employerProfile: null,
  };

  if (fullUser.role === 'SEEKER') {
    const seekerSnap = await getDoc(doc(db, 'seekers', canonicalId));
    if (seekerSnap.exists()) {
      fullUser.seekerProfile = { id: canonicalId, userId: canonicalId, ...seekerSnap.data() };
    }
  } else if (fullUser.role === 'EMPLOYER') {
    const posterSnap = await getDoc(doc(db, 'posters', canonicalId));
    if (posterSnap.exists()) {
      const posterData = posterSnap.data();
      const hasActive = Boolean(posterData.hasActiveSubscription);
      const activeCredits = hasActive ? (posterData.creditsRemaining ?? 0) : 0;
      const activeFeaturedCredits = hasActive ? (posterData.featuredCreditsRemaining ?? 0) : 0;
      fullUser.employerProfile = {
        id: canonicalId,
        userId: canonicalId,
        ...posterData,
        hasActiveSubscription: hasActive,
        creditsRemaining: activeCredits,
        featuredCreditsRemaining: activeFeaturedCredits,
        subscriptionPlan: hasActive ? posterData.subscriptionPlan || 'Active Plan' : null,
        subscriptions: hasActive
          ? [
            {
              id: `sub_${uid}`,
              creditsRemaining: activeCredits,
              featuredCreditsRemaining: activeFeaturedCredits,
              endDate:
                posterData.subscriptionExpiresAt ||
                new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
              isActive: true,
              plan: {
                name: posterData.subscriptionPlan || 'Active Plan',
                code: posterData.subscriptionPlanCode || 'PLAN',
              },
            },
          ]
          : [],
      };
    }
  }

  return fullUser;
};

const requireCurrentUser = async (requiredRole = null) => {
  ensureConfigured();
  const fbUser = await waitForAuthUser();
  if (!fbUser) {
    throw createApiError(401, 'Authentication required. Please sign in to continue.');
  }
  await fbUser.reload().catch(() => {});
  const tokenResult = await fbUser.getIdTokenResult().catch(() => null);

  let userSnap = await getDoc(doc(db, 'users', fbUser.uid)).catch(() => null);
  if (!userSnap || !userSnap.exists()) {
    const adminSnap = await getDoc(doc(db, 'admins', fbUser.uid)).catch(() => null);
    if (adminSnap && adminSnap.exists()) {
      const adminRecord = { ...adminSnap.data(), id: fbUser.uid, uid: fbUser.uid, role: 'ADMIN' };
      await setDoc(doc(db, 'users', fbUser.uid), adminRecord, { merge: true }).catch(() => {});
      userSnap = await getDoc(doc(db, 'users', fbUser.uid));
    }
  }
  if (!userSnap || !userSnap.exists()) {
    throw createApiError(401, 'Account profile not found. Please sign in again.');
  }
  const userData = userSnap.data();
  if (userData.isActive === false) {
    throw createApiError(403, 'Your account has been suspended.');
  }
  if (
    userData.role !== 'ADMIN' &&
    (!fbUser.emailVerified || tokenResult?.claims?.email_verified !== true)
  ) {
    throw createApiError(
      403,
      'Email verification required. Please verify your email with the 6-digit OTP before accessing protected features.'
    );
  }
  if (requiredRole && userData.role !== requiredRole) {
    throw createApiError(403, `Forbidden: Access restricted to ${requiredRole} accounts.`);
  }
  return buildFullUser(fbUser, userData);
};

const computeSeekerCompletion = (profile) => {
  let score = 20;
  if (profile.headline) score += 15;
  if (profile.bio) score += 10;
  if (profile.location) score += 10;
  if (profile.resumeUrl) score += 20;
  if (Array.isArray(profile.skills) && profile.skills.length > 0) score += 10;
  if (Array.isArray(profile.educations) && profile.educations.length > 0) score += 10;
  if (Array.isArray(profile.experiences) && profile.experiences.length > 0) score += 5;
  return Math.min(100, score);
};

const parseBody = (rawBody) => {
  if (!rawBody) return {};
  if (rawBody instanceof FormData) return rawBody;
  if (typeof rawBody === 'string') {
    try {
      return JSON.parse(rawBody);
    } catch {
      return {};
    }
  }
  return rawBody;
};

const fileToDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Failed to read file.'));
    reader.readAsDataURL(file);
  });

export async function handleFirebaseRequest(endpoint, options = {}) {
  try {
    return await executeFirebaseRequest(endpoint, options);
  } catch (err) {
    const errCode = String(err?.code || '').toLowerCase();
    const errMsg = String(err?.message || '');
    if (errCode.includes('permission-denied') || /missing or insufficient permissions/i.test(errMsg)) {
      throw createApiError(
        403,
        'Firestore permission denied. Please publish the rules from firestore.rules in Firebase Console -> Firestore Database -> Rules.'
      );
    }
    if (errCode.includes('unavailable')) {
      throw createApiError(503, 'Unable to reach Firebase. Please check your internet connection.');
    }
    if (err && !err.data) {
      err.data = { success: false, message: errMsg || 'Request failed.' };
    }
    throw err;
  }
}

async function executeFirebaseRequest(endpoint, options = {}) {
  ensureConfigured();

  const method = (options.method || 'GET').toUpperCase();
  const [path, queryString = ''] = endpoint.split('?');
  const params = new URLSearchParams(queryString);
  const body = parseBody(options.body);

  // ================== AUTH ==================
  if (method === 'POST' && path === '/auth/register') {
    const {
      role,
      fullName,
      email,
      mobile,
      phone,
      mobileVerified,
      companyName,
      industry,
      companySize,
    } = body;

    if (!['SEEKER', 'EMPLOYER'].includes(role)) {
      throw createApiError(
        403,
        'Only Seeker and Job Poster accounts can register here. Admin access is restricted.'
      );
    }

    const cleanFullName = String(fullName || '').trim();
    const cleanEmail = String(email || '').trim().toLowerCase();
    const normalizedMobile = normalizeIndianMobile(mobile || phone);

    if (!cleanFullName || !cleanEmail) {
      throw createApiError(400, 'Full name and email address are required.');
    }
    if (!isValidEmail(cleanEmail)) {
      throw createApiError(400, 'Please enter a valid email address.');
    }
    if (role === 'EMPLOYER' && !String(companyName || '').trim()) {
      throw createApiError(400, 'Company name is required for Job Poster registration.');
    }

    const fbUser = auth.currentUser;
    if (!fbUser || !fbUser.email || fbUser.email.toLowerCase() !== cleanEmail) {
      throw createApiError(401, 'Authenticated Firebase registration session not found. Please start again.');
    }

    await fbUser.reload();
    await fbUser.getIdToken(true);
    const tokenResult = await fbUser.getIdTokenResult();

    if (!fbUser.emailVerified || tokenResult?.claims?.email_verified !== true) {
      throw createApiError(
        403,
        'Account verification is incomplete. Please verify your 6-digit OTP.'
      );
    }

    const existingUserSnap = await getDoc(doc(db, 'users', fbUser.uid)).catch(() => null);
    if (existingUserSnap && existingUserSnap.exists()) {
      if (existingUserSnap.data().role === 'ADMIN') {
        await signOut(auth);
        throw createApiError(403, 'Admin accounts cannot register through this page.');
      }
      await signOut(auth);
      throw createApiError(409, 'This email is already registered. Please sign in instead.');
    }

    await updateProfile(fbUser, { displayName: cleanFullName }).catch(() => {});

    const nowIso = new Date().toISOString();
    const isMobileVerified = Boolean(mobileVerified && normalizedMobile);

    const userPayload = {
      id: fbUser.uid,
      uid: fbUser.uid,
      profileId: fbUser.uid,
      email: cleanEmail,
      phone: normalizedMobile || '',
      mobile: normalizedMobile || '',
      fullName: cleanFullName,
      role,
      isVerified: true,
      emailVerified: true,
      emailVerifiedAt: nowIso,
      mobileVerified: isMobileVerified,
      mobileVerifiedAt: isMobileVerified ? nowIso : null,
      requireEmailVerification: true,
      isActive: true,
      authProvider: 'FIREBASE_EMAIL_PASSWORD',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    await setDoc(doc(db, 'users', fbUser.uid), userPayload, { merge: true });

    if (role === 'SEEKER') {
      await setDoc(
        doc(db, 'seekers', fbUser.uid),
        {
          id: fbUser.uid,
          userId: fbUser.uid,
          fullName: userPayload.fullName,
          email: userPayload.email,
          phone: userPayload.phone,
          mobile: userPayload.mobile,
          mobileVerified: isMobileVerified,
          emailVerified: true,
          emailVerifiedAt: nowIso,
          headline: '',
          bio: '',
          location: '',
          resumeUrl: '',
          resumeFileName: '',
          portfolioUrl: '',
          preferredCategory: '',
          preferredLocation: '',
          expectedSalary: null,
          employmentPreference: '',
          experienceYears: 0,
          profileCompletion: 25,
          educations: [],
          experiences: [],
          skills: [],
          createdAt: nowIso,
          updatedAt: nowIso,
        },
        { merge: true }
      );
    } else if (role === 'EMPLOYER') {
      await setDoc(
        doc(db, 'posters', fbUser.uid),
        {
          id: fbUser.uid,
          userId: fbUser.uid,
          fullName: userPayload.fullName,
          email: userPayload.email,
          emailVerified: true,
          emailVerifiedAt: nowIso,
          companyName: companyName.trim(),
          businessEmail: userPayload.email,
          phone: userPayload.phone,
          mobile: userPayload.mobile,
          mobileVerified: isMobileVerified,
          industry: industry || 'Technology & Engineering',
          companySize: companySize || '11-50 employees',
          city: '',
          address: '',
          website: '',
          description: '',
          verificationStatus: 'APPROVED',
          hasActiveSubscription: false,
          creditsRemaining: 0,
          featuredCreditsRemaining: 0,
          subscriptionPlan: null,
          subscriptionExpiresAt: null,
          createdAt: nowIso,
          updatedAt: nowIso,
        },
        { merge: true }
      );
    }

    const notifId = makeId('notif');
    await setDoc(doc(db, 'notifications', notifId), {
      id: notifId,
      userId: fbUser.uid,
      title: 'Welcome to NextHire!',
      message: `Welcome ${userPayload.fullName}! Your ${role === 'EMPLOYER' ? 'Job Poster' : 'Seeker'} account is verified and active.`,
      type: 'SYSTEM',
      link: role === 'EMPLOYER' ? '/employer' : '/seeker',
      isRead: false,
      createdAt: nowIso,
    }).catch(() => {});

    const token = await fbUser.getIdToken();
    const fullUser = await buildFullUser(fbUser, userPayload);
    return {
      success: true,
      message: 'Account verified and registered successfully!',
      token,
      user: fullUser,
    };
  }

  if (method === 'POST' && path === '/auth/login') {
    const { email, password, expectedRole } = body;
    if (!email || !password) {
      throw createApiError(400, 'Email and password are required.');
    }

    let cred;
    try {
      cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      throw mapFirebaseAuthError(err);
    }

    const fbUser = cred.user;
    await fbUser.reload().catch(() => {});
    await fbUser.getIdToken(true).catch(() => {});
    const tokenResult = await fbUser.getIdTokenResult().catch(() => null);
    const normalizedEmail = email.toLowerCase().trim();
    const userRef = doc(db, 'users', fbUser.uid);

    if (expectedRole === 'ADMIN') {
      const configuredAdminEmail = import.meta.env.VITE_ADMIN_EMAIL
        ? String(import.meta.env.VITE_ADMIN_EMAIL).toLowerCase().trim()
        : null;

      if (configuredAdminEmail && configuredAdminEmail !== normalizedEmail) {
        await signOut(auth);
        throw createApiError(
          403,
          'Access denied. Only the configured Admin email & password can log into the Admin Panel.'
        );
      }

      const userSnap = await getDoc(userRef).catch(() => null);
      if (userSnap && userSnap.exists() && userSnap.data().role !== 'ADMIN') {
        await signOut(auth);
        throw createApiError(
          403,
          'Access denied. Seeker or Job Poster accounts cannot access the Admin Panel.'
        );
      }

      const adminRef = doc(db, 'admins', fbUser.uid);
      const adminSnap = await getDoc(adminRef).catch(() => null);
      const isAlreadyAdmin =
        (adminSnap && adminSnap.exists()) || (userSnap && userSnap.exists() && userSnap.data().role === 'ADMIN');

      if (!isAlreadyAdmin) {
        await signOut(auth);
        throw createApiError(
          403,
          `Admin privileges cannot be self-assigned. Provision UID ${fbUser.uid} inside Firestore "admins" collection via Firebase Console.`
        );
      }

      const nowIso = new Date().toISOString();
      const existingData = userSnap && userSnap.exists() ? userSnap.data() : (adminSnap?.data() || {});
      const adminData = {
        id: fbUser.uid,
        uid: fbUser.uid,
        email: normalizedEmail,
        fullName: existingData.fullName || fbUser.displayName || 'Platform Administrator',
        role: 'ADMIN',
        isVerified: true,
        isActive: existingData.isActive ?? true,
        authProvider: 'FIREBASE_AUTH',
        createdAt: existingData.createdAt || nowIso,
        updatedAt: nowIso,
        lastLoginAt: nowIso,
      };
      await setDoc(userRef, adminData, { merge: true }).catch(() => {});
      await setDoc(adminRef, adminData, { merge: true }).catch(() => {});

      const freshAdminSnap = await getDoc(userRef).catch(() => null);
      const finalAdminData = freshAdminSnap && freshAdminSnap.exists() ? freshAdminSnap.data() : adminData;
      const token = await fbUser.getIdToken();
      const fullUser = await buildFullUser(fbUser, finalAdminData);
      return {
        success: true,
        message: 'Logged in successfully!',
        token,
        user: fullUser,
      };
    }

    // Seeker / Poster login: enforce verified Firebase Auth claim before Firestore reads or dashboard access
    if (!fbUser.emailVerified || tokenResult?.claims?.email_verified !== true) {
      const err = createApiError(
        403,
        'Your email address is not verified yet. Enter the 6-digit OTP code sent to your email.'
      );
      err.data.code = 'EMAIL_OTP_REQUIRED';
      err.data.email = fbUser.email || normalizedEmail;
      throw err;
    }

    const userSnap = await getDoc(userRef);
    if (!userSnap.exists()) {
      await signOut(auth);
      throw createApiError(
        403,
        'Account profile incomplete. Please finish registration on the Create Account page with this email and password.'
      );
    }

    const userData = userSnap.data();
    if (userData.role === 'ADMIN') {
      await signOut(auth);
      throw createApiError(403, 'Admin accounts must sign in through the Admin tab.');
    }
    if (userData.isActive === false) {
      await signOut(auth);
      throw createApiError(403, 'Your account has been deactivated or suspended.');
    }

    const nowIso = new Date().toISOString();
    await updateDoc(userRef, {
      lastLoginAt: nowIso,
      emailVerified: true,
      emailVerifiedAt: userData.emailVerifiedAt || nowIso,
    }).catch(() => {});

    const existingPhone = normalizeIndianMobile(userData.mobile || userData.phone);
    if (existingPhone) {
      callOtpWorker('/api/auth/mobile-link', { mobile: existingPhone }).catch(() => {});
    }

    const refreshedSnap = await getDoc(userRef);
    const refreshedData = refreshedSnap.exists() ? refreshedSnap.data() : userData;

    const token = await fbUser.getIdToken();
    const fullUser = await buildFullUser(fbUser, refreshedData);
    return {
      success: true,
      message: 'Logged in successfully!',
      token,
      user: fullUser,
    };
  }

  if (method === 'POST' && path === '/auth/complete-otp-login') {
    const fbUser = auth.currentUser;
    if (!fbUser || !fbUser.email) {
      throw createApiError(401, 'Please sign in with your email and password first.');
    }

    await fbUser.reload();
    await fbUser.getIdToken(true);
    const tokenResult = await fbUser.getIdTokenResult();

    if (!fbUser.emailVerified || tokenResult?.claims?.email_verified !== true) {
      throw createApiError(
        403,
        'Email verification is still incomplete. Enter your 6-digit OTP to continue.'
      );
    }

    const userRef = doc(db, 'users', fbUser.uid);
    const userSnap = await getDoc(userRef);
    if (!userSnap.exists()) {
      await signOut(auth);
      throw createApiError(
        403,
        'Account profile incomplete. Please complete registration on the Create Account page.'
      );
    }

    const userData = userSnap.data();
    if (userData.role === 'ADMIN') {
      await signOut(auth);
      throw createApiError(403, 'Admin accounts must sign in through the Admin Panel tab.');
    }
    if (userData.isActive === false) {
      await signOut(auth);
      throw createApiError(403, 'Your account has been deactivated or suspended.');
    }

    const nowIso = new Date().toISOString();
    await updateDoc(userRef, {
      lastLoginAt: nowIso,
      emailVerified: true,
      emailVerifiedAt: userData.emailVerifiedAt || nowIso,
    }).catch(() => {});

    const existingPhone = normalizeIndianMobile(userData.mobile || userData.phone);
    if (existingPhone) {
      callOtpWorker('/api/auth/mobile-link', { mobile: existingPhone }).catch(() => {});
    }

    const canonicalId = userData.profileId || fbUser.uid;
    const profileCol = userData.role === 'EMPLOYER' ? 'posters' : 'seekers';
    await updateDoc(doc(db, profileCol, canonicalId), {
      emailVerified: true,
      emailVerifiedAt: userData.emailVerifiedAt || nowIso,
      updatedAt: nowIso,
    }).catch(() => {});

    const refreshedSnap = await getDoc(userRef);
    const refreshedData = refreshedSnap.exists() ? refreshedSnap.data() : userData;

    const token = await fbUser.getIdToken();
    const fullUser = await buildFullUser(fbUser, refreshedData);
    return {
      success: true,
      message: 'Email verified and signed in successfully!',
      token,
      user: fullUser,
    };
  }

  if (method === 'POST' && path === '/auth/logout') {
    await signOut(auth);
    return { success: true, message: 'Logged out successfully.' };
  }

  if (method === 'GET' && path === '/auth/me') {
    const user = await requireCurrentUser();
    const notifs = await getDocs(
      query(collection(db, 'notifications'), where('userId', '==', user.id))
    ).catch(() => ({ docs: [] }));
    const unreadNotificationsCount = notifs.docs.filter((d) => !d.data().isRead).length;
    return { success: true, user, unreadNotificationsCount };
  }

  if (method === 'PUT' && path === '/auth/update-password') {
    const { currentPassword, newPassword } = body;
    const fbUser = auth.currentUser;
    if (!fbUser || !fbUser.email) throw createApiError(401, 'Authentication required.');
    const cred = EmailAuthProvider.credential(fbUser.email, currentPassword);
    await reauthenticateWithCredential(fbUser, cred);
    await fbUpdatePassword(fbUser, newPassword);
    return { success: true, message: 'Password updated successfully.' };
  }

  // ================== PUBLIC JOBS & HOMEPAGE ==================
  if (path.startsWith('/jobs/')) {
    await seedCatalogIfEmpty();
  }

  if (method === 'GET' && path === '/jobs/homepage') {
    const [allJobs, posters, cmsDocs] = await Promise.all([
      getAllDocs('jobs'),
      getAllDocs('posters'),
      getAllDocs('cms'),
    ]);

    const activeJobs = allJobs.filter((j) => j.status === 'ACTIVE');

    const slides = cmsDocs
      .filter((d) => d.docType === 'carousel_slide' && d.isActive !== false)
      .sort((a, b) => (a.orderIndex || 0) - (b.orderIndex || 0));

    const promoVideo = cmsDocs.find((d) => d.id === 'promo_video') || {
      title: 'Discover the Future of Intelligent Recruitment',
      description:
        'Watch how NextHire unites ambitious professionals and forward-thinking enterprises.',
      videoUrl: 'builtin://nexthire-overview',
      posterUrl:
        'https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?auto=format&fit=crop&w=1200&q=80',
      durationText: '1:00 min',
    };

    const jobCountByEmployer = activeJobs.reduce((acc, j) => {
      const key = String(j.employerId || j.companyName);
      acc[key] = (acc[key] || 0) + 1;
      return acc;
    }, {});

    const featuredCompanies = posters
      .map((p) => ({
        ...p,
        _count: {
          jobs: jobCountByEmployer[String(p.id)] || jobCountByEmployer[p.companyName] || 0,
        },
      }))
      .filter((p) => p.verificationStatus === 'APPROVED' || p._count.jobs > 0)
      .slice(0, 12);

    return {
      success: true,
      slides: slides.length > 0 ? slides : DEFAULT_SLIDES,
      promoVideo,
      featuredJobs: [],
      featuredCompanies,
    };
  }

  if (method === 'GET' && path === '/jobs/categories') {
    const [categories, allJobs] = await Promise.all([
      getAllDocs('categories'),
      getAllDocs('jobs'),
    ]);
    const activeJobs = allJobs.filter((j) => j.status === 'ACTIVE');
    const data = categories.map((c) => ({
      ...c,
      jobCount: activeJobs.filter(
        (j) =>
          String(j.categoryId) === String(c.id) ||
          j.category?.slug === c.slug ||
          j.category?.name === c.name
      ).length,
    }));
    return { success: true, data };
  }

  if (method === 'GET' && path === '/jobs/stats') {
    const [jobs, posters, seekers, apps] = await Promise.all([
      getAllDocs('jobs'),
      getAllDocs('posters'),
      getAllDocs('seekers'),
      getAllDocs('applications'),
    ]);
    return {
      success: true,
      stats: {
        activeJobs: jobs.filter((j) => j.status === 'ACTIVE').length,
        verifiedCompanies: posters.filter((p) => p.verificationStatus === 'APPROVED').length,
        registeredCandidates: seekers.length,
        applicationsProcessed: apps.length,
      },
    };
  }

  if (method === 'GET' && path === '/jobs/search') {
    const fbUser = await waitForAuthUser();
    if (!fbUser) {
      return {
        success: true,
        requiresAuth: true,
        data: [],
        pagination: { total: 0, page: 1, limit: 9, totalPages: 1 },
      };
    }

    const allJobs = await getAllDocs('jobs');
    const q = (params.get('q') || '').toLowerCase().trim();
    const category = params.get('category') || '';
    const location = (params.get('location') || '').toLowerCase().trim();
    const workplaceType = (params.get('workplaceType') || '').toUpperCase();
    const employmentType = (params.get('employmentType') || '').toUpperCase();
    const salaryMin = parseInt(params.get('salaryMin') || '0', 10) || 0;
    const featured = params.get('featured') === 'true';
    const sortBy = params.get('sortBy') || 'latest';
    const page = parseInt(params.get('page') || '1', 10) || 1;
    const limitNum = parseInt(params.get('limit') || '9', 10) || 9;

    const savedDocs = await getDocs(
      query(collection(db, 'savedJobs'), where('seekerId', '==', fbUser.uid))
    ).catch(() => ({ docs: [] }));
    const savedIds = new Set(savedDocs.docs.map((d) => String(d.data().jobId)));

    let filtered = allJobs.filter((j) => {
      if (j.status !== 'ACTIVE') return false;
      if (q) {
        const hay = `${j.title} ${j.description || ''} ${j.companyName || ''} ${(j.skills || [])
          .map((s) => s.name || s)
          .join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (category && String(j.categoryId) !== category && j.category?.slug !== category) {
        return false;
      }
      if (location && !(j.location || '').toLowerCase().includes(location)) return false;
      if (workplaceType && j.workplaceType !== workplaceType) return false;
      if (employmentType && j.employmentType !== employmentType) return false;
      if (salaryMin && (j.maxSalary || 0) < salaryMin) return false;
      if (featured && !j.isFeatured) return false;
      return true;
    });

    if (sortBy === 'salary_high') {
      filtered.sort((a, b) => (b.maxSalary || 0) - (a.maxSalary || 0));
    } else if (sortBy === 'salary_low') {
      filtered.sort((a, b) => (a.minSalary || 0) - (b.minSalary || 0));
    } else if (sortBy === 'oldest') {
      filtered.sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0));
    } else {
      filtered.sort((a, b) => {
        if (Boolean(b.isFeatured) !== Boolean(a.isFeatured)) return b.isFeatured ? 1 : -1;
        return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
      });
    }

    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / limitNum));
    const start = (page - 1) * limitNum;
    const paged = filtered.slice(start, start + limitNum).map((j) => ({
      ...j,
      isSaved: savedIds.has(String(j.id)),
    }));

    return {
      success: true,
      data: paged,
      pagination: { total, page, limit: limitNum, totalPages },
    };
  }

  if (method === 'GET' && /^\/jobs\/[^/]+$/.test(path)) {
    const jobId = path.split('/')[2];
    const fbUser = await waitForAuthUser();
    if (!fbUser) {
      return {
        success: true,
        requiresAuth: true,
        data: null,
        job: null,
        similarJobs: [],
      };
    }

    const [jobSnap, allJobs] = await Promise.all([
      getDoc(doc(db, 'jobs', String(jobId))),
      getAllDocs('jobs'),
    ]);
    if (!jobSnap.exists()) throw createApiError(404, 'Job listing not found.');
    const job = { id: jobSnap.id, ...jobSnap.data() };

    let posterData = job.employer || {};
    if (job.employerId) {
      const posterSnap = await getDoc(doc(db, 'posters', String(job.employerId))).catch(() => null);
      if (posterSnap && posterSnap.exists()) {
        posterData = { ...posterData, ...posterSnap.data() };
      }
    }

    let hasApplied = false;
    let applicationStatus = null;
    let isSaved = false;
    if (fbUser) {
      const [apps, savedSnap] = await Promise.all([
        getDocs(
          query(
            collection(db, 'applications'),
            where('seekerId', '==', fbUser.uid),
            where('jobId', '==', String(jobId))
          )
        ).catch(() => ({ empty: true, docs: [] })),
        getDoc(doc(db, 'savedJobs', `${fbUser.uid}_${jobId}`)).catch(() => null),
      ]);
      hasApplied = !apps.empty;
      applicationStatus = !apps.empty ? apps.docs[0].data().status || 'APPLIED' : null;
      isSaved = Boolean(savedSnap && savedSnap.exists());
    }

    const enrichedJob = {
      ...job,
      employer: posterData,
      viewsCount: job.viewsCount || 0,
      hasApplied,
      applicationStatus,
      isSaved,
    };

    const similarJobs = allJobs
      .filter((j) => j.status === 'ACTIVE' && String(j.id) !== String(job.id))
      .sort((a, b) => {
        const aSameCat = String(a.categoryId) === String(job.categoryId) ? 1 : 0;
        const bSameCat = String(b.categoryId) === String(job.categoryId) ? 1 : 0;
        return bSameCat - aSameCat;
      })
      .slice(0, 4);

    return {
      success: true,
      data: enrichedJob,
      job: enrichedJob,
      similarJobs,
    };
  }

  if (method === 'POST' && /^\/jobs\/[^/]+\/report$/.test(path)) {
    const jobId = path.split('/')[2];
    const id = makeId('report');
    const report = {
      id,
      jobId: String(jobId),
      reportedByUserId: auth.currentUser?.uid || 'guest',
      reason: body.reason || 'Other',
      details: body.details || '',
      status: 'PENDING',
      createdAt: new Date().toISOString(),
    };
    await setDoc(doc(db, 'reports', id), report);
    return { success: true, message: 'Report submitted for admin review.', report };
  }

  // ================== UPLOADS ==================
  if (method === 'POST' && (path === '/upload/resume' || path === '/upload/logo')) {
    const user = await requireCurrentUser();
    const formData = body instanceof FormData ? body : null;
    const fieldName = path === '/upload/resume' ? 'resume' : 'logo';
    const file = formData ? formData.get(fieldName) : null;
    if (!file) throw createApiError(400, 'Please select a file to upload.');

    const fileUrl =
      file.size <= 450 * 1024
        ? await fileToDataUrl(file)
        : `uploaded://${encodeURIComponent(file.name)}`;

    if (path === '/upload/resume' && user.role === 'SEEKER') {
      const seekerSnap = await getDoc(doc(db, 'seekers', user.id));
      const prev = seekerSnap.exists() ? seekerSnap.data() : {};
      const next = { ...prev, resumeUrl: fileUrl, resumeFileName: file.name };
      next.profileCompletion = computeSeekerCompletion(next);
      await setDoc(doc(db, 'seekers', user.id), next, { merge: true });
    } else if (path === '/upload/logo' && user.role === 'EMPLOYER') {
      await setDoc(
        doc(db, 'posters', user.id),
        { logo: fileUrl, updatedAt: new Date().toISOString() },
        { merge: true }
      );
    }

    return {
      success: true,
      message: 'File uploaded successfully.',
      fileUrl,
      fileName: file.name,
    };
  }

  // ================== SEEKER ==================
  if (method === 'GET' && path === '/seeker/profile') {
    const user = await requireCurrentUser('SEEKER');
    return {
      success: true,
      profile: {
        ...(user.seekerProfile || {}),
        user: {
          fullName: user.fullName,
          email: user.email,
          phone: user.phone,
          avatar: user.avatar,
        },
      },
    };
  }

  if (method === 'PUT' && path === '/seeker/profile') {
    const user = await requireCurrentUser('SEEKER');
    if (body.fullName || body.phone !== undefined) {
      await setDoc(
        doc(db, 'users', user.uid || user.id),
        {
          ...(body.fullName ? { fullName: body.fullName.trim() } : {}),
          ...(body.phone !== undefined ? { phone: body.phone ? body.phone.trim() : null } : {}),
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
    }

    const seekerRef = doc(db, 'seekers', user.id);
    const prev = (await getDoc(seekerRef)).data() || {};
    const merged = {
      ...prev,
      ...sanitize(body),
      fullName: body.fullName ? body.fullName.trim() : prev.fullName || user.fullName,
      phone: body.phone !== undefined ? body.phone : prev.phone,
      updatedAt: new Date().toISOString(),
    };
    merged.profileCompletion = computeSeekerCompletion(merged);
    await setDoc(seekerRef, merged, { merge: true });

    return {
      success: true,
      message: 'Profile updated successfully.',
      profile: merged,
    };
  }

  if (path === '/seeker/education' && method === 'POST') {
    const user = await requireCurrentUser('SEEKER');
    const seekerRef = doc(db, 'seekers', user.id);
    const prev = (await getDoc(seekerRef)).data() || {};
    const newEdu = { id: makeId('edu'), ...sanitize(body) };
    const educations = [...(prev.educations || []), newEdu];
    const next = { ...prev, educations };
    next.profileCompletion = computeSeekerCompletion(next);
    await setDoc(seekerRef, next, { merge: true });
    return { success: true, education: newEdu };
  }

  if (method === 'DELETE' && /^\/seeker\/education\/[^/]+$/.test(path)) {
    const user = await requireCurrentUser('SEEKER');
    const eduId = path.split('/')[3];
    const seekerRef = doc(db, 'seekers', user.id);
    const prev = (await getDoc(seekerRef)).data() || {};
    const educations = (prev.educations || []).filter((e) => String(e.id) !== eduId);
    await setDoc(seekerRef, { educations }, { merge: true });
    return { success: true, message: 'Education removed.' };
  }

  if (path === '/seeker/experience' && method === 'POST') {
    const user = await requireCurrentUser('SEEKER');
    const seekerRef = doc(db, 'seekers', user.id);
    const prev = (await getDoc(seekerRef)).data() || {};
    const newExp = { id: makeId('exp'), ...sanitize(body) };
    const experiences = [...(prev.experiences || []), newExp];
    const next = { ...prev, experiences };
    next.profileCompletion = computeSeekerCompletion(next);
    await setDoc(seekerRef, next, { merge: true });
    return { success: true, experience: newExp };
  }

  if (method === 'DELETE' && /^\/seeker\/experience\/[^/]+$/.test(path)) {
    const user = await requireCurrentUser('SEEKER');
    const expId = path.split('/')[3];
    const seekerRef = doc(db, 'seekers', user.id);
    const prev = (await getDoc(seekerRef)).data() || {};
    const experiences = (prev.experiences || []).filter((e) => String(e.id) !== expId);
    await setDoc(seekerRef, { experiences }, { merge: true });
    return { success: true, message: 'Experience removed.' };
  }

  if (path === '/seeker/skills' && method === 'POST') {
    const user = await requireCurrentUser('SEEKER');
    const seekerRef = doc(db, 'seekers', user.id);
    const prev = (await getDoc(seekerRef)).data() || {};
    const newSkill = { id: makeId('skill'), name: body.name, level: body.level || 'Intermediate' };
    const skills = [...(prev.skills || []), newSkill];
    const next = { ...prev, skills };
    next.profileCompletion = computeSeekerCompletion(next);
    await setDoc(seekerRef, next, { merge: true });
    return { success: true, skill: newSkill };
  }

  if (method === 'DELETE' && /^\/seeker\/skills\/[^/]+$/.test(path)) {
    const user = await requireCurrentUser('SEEKER');
    const skillId = path.split('/')[3];
    const seekerRef = doc(db, 'seekers', user.id);
    const prev = (await getDoc(seekerRef)).data() || {};
    const skills = (prev.skills || []).filter((s) => String(s.id) !== skillId);
    await setDoc(seekerRef, { skills }, { merge: true });
    return { success: true, message: 'Skill removed.' };
  }

  if (method === 'POST' && /^\/seeker\/jobs\/[^/]+\/apply$/.test(path)) {
    const user = await requireCurrentUser('SEEKER');
    const jobId = path.split('/')[3];
    const jobSnap = await getDoc(doc(db, 'jobs', String(jobId)));
    if (!jobSnap.exists()) throw createApiError(404, 'Job not found.');
    const job = { id: jobSnap.id, ...jobSnap.data() };

    const existing = await getDocs(
      query(
        collection(db, 'applications'),
        where('seekerId', '==', user.id),
        where('jobId', '==', String(jobId))
      )
    );
    if (!existing.empty) {
      throw createApiError(400, 'You have already applied for this position.');
    }

    const appId = makeId('app');
    const nowIso = new Date().toISOString();
    const appDoc = {
      id: appId,
      jobId: String(jobId),
      employerId: String(job.employerId || '1'),
      seekerId: user.id,
      status: 'APPLIED',
      resumeUrl: body.resumeUrl || user.seekerProfile?.resumeUrl || '/sample-resume.pdf',
      coverLetter: body.coverLetter || '',
      answers: body.answers || [],
      statusHistory: [
        {
          id: makeId('hist'),
          status: 'APPLIED',
          changedBy: `Applicant (${user.fullName})`,
          notes: 'Application submitted through NextHire.',
          createdAt: nowIso,
        },
      ],
      job: {
        id: job.id,
        title: job.title,
        companyName: job.companyName,
        location: job.location,
        workplaceType: job.workplaceType,
        employmentType: job.employmentType,
        minSalary: job.minSalary,
        maxSalary: job.maxSalary,
      },
      seeker: {
        id: user.id,
        headline: user.seekerProfile?.headline || '',
        location: user.seekerProfile?.location || '',
        resumeUrl: body.resumeUrl || user.seekerProfile?.resumeUrl || '',
        user: {
          id: user.id,
          fullName: user.fullName,
          email: user.email,
          phone: user.phone,
        },
      },
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    await setDoc(doc(db, 'applications', appId), sanitize(appDoc));
    return { success: true, message: 'Application submitted successfully!', application: appDoc };
  }

  if (method === 'GET' && path === '/seeker/applications') {
    const user = await requireCurrentUser('SEEKER');
    const [snap, intSnap] = await Promise.all([
      getDocs(query(collection(db, 'applications'), where('seekerId', '==', user.id))),
      getDocs(query(collection(db, 'interviews'), where('seekerId', '==', user.id))).catch(() => ({ docs: [] })),
    ]);
    const interviewsByApp = new Map();
    intSnap.docs.forEach((d) => {
      const item = { id: d.id, ...d.data() };
      if (item.applicationId) {
        const prev = interviewsByApp.get(String(item.applicationId));
        if (!prev || new Date(item.createdAt || 0) > new Date(prev.createdAt || 0)) {
          interviewsByApp.set(String(item.applicationId), item);
        }
      }
    });
    const data = snap.docs
      .map((d) => {
        const appData = d.data();
        const linkedInterview = interviewsByApp.get(String(d.id)) || appData.interviewDetails || null;
        return {
          id: d.id,
          ...appData,
          interview: linkedInterview,
        };
      })
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    return { success: true, data };
  }

  if (method === 'POST' && /^\/seeker\/applications\/[^/]+\/withdraw$/.test(path)) {
    const user = await requireCurrentUser('SEEKER');
    const appId = path.split('/')[3];
    const appRef = doc(db, 'applications', String(appId));
    const snap = await getDoc(appRef);
    if (!snap.exists() || snap.data().seekerId !== user.id) {
      throw createApiError(404, 'Application not found.');
    }
    const prev = snap.data();
    const statusHistory = [
      ...(prev.statusHistory || []),
      {
        id: makeId('hist'),
        status: 'WITHDRAWN',
        changedBy: `Applicant (${user.fullName})`,
        notes: 'Withdrawn by candidate.',
        createdAt: new Date().toISOString(),
      },
    ];
    await updateDoc(appRef, {
      status: 'WITHDRAWN',
      statusHistory,
      updatedAt: new Date().toISOString(),
    });
    return { success: true, message: 'Application withdrawn.' };
  }

  if (method === 'POST' && /^\/seeker\/jobs\/[^/]+\/save$/.test(path)) {
    const user = await requireCurrentUser('SEEKER');
    const jobId = path.split('/')[3];
    const savedId = `${user.id}_${jobId}`;
    const savedRef = doc(db, 'savedJobs', savedId);
    const existing = await getDoc(savedRef);

    if (existing.exists()) {
      await deleteDoc(savedRef);
      return { success: true, isSaved: false, message: 'Job removed from saved bookmarks.' };
    }

    const jobSnap = await getDoc(doc(db, 'jobs', String(jobId)));
    const jobData = jobSnap.exists() ? { id: jobSnap.id, ...jobSnap.data() } : { id: jobId };
    await setDoc(savedRef, {
      id: savedId,
      seekerId: user.id,
      jobId: String(jobId),
      job: sanitize(jobData),
      createdAt: new Date().toISOString(),
    });
    return { success: true, isSaved: true, message: 'Job saved to bookmarks.' };
  }

  if (method === 'GET' && path === '/seeker/saved-jobs') {
    const user = await requireCurrentUser('SEEKER');
    const [snap, allJobs] = await Promise.all([
      getDocs(query(collection(db, 'savedJobs'), where('seekerId', '==', user.id))),
      getAllDocs('jobs').catch(() => []),
    ]);
    const jobsById = new Map(allJobs.map((j) => [String(j.id), j]));
    const data = snap.docs
      .map((d) => {
        const docData = d.data();
        const rawJobId = String(docData.jobId || docData.job?.id || '');
        const liveJob = jobsById.get(rawJobId);
        const merged = { ...(docData.job || {}), ...(liveJob || {}) };
        return {
          ...merged,
          id: rawJobId || merged.id || d.id,
          savedRecordId: d.id,
          savedAt: docData.createdAt,
        };
      })
      .sort((a, b) => new Date(b.savedAt || 0) - new Date(a.savedAt || 0));
    return { success: true, data };
  }

  if (method === 'GET' && path === '/seeker/interviews') {
    const user = await requireCurrentUser('SEEKER');
    const snap = await getDocs(
      query(collection(db, 'interviews'), where('seekerId', '==', user.id))
    );
    const data = snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => new Date(a.scheduledAt || 0) - new Date(b.scheduledAt || 0));
    return { success: true, data };
  }

  // ================== EMPLOYER / POSTER ==================
  if (method === 'GET' && path === '/employer/dashboard') {
    const user = await requireCurrentUser('EMPLOYER');
    const [allJobs, allApps, allInterviews] = await Promise.all([
      getAllDocs('jobs'),
      getAllDocs('applications'),
      getAllDocs('interviews'),
    ]);
    const myJobs = allJobs.filter((j) => String(j.employerId) === String(user.id));
    const myApps = allApps.filter((a) => String(a.employerId) === String(user.id));
    const myInterviews = allInterviews.filter((i) => String(i.employerId) === String(user.id));
    const profile = user.employerProfile || {};
    const hasActive = Boolean(profile.hasActiveSubscription);
    const activeCredits = hasActive ? (profile.creditsRemaining ?? 0) : 0;
    const activeFeatured = hasActive ? (profile.featuredCreditsRemaining ?? 0) : 0;

    return {
      success: true,
      stats: {
        totalJobs: myJobs.length,
        activeJobs: myJobs.filter((j) => j.status === 'ACTIVE').length,
        expiredJobs: myJobs.filter((j) => j.status === 'EXPIRED').length,
        totalApplicants: myApps.length,
        shortlisted: myApps.filter((a) => a.status === 'SHORTLISTED').length,
        interviewsCount: myInterviews.length,
        hasActiveSubscription: hasActive,
        creditsRemaining: activeCredits,
        featuredCreditsRemaining: activeFeatured,
        employeeLimit: hasActive ? (profile.employeeLimit ?? 3) : 0,
        subscriptionPlan: hasActive ? profile.subscriptionPlan || 'Active Plan' : 'No Active Plan',
        subscriptionExpiresAt: hasActive ? profile.subscriptionExpiresAt || null : null,
        verificationStatus: profile.verificationStatus || 'APPROVED',
      },
      recentApplications: myApps.slice(0, 5),
    };
  }

  if (method === 'GET' && path === '/employer/profile') {
    const user = await requireCurrentUser('EMPLOYER');
    return {
      success: true,
      profile: {
        ...(user.employerProfile || {}),
        user: { fullName: user.fullName, email: user.email, phone: user.phone },
      },
    };
  }

  if (method === 'PUT' && path === '/employer/profile') {
    const user = await requireCurrentUser('EMPLOYER');
    if (body.fullName || body.phone !== undefined) {
      await setDoc(
        doc(db, 'users', user.uid || user.id),
        {
          ...(body.fullName ? { fullName: body.fullName.trim() } : {}),
          ...(body.phone !== undefined ? { phone: body.phone ? body.phone.trim() : null } : {}),
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
    }
    const posterRef = doc(db, 'posters', user.id);
    const updated = {
      ...(user.employerProfile || {}),
      ...sanitize(body),
      updatedAt: new Date().toISOString(),
    };
    await setDoc(posterRef, updated, { merge: true });
    return { success: true, message: 'Company profile updated successfully.', profile: updated };
  }

  if (method === 'POST' && path === '/employer/verify-docs') {
    const user = await requireCurrentUser('EMPLOYER');
    await setDoc(
      doc(db, 'posters', user.id),
      {
        verificationDocs: JSON.stringify(body),
        verificationStatus: 'APPROVED',
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
    return { success: true, message: 'Business verification documents saved.' };
  }

  if (method === 'GET' && path === '/employer/jobs') {
    const user = await requireCurrentUser('EMPLOYER');
    const [allJobs, allApps] = await Promise.all([
      getAllDocs('jobs'),
      getAllDocs('applications'),
    ]);
    const statusFilter = params.get('status') || '';
    const data = allJobs
      .filter((j) => String(j.employerId) === String(user.id))
      .filter((j) => (!statusFilter ? true : j.status === statusFilter))
      .map((j) => ({
        ...j,
        _count: {
          applications: allApps.filter((a) => String(a.jobId) === String(j.id)).length,
        },
      }))
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

    return { success: true, data };
  }

  if (method === 'POST' && path === '/employer/categories') {
    const user = await requireCurrentUser();
    if (!['EMPLOYER', 'ADMIN'].includes(user.role)) {
      throw createApiError(403, 'Only Job Posters or Admins can add job categories.');
    }
    await seedCatalogIfEmpty();
    const cleanName = String(body.name || '').trim();
    if (!cleanName) {
      throw createApiError(400, 'Please enter a category name.');
    }
    const slug =
      cleanName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)+/g, '') || `cat-${Date.now()}`;
    const categories = await getAllDocs('categories');
    const existing = categories.find(
      (c) =>
        String(c.name || '').trim().toLowerCase() === cleanName.toLowerCase() ||
        String(c.slug || '').trim().toLowerCase() === slug
    );
    if (existing) {
      return {
        success: true,
        category: existing,
        message: `Category "${existing.name}" selected.`,
      };
    }
    const id = makeId('cat');
    const category = {
      id,
      name: cleanName,
      slug,
      icon: body.icon || 'bi-briefcase',
      description: body.description || '',
      createdAt: new Date().toISOString(),
    };
    await setDoc(doc(db, 'categories', id), category);
    return {
      success: true,
      category,
      message: `Category "${category.name}" added!`,
    };
  }

  if (method === 'POST' && (path === '/employer/jobs' || path === '/employer/jobs/bulk')) {
    const user = await requireCurrentUser('EMPLOYER');
    await seedCatalogIfEmpty();
    const categories = await getAllDocs('categories');
    const jobInputs = path === '/employer/jobs/bulk' ? body.jobs || [] : [body];

    if (!Array.isArray(jobInputs) || jobInputs.length === 0) {
      throw createApiError(400, 'Please provide at least one job.');
    }

    const posterSnap = await getDoc(doc(db, 'posters', user.id));
    const poster = posterSnap.exists() ? posterSnap.data() : (user.employerProfile || {});
    const hasActiveSub = Boolean(poster.hasActiveSubscription);
    const availableCredits = hasActiveSub ? (poster.creditsRemaining ?? 0) : 0;
    const availableFeatured = hasActiveSub ? (poster.featuredCreditsRemaining ?? 0) : 0;
    const featuredNeeded = jobInputs.filter((j) => Boolean(j.isFeatured)).length;

    if (!hasActiveSub || availableCredits <= 0) {
      const err = createApiError(
        402,
        'Active plan required! Please select or purchase a job posting plan before posting a job.'
      );
      err.data.code = 'SUBSCRIPTION_REQUIRED';
      throw err;
    }
    if (availableCredits < jobInputs.length) {
      const err = createApiError(
        402,
        `Insufficient posting credits (${availableCredits} remaining, ${jobInputs.length} needed). Please upgrade your plan.`
      );
      err.data.code = 'INSUFFICIENT_CREDITS';
      throw err;
    }
    if (featuredNeeded > availableFeatured) {
      const err = createApiError(
        402,
        `Insufficient featured job credits (${availableFeatured} remaining, ${featuredNeeded} requested).`
      );
      err.data.code = 'INSUFFICIENT_FEATURED_CREDITS';
      throw err;
    }

    const batch = writeBatch(db);
    const createdJobs = [];
    const nowIso = new Date().toISOString();

    for (const input of jobInputs) {
      const customCategoryName = String(input.customCategoryName || '').trim();
      const hasCategory = Boolean(
        customCategoryName || (input.categoryId && input.categoryId !== '__CUSTOM__')
      );
      if (!input.title || !hasCategory || !input.description || !input.location) {
        throw createApiError(400, 'Title, category, description, and location are required.');
      }

      const jobId = makeId('job');
      let cat = null;
      if (customCategoryName) {
        const slug =
          customCategoryName
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/(^-|-$)+/g, '') || `cat-${Date.now()}`;
        cat = categories.find(
          (c) =>
            String(c.name || '').trim().toLowerCase() === customCategoryName.toLowerCase() ||
            String(c.slug || '').trim().toLowerCase() === slug
        );
        if (!cat) {
          const catId = makeId('cat');
          cat = {
            id: catId,
            name: customCategoryName,
            slug,
            icon: 'bi-briefcase',
            description: '',
            createdAt: nowIso,
          };
          batch.set(doc(db, 'categories', catId), cat);
          categories.push(cat);
        }
      } else {
        cat = categories.find((c) => String(c.id) === String(input.categoryId)) || categories[0];
      }

      const jobDoc = {
        id: jobId,
        employerId: user.id,
        categoryId: cat ? cat.id : input.categoryId,
        category: cat || { id: input.categoryId, name: 'General', slug: 'general' },
        title: input.title.trim(),
        companyName: poster.companyName || user.fullName,
        description: input.description,
        responsibilities: input.responsibilities || '',
        qualifications: input.qualifications || '',
        minSalary: input.minSalary ? parseInt(input.minSalary, 10) : null,
        maxSalary: input.maxSalary ? parseInt(input.maxSalary, 10) : null,
        salaryCurrency: 'INR',
        location: input.location.trim(),
        workplaceType: input.workplaceType || 'ONSITE',
        employmentType: input.employmentType || 'FULL_TIME',
        experienceMin: parseInt(input.experienceMin, 10) || 0,
        experienceMax: input.experienceMax ? parseInt(input.experienceMax, 10) : null,
        openings: parseInt(input.openings, 10) || 1,
        deadline: input.deadline || null,
        contactEmail: poster.businessEmail || user.email,
        contactPhone: poster.businessPhone || user.phone,
        applicationMethod: 'PORTAL',
        status: 'ACTIVE',
        isPaid: true,
        isFeatured: Boolean(input.isFeatured),
        viewsCount: 0,
        employer: {
          id: user.id,
          companyName: poster.companyName || user.fullName,
          verificationStatus: poster.verificationStatus || 'APPROVED',
          city: poster.city || '',
        },
        skills: (input.skills || []).map((s, idx) => ({
          id: `${jobId}_sk_${idx}`,
          name: typeof s === 'string' ? s : s.name,
        })),
        screeningQuestions: (input.screeningQuestions || []).map((q, idx) => ({
          id: `${jobId}_q_${idx}`,
          question: q.question,
          questionType: q.questionType || 'text',
          isRequired: Boolean(q.isRequired),
        })),
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      batch.set(doc(db, 'jobs', jobId), sanitize(jobDoc));
      createdJobs.push(jobDoc);
    }

    batch.set(
      doc(db, 'posters', user.id),
      {
        creditsRemaining: Math.max(0, availableCredits - createdJobs.length),
        featuredCreditsRemaining: Math.max(0, availableFeatured - featuredNeeded),
        updatedAt: nowIso,
      },
      { merge: true }
    );

    await batch.commit();

    if (path === '/employer/jobs/bulk') {
      return {
        success: true,
        count: createdJobs.length,
        jobs: createdJobs,
        message: `${createdJobs.length} jobs published successfully!`,
      };
    }

    return {
      success: true,
      job: createdJobs[0],
      message: 'Job vacancy published successfully!',
    };
  }

  if (method === 'PUT' && /^\/employer\/jobs\/[^/]+$/.test(path)) {
    const user = await requireCurrentUser('EMPLOYER');
    const jobId = path.split('/')[3];
    const jobRef = doc(db, 'jobs', String(jobId));
    const snap = await getDoc(jobRef);
    if (!snap.exists() || String(snap.data().employerId) !== String(user.id)) {
      throw createApiError(404, 'Job not found.');
    }
    const updated = { ...snap.data(), ...sanitize(body), updatedAt: new Date().toISOString() };
    await setDoc(jobRef, updated, { merge: true });
    return { success: true, message: 'Job updated.', job: updated };
  }

  if (method === 'DELETE' && /^\/employer\/jobs\/[^/]+$/.test(path)) {
    const user = await requireCurrentUser('EMPLOYER');
    const jobId = path.split('/')[3];
    const jobRef = doc(db, 'jobs', String(jobId));
    const snap = await getDoc(jobRef);
    if (!snap.exists() || String(snap.data().employerId) !== String(user.id)) {
      throw createApiError(404, 'Job not found.');
    }
    await updateDoc(jobRef, { status: 'EXPIRED', updatedAt: new Date().toISOString() });
    return { success: true, message: 'Job closed successfully.' };
  }

  if (method === 'GET' && path === '/employer/applicants') {
    const user = await requireCurrentUser('EMPLOYER');
    const allApps = await getAllDocs('applications');
    const jobFilter = params.get('jobId') || '';
    const statusFilter = params.get('status') || '';
    const q = (params.get('q') || '').toLowerCase().trim();
    const data = allApps
      .filter((a) => String(a.employerId) === String(user.id))
      .filter((a) => (!jobFilter ? true : String(a.jobId) === jobFilter))
      .filter((a) => (!statusFilter ? true : a.status === statusFilter))
      .filter((a) => {
        if (!q) return true;
        const hay = `${a.seeker?.user?.fullName || ''} ${a.seeker?.user?.email || ''} ${a.job?.title || ''}`.toLowerCase();
        return hay.includes(q);
      })
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    return { success: true, data };
  }

  if (method === 'PUT' && /^\/employer\/applicants\/[^/]+\/stage$/.test(path)) {
    const user = await requireCurrentUser('EMPLOYER');
    const appId = path.split('/')[3];
    const appRef = doc(db, 'applications', String(appId));
    const snap = await getDoc(appRef);
    if (!snap.exists() || String(snap.data().employerId) !== String(user.id)) {
      throw createApiError(404, 'Application not found.');
    }
    const prev = snap.data();
    const statusHistory = [
      ...(prev.statusHistory || []),
      {
        id: makeId('hist'),
        status: body.status,
        changedBy: `Employer (${user.fullName})`,
        notes: body.notes || '',
        createdAt: new Date().toISOString(),
      },
    ];
    const updatedFields = {
      status: body.status,
      statusHistory,
      updatedAt: new Date().toISOString(),
    };
    await updateDoc(appRef, updatedFields);
    if (prev.seekerId) {
      const notifId = makeId('notif');
      await setDoc(doc(db, 'notifications', notifId), {
        id: notifId,
        userId: prev.seekerId,
        title: 'Application Status Updated',
        message: `Your application for ${prev.job?.title || 'a job'} is now ${String(body.status || '').replace(/_/g, ' ')}.`,
        type: 'INFO',
        link: '/seeker/applications',
        isRead: false,
        createdAt: new Date().toISOString(),
      }).catch(() => {});
    }
    return {
      success: true,
      message: 'Applicant status updated.',
      application: { id: appId, ...prev, ...updatedFields },
    };
  }

  if (method === 'PUT' && /^\/employer\/applicants\/[^/]+\/notes$/.test(path)) {
    const user = await requireCurrentUser('EMPLOYER');
    const appId = path.split('/')[3];
    const appRef = doc(db, 'applications', String(appId));
    const snap = await getDoc(appRef);
    if (!snap.exists() || String(snap.data().employerId) !== String(user.id)) {
      throw createApiError(404, 'Application not found.');
    }
    await updateDoc(appRef, { hiringNotes: body.hiringNotes || '', updatedAt: new Date().toISOString() });
    return { success: true, message: 'Notes saved.' };
  }

  if (method === 'POST' && /^\/employer\/applicants\/[^/]+\/interview$/.test(path)) {
    const user = await requireCurrentUser('EMPLOYER');
    const appId = path.split('/')[3];
    const appRef = doc(db, 'applications', String(appId));
    const snap = await getDoc(appRef);
    if (!snap.exists() || String(snap.data().employerId) !== String(user.id)) {
      throw createApiError(404, 'Application not found.');
    }
    const app = snap.data();
    const intId = makeId('int');
    const nowIso = new Date().toISOString();
    const interview = {
      id: intId,
      applicationId: appId,
      employerId: user.id,
      seekerId: app.seekerId,
      scheduledAt: body.scheduledAt,
      durationMinutes: parseInt(body.durationMinutes, 10) || 45,
      locationOrLink: body.locationOrLink || 'Online',
      interviewType: body.interviewType || 'Online',
      status: 'SCHEDULED',
      notes: body.notes || '',
      application: {
        job: app.job,
        seeker: app.seeker,
      },
      createdAt: nowIso,
    };
    const statusHistory = [
      ...(app.statusHistory || []),
      {
        id: makeId('hist'),
        status: 'INTERVIEW_SCHEDULED',
        changedBy: `Employer (${user.fullName})`,
        notes: `${interview.interviewType} interview scheduled for ${new Date(interview.scheduledAt).toLocaleString()} (${interview.durationMinutes} mins).`,
        createdAt: nowIso,
      },
    ];
    await setDoc(doc(db, 'interviews', intId), sanitize(interview));
    await updateDoc(appRef, {
      status: 'INTERVIEW_SCHEDULED',
      statusHistory,
      interviewDetails: sanitize({
        id: intId,
        scheduledAt: interview.scheduledAt,
        durationMinutes: interview.durationMinutes,
        locationOrLink: interview.locationOrLink,
        interviewType: interview.interviewType,
        status: 'SCHEDULED',
        notes: interview.notes,
      }),
      updatedAt: nowIso,
    });
    if (app.seekerId) {
      const notifId = makeId('notif');
      await setDoc(doc(db, 'notifications', notifId), {
        id: notifId,
        userId: app.seekerId,
        title: 'Interview Scheduled!',
        message: `${app.job?.companyName || 'Employer'} scheduled your ${interview.interviewType} interview for ${app.job?.title || 'your application'}.`,
        type: 'SUCCESS',
        link: '/seeker/interviews',
        isRead: false,
        createdAt: nowIso,
      }).catch(() => {});
    }
    return { success: true, message: 'Interview scheduled successfully!', interview };
  }

  if (method === 'GET' && path === '/employer/plans') {
    const allPlans = await getNormalizedPlans();
    const plans = allPlans.filter((p) => p.isActive !== false);

    return {
      success: true,
      plans,
      razorpayKeyId: 'rzp_test_sandbox',
      isMockKey: true,
    };
  }

  if (method === 'POST' && path === '/employer/orders') {
    const user = await requireCurrentUser('EMPLOYER');
    const list = await getNormalizedPlans();
    const activeList = list.filter((p) => p.isActive !== false);
    const plan = activeList.find((p) => String(p.id) === String(body.planId)) || activeList[0];
    if (!plan) {
      throw createApiError(404, 'Selected plan not found or inactive.');
    }

    if ((plan.price || 0) === 0) {
      const posterSnap = await getDoc(doc(db, 'posters', user.id));
      const prev = posterSnap.exists() ? posterSnap.data() : {};
      const prevCredits = prev.hasActiveSubscription ? (prev.creditsRemaining || 0) : 0;
      const prevFeatured = prev.hasActiveSubscription ? (prev.featuredCreditsRemaining || 0) : 0;
      const prevEmployeeLimit = prev.hasActiveSubscription ? (prev.employeeLimit || 0) : 0;
      const nextCredits = prevCredits + (plan.jobPostingLimit || 1);
      const nextFeatured = prevFeatured + (plan.featuredJobs || 0);
      const nextEmployeeLimit = prevEmployeeLimit + (plan.employeeLimit || 3);
      const expiresAt = new Date(
        Date.now() + (plan.validityDays || 30) * 24 * 60 * 60 * 1000
      ).toISOString();

      await setDoc(
        doc(db, 'posters', user.id),
        {
          hasActiveSubscription: true,
          subscriptionPlanId: String(plan.id),
          subscriptionPlan: plan.name,
          subscriptionPlanCode: plan.code || 'STARTER',
          creditsRemaining: nextCredits,
          featuredCreditsRemaining: nextFeatured,
          employeeLimit: nextEmployeeLimit,
          subscriptionExpiresAt: expiresAt,
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );

      return {
        success: true,
        isFreePlan: true,
        plan,
        message: `${plan.name} activated! (${nextCredits} job posts, up to ${nextEmployeeLimit} employees)`,
      };
    }

    return {
      success: true,
      isFreePlan: false,
      order: {
        orderId: makeId('order'),
        amount: (plan.price || 0) * 100,
        currency: 'INR',
        employerId: user.id,
        planId: plan.id,
        planName: plan.name,
      },
      isMockMode: true,
    };
  }

  if (method === 'POST' && path === '/employer/verify-payment') {
    const user = await requireCurrentUser('EMPLOYER');
    const list = await getNormalizedPlans();
    const plan = list.find((p) => String(p.id) === String(body.planId)) || list[0];
    if (!plan) {
      throw createApiError(404, 'Plan not found.');
    }

    const invoiceNumber = `INV-${Date.now()}`;
    const paymentId = body.razorpay_payment_id || makeId('pay');
    const posterSnap = await getDoc(doc(db, 'posters', user.id));
    const prev = posterSnap.exists() ? posterSnap.data() : {};
    const prevCredits = prev.hasActiveSubscription ? (prev.creditsRemaining || 0) : 0;
    const prevFeatured = prev.hasActiveSubscription ? (prev.featuredCreditsRemaining || 0) : 0;
    const prevEmployeeLimit = prev.hasActiveSubscription ? (prev.employeeLimit || 0) : 0;
    const nextCredits = prevCredits + (plan.jobPostingLimit || 1);
    const nextFeatured = prevFeatured + (plan.featuredJobs || 0);
    const nextEmployeeLimit = prevEmployeeLimit + (plan.employeeLimit || 3);
    const expiresAt = new Date(
      Date.now() + (plan.validityDays || 30) * 24 * 60 * 60 * 1000
    ).toISOString();

    await Promise.all([
      setDoc(doc(db, 'payments', paymentId), {
        id: paymentId,
        paymentId,
        orderId: body.razorpay_order_id || '',
        employerId: user.id,
        planId: plan.id,
        amount: (plan.price || 0) * 100,
        method: body.method || 'card',
        status: 'SUCCESS',
        invoiceNumber,
        order: {
          employer: {
            companyName: prev.companyName || user.fullName,
            user: { email: user.email },
          },
          plan: { name: plan.name },
        },
        createdAt: new Date().toISOString(),
      }),
      setDoc(
        doc(db, 'posters', user.id),
        {
          hasActiveSubscription: true,
          subscriptionPlanId: String(plan.id),
          subscriptionPlan: plan.name,
          subscriptionPlanCode: plan.code || 'PAID',
          creditsRemaining: nextCredits,
          featuredCreditsRemaining: nextFeatured,
          employeeLimit: nextEmployeeLimit,
          subscriptionExpiresAt: expiresAt,
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      ),
    ]);

    return {
      success: true,
      message: `${plan.name} activated! (${nextCredits} job posts, up to ${nextEmployeeLimit} employees)`,
      invoiceNumber,
      creditsRemaining: nextCredits,
      featuredCreditsRemaining: nextFeatured,
      employeeLimit: nextEmployeeLimit,
      subscriptionPlan: plan.name,
    };
  }

  if (method === 'GET' && path === '/employer/employees') {
    const user = await requireCurrentUser('EMPLOYER');
    const all = await getAllDocs('employees');
    const data = all
      .filter((e) => String(e.employerId) === String(user.id))
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    return { success: true, data };
  }

  if (method === 'POST' && path === '/employer/employees') {
    const user = await requireCurrentUser('EMPLOYER');
    const posterSnap = await getDoc(doc(db, 'posters', user.id));
    const poster = posterSnap.exists() ? posterSnap.data() : (user.employerProfile || {});
    if (!poster.hasActiveSubscription) {
      const err = createApiError(
        402,
        'Active plan required! Please select or activate a plan before adding employees.'
      );
      err.data.code = 'SUBSCRIPTION_REQUIRED';
      throw err;
    }

    const employeeCode = String(body.employeeCode || '').trim().toUpperCase();
    const fullName = String(body.fullName || '').trim();
    const mobile = String(body.mobile || body.phone || '').trim();
    const address = String(body.address || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const shiftStart = String(body.shiftStart || '09:30').trim();
    const shiftEnd = String(body.shiftEnd || '18:30').trim();
    const computeShiftHours = (startStr, endStr) => {
      const [sh, sm] = String(startStr || '09:30').split(':').map(Number);
      const [eh, em] = String(endStr || '18:30').split(':').map(Number);
      if ([sh, sm, eh, em].some(Number.isNaN)) return 9;
      let diff = (eh * 60 + em - (sh * 60 + sm)) / 60;
      if (diff <= 0) diff += 24;
      return Math.round(diff * 100) / 100;
    };
    const standardHours = Math.max(
      1,
      Number(body.standardHours || computeShiftHours(shiftStart, shiftEnd)) || 8
    );
    const dailyWage = Math.max(0, Number(body.dailyWage) || 0);
    const overtimeRate = Math.max(0, Number(body.overtimeRate) || 0);

    if (!employeeCode || !fullName || !mobile) {
      throw createApiError(400, 'Employee code, full name, and mobile number are required.');
    }

    const existing = await getAllDocs('employees');
    const employerEmployees = existing.filter((e) => String(e.employerId) === String(user.id));
    const allowedEmployees = Number(poster.employeeLimit ?? 3);
    if (employerEmployees.length >= allowedEmployees) {
      const err = createApiError(
        402,
        `Employee limit reached (${employerEmployees.length}/${allowedEmployees}). Upgrade or purchase a plan to add more employees.`
      );
      err.data.code = 'EMPLOYEE_LIMIT_REACHED';
      throw err;
    }

    const duplicate = employerEmployees.find(
      (e) => String(e.employeeCode || '').toUpperCase() === employeeCode
    );
    if (duplicate) {
      throw createApiError(409, `An employee with code ${employeeCode} already exists.`);
    }

    const id = makeId('emp');
    const employee = {
      id,
      employerId: user.id,
      employeeCode,
      fullName,
      mobile,
      phone: mobile,
      address,
      email,
      shiftStart,
      shiftEnd,
      standardHours,
      department: body.department ? String(body.department).trim() : 'Operations',
      designation: body.designation ? String(body.designation).trim() : 'Staff',
      pin: body.pin ? String(body.pin).trim() : '1234',
      dailyWage,
      overtimeRate,
      employer: {
        companyName: user.employerProfile?.companyName || user.fullName,
      },
      isActive: true,
      faceEnrolled: false,
      createdAt: new Date().toISOString(),
    };
    await setDoc(doc(db, 'employees', id), sanitize(employee));
    return { success: true, message: 'Employee added successfully.', employee };
  }

  if (method === 'PUT' && /^\/employer\/employees\/[^/]+$/.test(path)) {
    const user = await requireCurrentUser('EMPLOYER');
    const empId = path.split('/')[3];
    const empRef = doc(db, 'employees', String(empId));
    const snap = await getDoc(empRef);
    if (!snap.exists() || String(snap.data().employerId) !== String(user.id)) {
      throw createApiError(404, 'Employee not found.');
    }
    const prev = snap.data();
    const nextMobile =
      body.mobile !== undefined || body.phone !== undefined
        ? String(body.mobile ?? body.phone ?? '').trim()
        : undefined;
    const updates = {
      ...(body.fullName !== undefined ? { fullName: String(body.fullName).trim() || prev.fullName } : {}),
      ...(nextMobile !== undefined ? { mobile: nextMobile, phone: nextMobile } : {}),
      ...(body.address !== undefined ? { address: String(body.address).trim() } : {}),
      ...(body.email !== undefined ? { email: String(body.email).trim().toLowerCase() } : {}),
      ...(body.shiftStart !== undefined ? { shiftStart: String(body.shiftStart).trim() || '09:30' } : {}),
      ...(body.shiftEnd !== undefined ? { shiftEnd: String(body.shiftEnd).trim() || '18:30' } : {}),
      ...(body.standardHours !== undefined
        ? { standardHours: Math.max(1, Number(body.standardHours) || 8) }
        : {}),
      ...(body.department !== undefined ? { department: String(body.department).trim() || 'Operations' } : {}),
      ...(body.designation !== undefined ? { designation: String(body.designation).trim() || 'Staff' } : {}),
      ...(body.pin !== undefined ? { pin: String(body.pin).trim() || prev.pin || '1234' } : {}),
      ...(body.dailyWage !== undefined ? { dailyWage: Math.max(0, Number(body.dailyWage) || 0) } : {}),
      ...(body.overtimeRate !== undefined ? { overtimeRate: Math.max(0, Number(body.overtimeRate) || 0) } : {}),
      updatedAt: new Date().toISOString(),
    };
    await updateDoc(empRef, sanitize(updates));
    return {
      success: true,
      message: 'Employee payroll & profile updated.',
      employee: { id: empId, ...prev, ...updates },
    };
  }

  if (method === 'DELETE' && /^\/employer\/employees\/[^/]+$/.test(path)) {
    const user = await requireCurrentUser('EMPLOYER');
    const empId = path.split('/')[3];
    const empRef = doc(db, 'employees', String(empId));
    const snap = await getDoc(empRef);
    if (!snap.exists() || String(snap.data().employerId) !== String(user.id)) {
      throw createApiError(404, 'Employee not found.');
    }
    await deleteDoc(empRef);
    return { success: true, message: 'Employee removed from staff directory.' };
  }

  if (method === 'GET' && path === '/employer/attendance') {
    const user = await requireCurrentUser('EMPLOYER');
    const all = await getAllDocs('attendanceRecords');
    const data = all
      .filter((r) => String(r.employerId) === String(user.id))
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    return { success: true, data };
  }

  if (method === 'GET' && path === '/employer/biometric-status') {
    return {
      success: true,
      status: {
        configured: false,
        provider: 'None',
        message: 'Verification service not configured. PIN and manual attendance alternatives are active.',
      },
    };
  }

  if (method === 'POST' && path === '/employer/attendance/correction') {
    const user = await requireCurrentUser('EMPLOYER');
    const { attendanceRecordId, correctedCheckIn, correctedCheckOut, reason } = body;
    if (!attendanceRecordId || !reason) {
      throw createApiError(400, 'Attendance record ID and correction reason are required.');
    }
    const recRef = doc(db, 'attendanceRecords', String(attendanceRecordId));
    const snap = await getDoc(recRef);
    if (!snap.exists() || String(snap.data().employerId) !== String(user.id)) {
      throw createApiError(404, 'Attendance record not found.');
    }
    const prev = snap.data();
    const empSnap = prev.employeeId
      ? await getDoc(doc(db, 'employees', String(prev.employeeId))).catch(() => null)
      : null;
    const empData = empSnap && empSnap.exists() ? empSnap.data() : null;
    const stdHours = Math.max(1, Number(empData?.standardHours ?? prev.standardHours ?? 9) || 9);

    const nextCheckIn = correctedCheckIn ? new Date(correctedCheckIn).toISOString() : prev.checkInTime || null;
    const nextCheckOut = correctedCheckOut ? new Date(correctedCheckOut).toISOString() : prev.checkOutTime || null;
    let workedHours = Number(prev.workedHours) || 0;
    let overtimeHours = Number(prev.overtimeHours) || 0;
    if (nextCheckIn && nextCheckOut && prev.status !== 'ABSENT') {
      const diffHrs = (new Date(nextCheckOut).getTime() - new Date(nextCheckIn).getTime()) / 3600000;
      if (diffHrs > 0) {
        workedHours = Math.round(diffHrs * 100) / 100;
        overtimeHours = workedHours > stdHours ? Math.round((workedHours - stdHours) * 100) / 100 : 0;
      }
    }

    const correction = {
      id: makeId('corr'),
      requestedBy: user.fullName,
      reason,
      correctedCheckIn: nextCheckIn,
      correctedCheckOut: nextCheckOut,
      createdAt: new Date().toISOString(),
    };
    await updateDoc(recRef, {
      ...(nextCheckIn ? { checkInTime: nextCheckIn } : {}),
      ...(nextCheckOut ? { checkOutTime: nextCheckOut } : {}),
      workedHours,
      overtimeHours,
      standardHours: stdHours,
      corrections: [...(prev.corrections || []), correction],
      updatedAt: new Date().toISOString(),
    });
    return { success: true, message: 'Attendance correction & overtime recalculated.', correction };
  }

  if (method === 'POST' && path.startsWith('/employer/attendance/')) {
    const isPinOrFace = path.endsWith('/pin') || path.endsWith('/face');
    const user = await requireCurrentUser(isPinOrFace ? null : 'EMPLOYER');

    const empSnap = body.employeeId
      ? await getDoc(doc(db, 'employees', String(body.employeeId)))
      : null;
    const empData = empSnap && empSnap.exists() ? { id: empSnap.id, ...empSnap.data() } : null;

    if (path.endsWith('/face')) {
      if (!body.consentGiven) {
        throw createApiError(400, 'Informed biometric consent is required.');
      }
      if (!body.allowDemoBypass) {
        const err = createApiError(
          400,
          'Biometric verification service not configured. Enable Sandbox Test Mode or use 4-digit PIN.'
        );
        err.data.code = 'SERVICE_NOT_CONFIGURED';
        err.data.guidance = 'Use the Sandbox Test Mode toggle or switch to PIN Verification.';
        throw err;
      }
    }

    if (path.endsWith('/pin')) {
      const expectedPin = empData?.pin || '1234';
      if (String(body.pin || '').trim() !== String(expectedPin)) {
        throw createApiError(401, 'Invalid 4-digit security PIN.');
      }
    }

    const nowDate = new Date();
    const nowIso = nowDate.toISOString();
    const todayKey = `${nowDate.getFullYear()}-${String(nowDate.getMonth() + 1).padStart(2, '0')}-${String(nowDate.getDate()).padStart(2, '0')}`;
    const targetDate = String(body.date || todayKey).slice(0, 10);
    if (targetDate !== todayKey) {
      throw createApiError(
        400,
        `Real-time attendance can only be marked for today (${todayKey}). Selected date ${targetDate} is locked.`
      );
    }

    const combineDateAndTime = (dateStr, rawTime) => {
      if (!rawTime) return null;
      const val = String(rawTime).trim();
      if (/^\d{2}:\d{2}(:\d{2})?$/.test(val)) {
        const timePart = val.length === 5 ? `${val}:00` : val;
        return new Date(`${dateStr}T${timePart}`).toISOString();
      }
      const parsed = new Date(val);
      return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
    };

    const isPunchOut = body.action === 'PUNCH_OUT';
    const targetEmployeeId = empData?.id || String(body.employeeId || user.id);
    const targetEmployerId = empData?.employerId || user.id;
    const isManual = !path.includes('face') && !path.includes('pin');

    const allRecords = await getAllDocs('attendanceRecords');
    let existingRecord = allRecords.find(
      (r) =>
        String(r.employerId) === String(targetEmployerId) &&
        String(r.employeeId) === String(targetEmployeeId) &&
        String(r.date || '').slice(0, 10) === targetDate
    );
    let recordId = existingRecord ? existingRecord.id : makeId('att');

    const resolvedStatus = body.status || existingRecord?.status || 'PRESENT';
    const dailyWageSnapshot = Math.max(0, Number(empData?.dailyWage ?? existingRecord?.dailyWage ?? 0) || 0);
    const overtimeRateSnapshot = Math.max(
      0,
      Number(empData?.overtimeRate ?? existingRecord?.overtimeRate ?? 0) || 0
    );
    const standardHoursSnapshot = Math.max(
      1,
      Number(empData?.standardHours ?? existingRecord?.standardHours ?? 9) || 9
    );

    const defaultCheckIn =
      isManual && resolvedStatus === 'ABSENT'
        ? null
        : isPunchOut
          ? existingRecord?.checkInTime ||
            combineDateAndTime(targetDate, empData?.shiftStart || '09:30') ||
            nowIso
          : combineDateAndTime(targetDate, body.checkInTime || empData?.shiftStart) ||
            existingRecord?.checkInTime ||
            (isManual ? null : nowIso);
    const defaultCheckOut =
      isManual && resolvedStatus === 'ABSENT'
        ? null
        : isPunchOut
          ? nowIso
          : body.checkOutTime !== undefined
            ? combineDateAndTime(targetDate, body.checkOutTime)
            : isManual
              ? combineDateAndTime(targetDate, empData?.shiftEnd) || existingRecord?.checkOutTime || null
              : existingRecord?.checkOutTime || null;

    let computedWorkedHours = 0;
    if (defaultCheckIn && defaultCheckOut && resolvedStatus !== 'ABSENT') {
      const diffHrs = (new Date(defaultCheckOut).getTime() - new Date(defaultCheckIn).getTime()) / 3600000;
      if (diffHrs > 0) {
        computedWorkedHours = Math.round(diffHrs * 100) / 100;
      }
    }

    const explicitOtProvided =
      body.overtimeHours !== undefined && body.overtimeHours !== '' && body.overtimeHours !== null;
    const autoOt =
      computedWorkedHours > standardHoursSnapshot
        ? Math.round((computedWorkedHours - standardHoursSnapshot) * 100) / 100
        : 0;
    const overtimeHours =
      resolvedStatus === 'ABSENT'
        ? 0
        : explicitOtProvided
          ? Math.max(Number(body.overtimeHours) || 0, autoOt)
          : autoOt > 0
            ? autoOt
            : Math.max(0, Number(existingRecord?.overtimeHours ?? 0) || 0);

    const record = {
      ...(existingRecord || {}),
      id: recordId,
      employerId: targetEmployerId,
      employeeId: targetEmployeeId,
      employee: empData
        ? {
          id: empData.id,
          employeeCode: empData.employeeCode,
          fullName: empData.fullName,
          mobile: empData.mobile || empData.phone || '',
          address: empData.address || '',
          shiftStart: empData.shiftStart || '09:30',
          shiftEnd: empData.shiftEnd || '18:30',
          standardHours: standardHoursSnapshot,
          department: empData.department || 'Staff',
          dailyWage: dailyWageSnapshot,
          overtimeRate: overtimeRateSnapshot,
          employer: empData.employer || {
            companyName: user.employerProfile?.companyName || user.fullName,
          },
        }
        : {
          id: user.id,
          employeeCode: 'SELF-01',
          fullName: user.fullName,
          mobile: '',
          address: '',
          shiftStart: '09:30',
          shiftEnd: '18:30',
          standardHours: 9,
          department: 'Staff',
          dailyWage: 0,
          overtimeRate: 0,
          employer: { companyName: user.employerProfile?.companyName || 'NextHire Demo' },
        },
      date: targetDate,
      checkInTime: defaultCheckIn,
      checkOutTime: defaultCheckOut,
      workedHours: computedWorkedHours,
      standardHours: standardHoursSnapshot,
      status: resolvedStatus,
      overtimeHours,
      dailyWage: dailyWageSnapshot,
      overtimeRate: overtimeRateSnapshot,
      method: path.includes('face') ? 'FACE_VERIFICATION' : path.includes('pin') ? 'PIN' : 'MANUAL',
      recordedBy: user.fullName || 'Manager',
      notes: body.notes ?? existingRecord?.notes ?? '',
      livenessScore: path.includes('face') ? 0.96 : null,
      corrections: existingRecord?.corrections || [],
      verified: true,
      createdAt: existingRecord?.createdAt || nowIso,
      updatedAt: nowIso,
    };
    await setDoc(doc(db, 'attendanceRecords', recordId), sanitize(record), { merge: true });
    return {
      success: true,
      message: existingRecord
        ? `Attendance updated to ${resolvedStatus} for ${targetDate}.`
        : `${record.method.replace('_', ' ')} attendance recorded successfully.`,
      record,
    };
  }

// ================== ADMIN ==================
if (path.startsWith('/admin/')) {
  await requireCurrentUser('ADMIN');
  await seedCatalogIfEmpty();
}

if (method === 'GET' && path === '/admin/dashboard') {
  const [users, posters, jobs, apps, payments, categories] = await Promise.all([
    getAllUsersForAdmin(),
    getAllDocs('posters'),
    getAllDocs('jobs'),
    getAllDocs('applications'),
    getAllDocs('payments'),
    getAllDocs('categories'),
  ]);

  const successfulPayments = payments.filter((p) => p.status === 'SUCCESS');
  const totalRevenue = successfulPayments.reduce((sum, p) => sum + (p.amount || 0) / 100, 0);
  const sortNewest = (arr) =>
    [...arr].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

  return {
    success: true,
    metrics: {
      totalUsers: users.length,
      totalSeekers: users.filter((u) => u.role === 'SEEKER').length,
      totalEmployers: posters.length,
      pendingEmployers: posters.filter((p) => p.verificationStatus === 'PENDING').length,
      totalJobs: jobs.length,
      activeJobs: jobs.filter((j) => j.status === 'ACTIVE').length,
      pendingJobs: jobs.filter((j) => j.status === 'PENDING').length,
      totalApplications: apps.length,
      paidJobs: jobs.filter((j) => j.isPaid).length,
      paidJobOrders: successfulPayments.length,
      totalRevenue,
      totalRevenueInr: totalRevenue,
    },
    revenueChartData: [{ month: 'Current', revenue: totalRevenue }],
    categoryDistribution: categories.map((c) => ({
      name: c.name,
      count: jobs.filter((j) => String(j.categoryId) === String(c.id)).length,
    })),
    recentUsers: sortNewest(users).slice(0, 5),
    recentPayments: sortNewest(payments).slice(0, 5),
  };
}

if (method === 'GET' && path === '/admin/users') {
  const users = await getAllUsersForAdmin();
  const roleFilter = params.get('role') || '';
  const statusFilter = params.get('status') || '';
  const q = (params.get('q') || '').toLowerCase().trim();
  const page = parseInt(params.get('page') || '1', 10) || 1;
  const limitNum = parseInt(params.get('limit') || '12', 10) || 12;

  const filtered = users.filter((u) => {
    if (roleFilter && u.role !== roleFilter) return false;
    if (statusFilter === 'ACTIVE' && u.isActive === false) return false;
    if (statusFilter === 'SUSPENDED' && u.isActive !== false) return false;
    if (q && !(`${u.fullName} ${u.email} ${u.phone || ''}`).toLowerCase().includes(q)) return false;
    return true;
  });

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / limitNum));
  const paged = filtered.slice((page - 1) * limitNum, page * limitNum);

  return {
    success: true,
    users: paged,
    data: paged,
    pagination: { total, page, limit: limitNum, totalPages },
  };
}

if (method === 'PUT' && /^\/admin\/users\/[^/]+\/status$/.test(path)) {
  const uid = path.split('/')[3];
  await updateDoc(doc(db, 'users', uid), { isActive: Boolean(body.isActive) });
  return { success: true, message: 'User status updated.' };
}

if (method === 'GET' && path === '/admin/employers') {
  const [posters, jobs, users] = await Promise.all([
    getAllDocs('posters'),
    getAllDocs('jobs'),
    getAllUsersForAdmin(),
  ]);
  const statusFilter = params.get('status') || '';
  const userById = new Map(users.map((u) => [String(u.id), u]));

  const data = posters
    .filter((p) => (!statusFilter ? true : p.verificationStatus === statusFilter))
    .map((p) => {
      const owner = userById.get(String(p.userId || p.id));
      return {
        ...p,
        user: owner
          ? { fullName: owner.fullName, email: owner.email, phone: owner.phone }
          : { fullName: p.fullName || p.companyName, email: p.businessEmail || p.email, phone: p.businessPhone || p.phone },
        _count: { jobs: jobs.filter((j) => String(j.employerId) === String(p.id)).length },
      };
    });
  return { success: true, data };
}

if (method === 'PUT' && /^\/admin\/employers\/[^/]+\/review$/.test(path)) {
  const empId = path.split('/')[3];
  await updateDoc(doc(db, 'posters', empId), {
    verificationStatus: body.status,
    verificationNotes: body.notes || '',
    verifiedAt: new Date().toISOString(),
  });
  return { success: true, message: 'Employer verification updated.' };
}

if (method === 'GET' && path === '/admin/jobs') {
  const allJobs = await getAllDocs('jobs');
  const statusFilter = params.get('status') || '';
  const q = (params.get('q') || '').toLowerCase().trim();
  const page = parseInt(params.get('page') || '1', 10) || 1;
  const limitNum = parseInt(params.get('limit') || '12', 10) || 12;

  const filtered = allJobs
    .filter((j) => {
      if (statusFilter && j.status !== statusFilter) return false;
      if (q && !(`${j.title} ${j.companyName || ''} ${j.location || ''}`).toLowerCase().includes(q)) return false;
      return true;
    })
    .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / limitNum));
  const paged = filtered.slice((page - 1) * limitNum, page * limitNum);

  return {
    success: true,
    jobs: paged,
    data: paged,
    pagination: { total, page, limit: limitNum, totalPages },
  };
}

if (method === 'PUT' && /^\/admin\/jobs\/[^/]+\/moderation$/.test(path)) {
  const jobId = path.split('/')[3];
  await updateDoc(doc(db, 'jobs', jobId), sanitize(body));
  return { success: true, message: 'Job moderation updated.' };
}

if (method === 'POST' && path === '/admin/categories') {
  const id = makeId('cat');
  const slug = (body.name || 'category').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const category = { id, ...sanitize(body), slug, createdAt: new Date().toISOString() };
  await setDoc(doc(db, 'categories', id), category);
  return { success: true, message: 'Category created.', category };
}

if (method === 'PUT' && /^\/admin\/categories\/[^/]+$/.test(path)) {
  const catId = path.split('/')[3];
  await updateDoc(doc(db, 'categories', catId), sanitize(body));
  return { success: true, message: 'Category updated.' };
}

if (method === 'DELETE' && /^\/admin\/categories\/[^/]+$/.test(path)) {
  const catId = path.split('/')[3];
  await deleteDoc(doc(db, 'categories', catId));
  return { success: true, message: 'Category deleted.' };
}

if (method === 'GET' && path === '/admin/plans') {
  const list = await getNormalizedPlans();
  return { success: true, plans: list, data: list };
}

if (method === 'POST' && path === '/admin/plans') {
  const name = String(body.name || '').trim();
  const code = String(body.code || 'CUSTOM').trim().toUpperCase();
  const price = Math.max(0, Number(body.price) || 0);
  const jobPostingLimit = Math.max(1, Number(body.jobPostingLimit) || 1);
  const employeeLimit = Math.max(0, Number(body.employeeLimit ?? 3) || 0);
  const validityDays = Math.max(1, Number(body.validityDays) || 30);
  const featuredJobs = Math.max(0, Number(body.featuredJobs) || 0);
  if (!name) {
    throw createApiError(400, 'Plan display name is required.');
  }
  const features = Array.isArray(body.features) && body.features.length > 0
    ? body.features
    : [
        `${jobPostingLimit} Active Job Post${jobPostingLimit > 1 ? 's' : ''}`,
        `Add Up to ${employeeLimit} Employee${employeeLimit === 1 ? '' : 's'}`,
        ...(featuredJobs > 0 ? [`${featuredJobs} Featured Job Badge${featuredJobs > 1 ? 's' : ''}`] : []),
      ];

  const id = String(Date.now());
  const plan = {
    id,
    name,
    code,
    price,
    jobPostingLimit,
    employeeLimit,
    validityDays,
    featuredJobs,
    isActive: body.isActive !== false,
    isPopular: Boolean(body.isPopular),
    features: JSON.stringify(features),
    createdAt: new Date().toISOString(),
  };
  await setDoc(doc(db, 'plans', id), sanitize(plan));
  return { success: true, message: `Plan "${name}" created.`, plan: normalizePlanRecord(plan) };
}

if (method === 'PUT' && /^\/admin\/plans\/[^/]+$/.test(path)) {
  const planId = String(path.split('/')[3]);
  const prevSnap = await getDoc(doc(db, 'plans', planId)).catch(() => null);
  const prevPlan = prevSnap && prevSnap.exists() ? prevSnap.data() : {};
  const oldJobLimit = Math.max(1, Number(prevPlan.jobPostingLimit) || 1);
  const oldEmpLimit = Math.max(0, Number(prevPlan.employeeLimit ?? 3) || 0);
  const oldFeaturedLimit = Math.max(0, Number(prevPlan.featuredJobs) || 0);

  const jobPostingLimit = Math.max(1, Number(body.jobPostingLimit) || 1);
  const employeeLimit = Math.max(0, Number(body.employeeLimit ?? 0) || 0);
  const validityDays = Math.max(1, Number(body.validityDays ?? prevPlan.validityDays ?? 30) || 30);
  const featuredJobs = Math.max(0, Number(body.featuredJobs) || 0);
  const price = Math.max(0, Number(body.price) || 0);

  const featuresList = Array.isArray(body.features) && body.features.length > 0
    ? body.features
    : typeof body.features === 'string' && body.features.trim()
      ? body.features.split('\n').map((l) => l.trim()).filter(Boolean)
      : [
          `${jobPostingLimit} Active Job Post${jobPostingLimit > 1 ? 's' : ''}`,
          `Add Up to ${employeeLimit} Employee${employeeLimit === 1 ? '' : 's'}`,
          ...(featuredJobs > 0 ? [`${featuredJobs} Featured Job Badge${featuredJobs > 1 ? 's' : ''}`] : []),
        ];

  const payload = {
    id: planId,
    name: String(body.name || 'Plan').trim(),
    code: String(body.code || 'CUSTOM').trim().toUpperCase(),
    price,
    jobPostingLimit,
    employeeLimit,
    validityDays,
    featuredJobs,
    isActive: body.isActive !== false,
    isPopular: Boolean(body.isPopular),
    features: JSON.stringify(featuresList),
    updatedAt: new Date().toISOString(),
  };
  await setDoc(doc(db, 'plans', planId), sanitize(payload), { merge: true });

  // Sync updated plan quotas & display name to active posters on this plan in real time
  try {
    const allPosters = await getAllDocs('posters');
    const affected = allPosters.filter(
      (p) =>
        p.hasActiveSubscription &&
        (String(p.subscriptionPlanId || '') === planId ||
          (prevPlan.code && String(p.subscriptionPlanCode || '') === String(prevPlan.code)))
    );
    await Promise.all(
      affected.map((p) => {
        const jobDelta = jobPostingLimit - oldJobLimit;
        const empDelta = employeeLimit - oldEmpLimit;
        const featDelta = featuredJobs - oldFeaturedLimit;
        return setDoc(
          doc(db, 'posters', String(p.id)),
          {
            subscriptionPlanId: planId,
            subscriptionPlan: payload.name,
            subscriptionPlanCode: payload.code,
            creditsRemaining: Math.max(0, (Number(p.creditsRemaining) || 0) + jobDelta),
            employeeLimit: Math.max(0, (Number(p.employeeLimit) || 0) + empDelta),
            featuredCreditsRemaining: Math.max(
              0,
              (Number(p.featuredCreditsRemaining) || 0) + featDelta
            ),
            updatedAt: new Date().toISOString(),
          },
          { merge: true }
        );
      })
    );
  } catch (syncErr) {
    console.warn('[Admin Plan Sync] Poster sync skipped:', syncErr?.message);
  }

  return { success: true, message: 'Plan configuration updated.', plan: normalizePlanRecord(payload) };
}

if (method === 'DELETE' && /^\/admin\/plans\/[^/]+$/.test(path)) {
  const planId = String(path.split('/')[3]);
  await deleteDoc(doc(db, 'plans', planId));
  return { success: true, message: 'Plan deleted.' };
}

if (method === 'GET' && path === '/admin/transactions') {
  const payments = await getAllDocs('payments');
  return { success: true, data: payments };
}

if (method === 'GET' && path === '/admin/cms') {
  const cmsDocs = await getAllDocs('cms');
  const slides = cmsDocs
    .filter((d) => d.docType === 'carousel_slide')
    .sort((a, b) => (a.orderIndex || 0) - (b.orderIndex || 0));
  const promoVideo = cmsDocs.find((d) => d.id === 'promo_video') || null;
  return { success: true, slides, promoVideo };
}

if (method === 'PUT' && path === '/admin/cms/video') {
  await setDoc(
    doc(db, 'cms', 'promo_video'),
    { ...sanitize(body), docType: 'promo_video' },
    { merge: true }
  );
  return { success: true, message: 'Promotional video updated.' };
}

if (method === 'PUT' && /^\/admin\/cms\/carousel\/[^/]+$/.test(path)) {
  const slideId = path.split('/')[4];
  const docId = slideId.startsWith('slide_') ? slideId : `slide_${slideId}`;
  await setDoc(
    doc(db, 'cms', docId),
    { ...sanitize(body), docType: 'carousel_slide' },
    { merge: true }
  );
  return { success: true, message: 'Carousel slide updated.' };
}

if (method === 'GET' && path === '/admin/reports') {
  const [reports, jobs] = await Promise.all([getAllDocs('reports'), getAllDocs('jobs')]);
  const jobById = new Map(jobs.map((j) => [String(j.id), j]));
  const data = reports.map((r) => {
    const job = jobById.get(String(r.jobId));
    return {
      ...r,
      job: job ? { title: job.title, companyName: job.companyName } : { title: `Job #${r.jobId}`, companyName: '' },
    };
  });
  return { success: true, data };
}

if (method === 'PUT' && /^\/admin\/reports\/[^/]+\/resolve$/.test(path)) {
  const reportId = path.split('/')[3];
  const repRef = doc(db, 'reports', reportId);
  const repSnap = await getDoc(repRef);
  await updateDoc(repRef, { status: body.status || 'RESOLVED' });
  if (body.action === 'FLAG_JOB' && repSnap.exists()) {
    await updateDoc(doc(db, 'jobs', String(repSnap.data().jobId)), { status: 'FLAGGED' }).catch(() => { });
  }
  return { success: true, message: 'Report updated.' };
}

if (method === 'GET' && path === '/admin/attendance') {
  const records = await getAllDocs('attendanceRecords');
  return {
    success: true,
    data: records.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)),
  };
}

if (method === 'GET' && /^\/admin\/export\/[^/]+$/.test(path)) {
  const entity = path.split('/')[3];
  const collectionMap = {
    users: 'users',
    jobs: 'jobs',
    applications: 'applications',
    payments: 'payments',
  };
  const rows = await getAllDocs(collectionMap[entity] || 'users');
  const headers = rows.length > 0 ? Object.keys(rows[0]).filter((k) => typeof rows[0][k] !== 'object') : ['id'];
  const csvLines = [
    headers.join(','),
    ...rows.map((r) =>
      headers.map((h) => `"${String(r[h] ?? '').replace(/"/g, '""')}"`).join(',')
    ),
  ];
  return new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
}

// ================== NOTIFICATIONS ==================
if (method === 'GET' && path === '/notifications') {
  const user = await requireCurrentUser();
  const snap = await getDocs(
    query(collection(db, 'notifications'), where('userId', '==', user.id))
  );
  const data = snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  return { success: true, data };
}

if (method === 'PUT' && path === '/notifications/read-all') {
  const user = await requireCurrentUser();
  const snap = await getDocs(
    query(collection(db, 'notifications'), where('userId', '==', user.id))
  );
  const batch = writeBatch(db);
  snap.docs.forEach((d) => batch.update(d.ref, { isRead: true }));
  await batch.commit();
  return { success: true, message: 'Notifications marked as read.' };
}

throw createApiError(404, `Endpoint ${path} not found.`);
}
