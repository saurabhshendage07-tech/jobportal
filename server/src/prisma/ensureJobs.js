const ADDITIONAL_JOBS = [
  {
    categorySlug: 'technology-engineering',
    employerMatch: 'Apex',
    title: 'Backend Node.js & Microservices Engineer',
    description:
      'Build high-throughput distributed APIs, event-driven workers, and real-time notification pipelines powering thousands of concurrent recruitment workflows.',
    responsibilities:
      '• Design resilient Node.js/Express REST microservices backed by MySQL and Prisma.\n• Implement background job queues, caching layers, and API rate limiting.\n• Collaborate with frontend engineers to deliver clean, documented endpoints.',
    qualifications:
      '• 2+ years production experience with Node.js, Express, and SQL databases.\n• Familiarity with Docker, JWT authentication, and automated API testing.',
    minSalary: 1200000,
    maxSalary: 1800000,
    location: 'Pune, Maharashtra (Hybrid)',
    workplaceType: 'HYBRID',
    employmentType: 'FULL_TIME',
    experienceMin: 2,
    experienceMax: 5,
    openings: 3,
    isFeatured: false,
    viewsCount: 164,
    skills: ['Node.js', 'Express.js', 'MySQL', 'Prisma ORM', 'Docker', 'REST APIs'],
    questions: [
      { question: 'How many years of experience do you have building Node.js REST APIs?', questionType: 'text' },
      { question: 'Are you available for hybrid work in Pune?', questionType: 'yes_no' },
    ],
  },
  {
    categorySlug: 'technology-engineering',
    employerMatch: 'Apex',
    title: 'Frontend React.js & TypeScript Developer',
    description:
      'Craft responsive, accessible, high-performance web applications using React, Vite, Bootstrap 5, and modern state management patterns.',
    responsibilities:
      '• Build reusable UI components and interactive candidate/employer dashboards.\n• Optimize bundle size, rendering performance, and cross-browser responsiveness.\n• Partner with UI/UX designers to turn Figma specs into pixel-accurate interfaces.',
    qualifications:
      '• 2+ years working with React, JavaScript/TypeScript, and CSS frameworks.\n• Strong understanding of REST API integration and browser debugging.',
    minSalary: 1000000,
    maxSalary: 1600000,
    location: 'Bengaluru / Remote',
    workplaceType: 'REMOTE',
    employmentType: 'FULL_TIME',
    experienceMin: 2,
    experienceMax: 5,
    openings: 2,
    isFeatured: false,
    viewsCount: 142,
    skills: ['React.js', 'TypeScript', 'Bootstrap 5', 'Vite', 'JavaScript', 'CSS3'],
    questions: [
      { question: 'Share a link to a React project or portfolio you are proud of.', questionType: 'text' },
    ],
  },
  {
    categorySlug: 'technology-engineering',
    employerMatch: 'Apex',
    title: 'Python AI & Machine Learning Engineer',
    description:
      'Build intelligent candidate-to-job matching engines, resume parsing NLP pipelines, and skill recommendation models at scale.',
    responsibilities:
      '• Develop NLP extraction and semantic ranking pipelines using Python and PyTorch.\n• Deploy and monitor low-latency inference services in production.\n• Run offline evaluation benchmarks to continuously improve match precision.',
    qualifications:
      '• 3+ years experience in Python, Machine Learning, NLP, and SQL.\n• Hands-on experience deploying FastAPI/Docker ML services.',
    minSalary: 1400000,
    maxSalary: 2200000,
    location: 'Hyderabad, Telangana',
    workplaceType: 'HYBRID',
    employmentType: 'FULL_TIME',
    experienceMin: 3,
    experienceMax: 6,
    openings: 2,
    isFeatured: true,
    viewsCount: 215,
    skills: ['Python', 'Machine Learning', 'NLP', 'PyTorch', 'FastAPI', 'SQL'],
    questions: [
      { question: 'Have you deployed NLP or transformer models in production?', questionType: 'yes_no' },
    ],
  },
  {
    categorySlug: 'technology-engineering',
    employerMatch: 'Apex',
    title: 'Software Engineering Intern (Full Stack)',
    description:
      'Join our engineering mentorship track for a 6-month paid internship working alongside senior engineers on live React & Node.js features.',
    responsibilities:
      '• Ship frontend UI enhancements and unit-tested API endpoints with mentor guidance.\n• Participate in daily standups, sprint demos, and code reviews.',
    qualifications:
      '• Final-year B.Tech/MCA/B.Sc CS student or recent graduate.\n• Foundational knowledge of JavaScript, React, or Node.js.',
    minSalary: 360000,
    maxSalary: 480000,
    location: 'Remote (India)',
    workplaceType: 'REMOTE',
    employmentType: 'INTERNSHIP',
    experienceMin: 0,
    experienceMax: 1,
    openings: 5,
    isFeatured: false,
    viewsCount: 310,
    skills: ['JavaScript', 'React.js', 'Node.js', 'Git', 'HTML/CSS'],
    questions: [
      { question: 'Are you available full-time for a 6-month internship?', questionType: 'yes_no' },
    ],
  },
  {
    categorySlug: 'design-creative',
    employerMatch: 'Apex',
    title: 'Motion & Brand Visual Designer',
    description:
      'Shape NextHire campaign visuals, interactive product walkthroughs, and marketing design assets across web and social channels.',
    responsibilities:
      '• Create crisp product explainer graphics, micro-animations, and brand illustrations.\n• Maintain visual consistency across landing pages and digital ads.',
    qualifications:
      '• 2+ years in visual design, motion graphics, or digital branding.\n• Proficiency in Figma, After Effects, or Illustrator.',
    minSalary: 800000,
    maxSalary: 1300000,
    location: 'Mumbai, Maharashtra',
    workplaceType: 'HYBRID',
    employmentType: 'FULL_TIME',
    experienceMin: 2,
    experienceMax: 5,
    openings: 1,
    isFeatured: false,
    viewsCount: 97,
    skills: ['Figma', 'Motion Design', 'Branding', 'UI Design', 'Illustration'],
    questions: [
      { question: 'Please provide your Dribbble/Behance or portfolio URL.', questionType: 'text' },
    ],
  },
  {
    categorySlug: 'healthcare-life-sciences',
    employerMatch: 'Zenith',
    title: 'Hospital Operations & Quality Assurance Lead',
    description:
      'Drive NABH quality standards, clinical workflow audits, and patient experience KPIs across multi-speciality hospital facilities.',
    responsibilities:
      '• Conduct weekly clinical compliance audits and staff readiness reviews.\n• Coordinate cross-functional process improvements with nursing and medical heads.',
    qualifications:
      '• MHA or Postgraduate degree in Healthcare Management.\n• 3+ years in hospital quality and operations.',
    minSalary: 1100000,
    maxSalary: 1600000,
    location: 'Pune, Maharashtra',
    workplaceType: 'ONSITE',
    employmentType: 'FULL_TIME',
    experienceMin: 3,
    experienceMax: 7,
    openings: 2,
    isFeatured: false,
    viewsCount: 84,
    skills: ['Healthcare Operations', 'NABH Standards', 'Quality Audit', 'SOP Design'],
    questions: [
      { question: 'Do you have direct experience with NABH accreditation audits?', questionType: 'yes_no' },
    ],
  },
  {
    categorySlug: 'banking-financial-services',
    employerMatch: 'Zenith',
    title: 'FinTech Compliance & Audit Specialist',
    description:
      'Oversee payment reconciliation, GST invoicing compliance, and regulatory risk reviews across enterprise billing workflows.',
    responsibilities:
      '• Audit Razorpay/UPI settlement ledgers and automate monthly tax reporting.\n• Draft internal controls and partner with external statutory auditors.',
    qualifications:
      '• B.Com/CA Inter/MBA Finance with 2+ years in FinTech or corporate audit.\n• Strong Excel, SQL, and reconciliation skills.',
    minSalary: 900000,
    maxSalary: 1400000,
    location: 'Mumbai, Maharashtra',
    workplaceType: 'HYBRID',
    employmentType: 'FULL_TIME',
    experienceMin: 2,
    experienceMax: 5,
    openings: 1,
    isFeatured: false,
    viewsCount: 79,
    skills: ['Compliance', 'Financial Audit', 'GST', 'Payment Reconciliation', 'Excel'],
    questions: [],
  },
  {
    categorySlug: 'sales-marketing',
    employerMatch: 'Apex',
    title: 'Enterprise B2B Account Executive',
    description:
      'Partner with HR Directors and CHROs across India to onboard enterprise clients onto our recruitment and workforce attendance platform.',
    responsibilities:
      '• Own full-cycle B2B SaaS sales from product demo to contract closure.\n• Exceed quarterly ARR targets and build long-term enterprise partnerships.',
    qualifications:
      '• 3+ years of B2B SaaS or HRTech enterprise sales experience.\n• Proven track record closing mid-market and enterprise deals.',
    minSalary: 1200000,
    maxSalary: 2000000,
    location: 'Delhi NCR (Hybrid)',
    workplaceType: 'HYBRID',
    employmentType: 'FULL_TIME',
    experienceMin: 3,
    experienceMax: 7,
    openings: 2,
    isFeatured: true,
    viewsCount: 138,
    skills: ['Enterprise Sales', 'B2B SaaS', 'Negotiation', 'CRM', 'Lead Generation'],
    questions: [
      { question: 'What is the largest annual SaaS deal size you have closed?', questionType: 'text' },
    ],
  },
  {
    categorySlug: 'human-resources-talent',
    employerMatch: 'Apex',
    title: 'Senior Technical Recruiter & Talent Partner',
    description:
      'Lead end-to-end engineering and product hiring for fast-growing technology teams using structured screening and candidate experience excellence.',
    responsibilities:
      '• Source, screen, and pipeline top engineering talent across India.\n• Partner with hiring managers to calibrate interview rubrics and reduce time-to-hire.',
    qualifications:
      '• 3+ years in technical recruitment for software/SaaS companies.\n• Hands-on experience with ATS pipelines and structured interviewing.',
    minSalary: 900000,
    maxSalary: 1400000,
    location: 'Bengaluru, Karnataka',
    workplaceType: 'HYBRID',
    employmentType: 'FULL_TIME',
    experienceMin: 3,
    experienceMax: 6,
    openings: 2,
    isFeatured: true,
    viewsCount: 152,
    skills: ['Technical Recruiting', 'ATS', 'Sourcing', 'Stakeholder Management', 'HR Ops'],
    questions: [
      { question: 'How many engineering roles have you closed in the last 12 months?', questionType: 'text' },
    ],
  },
  {
    categorySlug: 'supply-chain-logistics',
    employerMatch: 'Zenith',
    title: 'Supply Chain & Cold-Chain Operations Manager',
    description:
      'Optimize medical inventory distribution, warehouse SLA adherence, and regional fleet routing across Western India.',
    responsibilities:
      '• Monitor cold-chain dispatch accuracy and vendor on-time delivery metrics.\n• Lead a 25-member regional logistics & warehouse operations team.',
    qualifications:
      '• 4+ years in healthcare or enterprise supply chain logistics.\n• Strong analytical, ERP, and vendor negotiation skills.',
    minSalary: 1000000,
    maxSalary: 1500000,
    location: 'Pune, Maharashtra',
    workplaceType: 'ONSITE',
    employmentType: 'FULL_TIME',
    experienceMin: 4,
    experienceMax: 8,
    openings: 1,
    isFeatured: false,
    viewsCount: 68,
    skills: ['Supply Chain', 'Logistics', 'Inventory Management', 'Fleet Ops', 'ERP'],
    questions: [],
  },
  {
    categorySlug: 'customer-success-support',
    employerMatch: 'Apex',
    title: 'Enterprise Customer Success Manager',
    description:
      'Ensure smooth onboarding, high product adoption, and renewal growth for employer accounts using NextHire ATS and workforce attendance.',
    responsibilities:
      '• Lead onboarding kickoffs, quarterly business reviews, and training workshops.\n• Act as the voice of the customer with product and engineering teams.',
    qualifications:
      '• 2+ years in B2B SaaS Customer Success or Account Management.\n• Excellent communication and problem-solving skills.',
    minSalary: 800000,
    maxSalary: 1250000,
    location: 'Remote (India)',
    workplaceType: 'REMOTE',
    employmentType: 'FULL_TIME',
    experienceMin: 2,
    experienceMax: 5,
    openings: 2,
    isFeatured: false,
    viewsCount: 112,
    skills: ['Customer Success', 'SaaS Onboarding', 'Account Management', 'Communication'],
    questions: [
      { question: 'Have you managed B2B SaaS onboarding and renewals before?', questionType: 'yes_no' },
    ],
  },
];

const DEFAULT_CATEGORIES = [
  { name: 'Technology & Engineering', slug: 'technology-engineering', icon: 'bi-code-slash', description: 'Software engineering, DevOps, Cloud, AI & Data Science' },
  { name: 'Healthcare & Life Sciences', slug: 'healthcare-life-sciences', icon: 'bi-heart-pulse', description: 'Doctors, Nurses, Pharmaceuticals, Clinical Research' },
  { name: 'Banking & Financial Services', slug: 'banking-financial-services', icon: 'bi-cash-coin', description: 'Investment banking, Accounting, FinTech, Risk analysis' },
  { name: 'Design & Creative', slug: 'design-creative', icon: 'bi-palette', description: 'UI/UX Design, Product Design, Graphic Design, Animation' },
  { name: 'Sales & Marketing', slug: 'sales-marketing', icon: 'bi-megaphone', description: 'Digital Marketing, Enterprise Sales, SEO, Growth Hacking' },
  { name: 'Human Resources & Talent', slug: 'human-resources-talent', icon: 'bi-people', description: 'HR Operations, Recruitment, Talent Acquisition, Payroll' },
  { name: 'Supply Chain & Logistics', slug: 'supply-chain-logistics', icon: 'bi-truck', description: 'Operations management, Warehousing, Fleet management' },
  { name: 'Customer Success & Support', slug: 'customer-success-support', icon: 'bi-headset', description: 'Technical Support, Customer Relations, Helpdesk' },
];

const DEFAULT_SLIDES = [
  {
    title: 'Accelerate Your Professional Career With Top Employers',
    subtitle: 'Discover over 1,500+ verified tech, healthcare, and engineering opportunities tailored to your skills.',
    imageUrl: 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=1600&q=80',
    ctaText: 'Explore Verified Jobs',
    ctaLink: '/jobs',
    orderIndex: 1,
    isActive: true,
  },
  {
    title: 'Empower Your Business With Pre-Screened Top 1% Talent',
    subtitle: 'Post high-impact vacancies with instant screening, interview coordination, and seamless attendance tracking.',
    imageUrl: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=1600&q=80',
    ctaText: 'Post a Job Today',
    ctaLink: '/pricing',
    orderIndex: 2,
    isActive: true,
  },
  {
    title: 'Smart Hiring & Automated Workforce Attendance Management',
    subtitle: 'Experience modern recruitment workflows backed by biometric verification, instant notifications, and audit-grade records.',
    imageUrl: 'https://images.unsplash.com/photo-1551836022-d5d88e9218df?auto=format&fit=crop&w=1600&q=80',
    ctaText: 'Learn How It Works',
    ctaLink: '/#how-it-works',
    orderIndex: 3,
    isActive: true,
  },
];

/**
 * Idempotently ensure base categories/slides and additional demo jobs exist
 * without modifying or deleting any existing records.
 */
async function ensureAdditionalJobs(prisma) {
  if (prisma.jobCategory && prisma.jobCategory.count) {
    const catCount = await prisma.jobCategory.count();
    if (catCount === 0 && prisma.jobCategory.createMany) {
      await prisma.jobCategory.createMany({ data: DEFAULT_CATEGORIES });
    }
  }

  if (prisma.carouselSlide && prisma.carouselSlide.count) {
    const slideCount = await prisma.carouselSlide.count();
    if (slideCount === 0 && prisma.carouselSlide.createMany) {
      await prisma.carouselSlide.createMany({ data: DEFAULT_SLIDES });
    }
  }

  const [categories, employers, existingJobs] = await Promise.all([
    prisma.jobCategory.findMany(),
    prisma.employerProfile.findMany({ where: { verificationStatus: 'APPROVED' } }),
    prisma.job.findMany({ select: { title: true } }),
  ]);

  if (categories.length === 0 || employers.length === 0) {
    return 0;
  }

  const existingTitles = new Set(existingJobs.map((j) => j.title.toLowerCase()));
  const catBySlug = new Map(categories.map((c) => [c.slug, c]));
  const fallbackCategory = categories[0];

  const findEmployer = (hint) =>
    employers.find((e) => e.companyName.toLowerCase().includes(hint.toLowerCase())) || employers[0];

  let createdCount = 0;

  for (const spec of ADDITIONAL_JOBS) {
    if (existingTitles.has(spec.title.toLowerCase())) {
      continue;
    }

    const category = catBySlug.get(spec.categorySlug) || fallbackCategory;
    const employer = findEmployer(spec.employerMatch);

    const createdJob = await prisma.job.create({
      data: {
        employerId: employer.id,
        categoryId: category.id,
        title: spec.title,
        companyName: employer.companyName,
        description: spec.description,
        responsibilities: spec.responsibilities,
        qualifications: spec.qualifications,
        minSalary: spec.minSalary,
        maxSalary: spec.maxSalary,
        salaryCurrency: 'INR',
        location: spec.location,
        workplaceType: spec.workplaceType,
        employmentType: spec.employmentType,
        experienceMin: spec.experienceMin,
        experienceMax: spec.experienceMax,
        openings: spec.openings,
        deadline: new Date(Date.now() + 35 * 24 * 60 * 60 * 1000),
        contactEmail: employer.businessEmail || 'careers@nexthire.io',
        contactPhone: employer.businessPhone || '+91 80 4123 4567',
        applicationMethod: 'PORTAL',
        status: 'ACTIVE',
        isPaid: true,
        isFeatured: Boolean(spec.isFeatured),
        viewsCount: spec.viewsCount || 50,
      },
    });

    if (spec.skills && spec.skills.length > 0) {
      await prisma.jobSkill.createMany({
        data: spec.skills.map((name) => ({ jobId: createdJob.id, name })),
      });
    }

    if (spec.questions && spec.questions.length > 0) {
      await prisma.screeningQuestion.createMany({
        data: spec.questions.map((q) => ({
          jobId: createdJob.id,
          question: q.question,
          questionType: q.questionType || 'text',
          isRequired: true,
        })),
      });
    }

    createdCount += 1;
  }

  return createdCount;
}

module.exports = {
  ADDITIONAL_JOBS,
  ensureAdditionalJobs,
};
