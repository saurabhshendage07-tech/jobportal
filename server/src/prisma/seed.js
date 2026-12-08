const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const { ensureAdditionalJobs } = require('./ensureJobs');

const prisma = new PrismaClient();

async function main() {
  console.log('--- Starting Job Portal Database Seeding ---');

  // Clear existing data in reverse order of dependencies
  await prisma.auditLog.deleteMany();
  await prisma.jobReport.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.faceVerificationSession.deleteMany();
  await prisma.attendanceCorrection.deleteMany();
  await prisma.attendanceRecord.deleteMany();
  await prisma.employee.deleteMany();
  await prisma.paymentTransaction.deleteMany();
  await prisma.paymentOrder.deleteMany();
  await prisma.employerSubscription.deleteMany();
  await prisma.pricingPlan.deleteMany();
  await prisma.interview.deleteMany();
  await prisma.applicationStatusHistory.deleteMany();
  await prisma.applicationAnswer.deleteMany();
  await prisma.jobApplication.deleteMany();
  await prisma.savedJob.deleteMany();
  await prisma.screeningQuestion.deleteMany();
  await prisma.jobSkill.deleteMany();
  await prisma.job.deleteMany();
  await prisma.jobCategory.deleteMany();
  await prisma.seekerSkill.deleteMany();
  await prisma.workExperience.deleteMany();
  await prisma.education.deleteMany();
  await prisma.seekerProfile.deleteMany();
  await prisma.employerProfile.deleteMany();
  await prisma.user.deleteMany();
  await prisma.carouselSlide.deleteMany();
  await prisma.homepageContent.deleteMany();
  await prisma.systemSetting.deleteMany();

  const salt = await bcrypt.genSalt(10);
  const adminPassword = await bcrypt.hash('Admin@123', salt);
  const employerPassword = await bcrypt.hash('Employer@123', salt);
  const seekerPassword = await bcrypt.hash('Seeker@123', salt);

  // 1. Admin User
  const adminUser = await prisma.user.create({
    data: {
      email: 'admin@jobportal.com',
      password: adminPassword,
      role: 'ADMIN',
      fullName: 'Super Administrator',
      phone: '+91 9876543210',
      isVerified: true,
      isActive: true,
    },
  });
  console.log('✓ Admin user seeded: admin@jobportal.com / Admin@123');

  // 2. Pricing Plans
  const freePlan = await prisma.pricingPlan.create({
    data: {
      name: 'Free Trial',
      code: 'FREE',
      price: 0,
      jobPostingLimit: 1,
      validityDays: 15,
      featuredJobs: 0,
      features: JSON.stringify([
        '1 Active Job Post',
        'Standard Search Visibility',
        '15 Days Listing Validity',
        'Direct Candidate Applications',
        'Basic Email Support'
      ]),
      isActive: true,
    },
  });

  const basicPlan = await prisma.pricingPlan.create({
    data: {
      name: 'Starter Basic',
      code: 'BASIC',
      price: 1999,
      jobPostingLimit: 5,
      validityDays: 30,
      featuredJobs: 1,
      features: JSON.stringify([
        '5 Active Job Posts',
        '1 Featured Job Badge',
        '30 Days Validity',
        'Applicant Tracking & Management',
        'Screening Questions Support',
        'Standard Analytics'
      ]),
      isActive: true,
    },
  });

  const standardPlan = await prisma.pricingPlan.create({
    data: {
      name: 'Professional Growth',
      code: 'STANDARD',
      price: 4999,
      jobPostingLimit: 15,
      validityDays: 60,
      featuredJobs: 5,
      features: JSON.stringify([
        '15 Active Job Posts',
        '5 Featured Job Highlights',
        '60 Days Validity',
        'Smart Candidate Recommendations',
        'Interview Scheduling Tool',
        'Priority Candidate Search',
        'Priority Email & Phone Support'
      ]),
      isActive: true,
    },
  });

  const premiumPlan = await prisma.pricingPlan.create({
    data: {
      name: 'Enterprise Scale',
      code: 'PREMIUM',
      price: 9999,
      jobPostingLimit: 50,
      validityDays: 90,
      featuredJobs: 15,
      features: JSON.stringify([
        '50 Active Job Posts',
        '15 Featured Job Highlights',
        '90 Days Validity',
        'Dedicated Talent Acquisition Manager',
        'Unlimited Employee Attendance Management',
        'Biometric & Face Verification Access',
        'Custom Screening & Assessments',
        'API & Webhook Integrations'
      ]),
      isActive: true,
    },
  });
  console.log('✓ Pricing plans seeded');

  // 3. Job Categories
  const categoriesData = [
    { name: 'Technology & Engineering', slug: 'technology-engineering', icon: 'bi-code-slash', description: 'Software engineering, DevOps, Cloud, AI & Data Science' },
    { name: 'Healthcare & Life Sciences', slug: 'healthcare-life-sciences', icon: 'bi-heart-pulse', description: 'Doctors, Nurses, Pharmaceuticals, Clinical Research' },
    { name: 'Banking & Financial Services', slug: 'banking-financial-services', icon: 'bi-cash-coin', description: 'Investment banking, Accounting, FinTech, Risk analysis' },
    { name: 'Design & Creative', slug: 'design-creative', icon: 'bi-palette', description: 'UI/UX Design, Product Design, Graphic Design, Animation' },
    { name: 'Sales & Marketing', slug: 'sales-marketing', icon: 'bi-megaphone', description: 'Digital Marketing, Enterprise Sales, SEO, Growth Hacking' },
    { name: 'Human Resources & Talent', slug: 'human-resources-talent', icon: 'bi-people', description: 'HR Operations, Recruitment, Talent Acquisition, Payroll' },
    { name: 'Supply Chain & Logistics', slug: 'supply-chain-logistics', icon: 'bi-truck', description: 'Operations management, Warehousing, Fleet management' },
    { name: 'Customer Success & Support', slug: 'customer-success-support', icon: 'bi-headset', description: 'Technical Support, Customer Relations, Helpdesk' },
  ];

  const categories = [];
  for (const cat of categoriesData) {
    const createdCat = await prisma.jobCategory.create({ data: cat });
    categories.push(createdCat);
  }
  console.log(`✓ Seeded ${categories.length} job categories`);

  // 4. Employers
  // Employer 1: Apex Global Technologies
  const apexUser = await prisma.user.create({
    data: {
      email: 'employer@apextech.com',
      password: employerPassword,
      role: 'EMPLOYER',
      fullName: 'Vikramaditya Singhania',
      phone: '+91 9820011223',
      isVerified: true,
      isActive: true,
    },
  });

  const apexProfile = await prisma.employerProfile.create({
    data: {
      userId: apexUser.id,
      companyName: 'Apex Global Technologies',
      businessEmail: 'careers@apextech.io',
      businessPhone: '+91 80 4123 4567',
      website: 'https://apextech.example.com',
      address: '7th Floor, Cyber City Tech Park, Electronic City',
      city: 'Bengaluru, Karnataka',
      industry: 'Information Technology & Software',
      companySize: '500-1000 employees',
      verificationStatus: 'APPROVED',
      verifiedAt: new Date(),
      verificationNotes: 'GST, CIN and Incorporation documents verified successfully.',
      description: 'Apex Global Technologies is an industry-leading software solutions and cloud engineering consultancy partnering with Fortune 500 enterprises across the globe.',
    },
  });

  // Apex Subscription
  await prisma.employerSubscription.create({
    data: {
      employerId: apexProfile.id,
      planId: standardPlan.id,
      creditsRemaining: 12,
      featuredCreditsRemaining: 3,
      startDate: new Date(),
      endDate: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
      isActive: true,
    },
  });

  // Employer 2: Zenith Healthcare
  const zenithUser = await prisma.user.create({
    data: {
      email: 'hr@zenithhealth.com',
      password: employerPassword,
      role: 'EMPLOYER',
      fullName: 'Dr. Sunita Rao',
      phone: '+91 9811122334',
      isVerified: true,
      isActive: true,
    },
  });

  const zenithProfile = await prisma.employerProfile.create({
    data: {
      userId: zenithUser.id,
      companyName: 'Zenith Healthcare & Life Sciences',
      businessEmail: 'talent@zenithhealth.org',
      businessPhone: '+91 22 2654 7890',
      website: 'https://zenithhealth.example.com',
      address: '14 Healthcare Boulevard, Bandra Kurla Complex',
      city: 'Mumbai, Maharashtra',
      industry: 'Healthcare & Pharmaceuticals',
      companySize: '1000+ employees',
      verificationStatus: 'APPROVED',
      verifiedAt: new Date(),
      verificationNotes: 'NABH and Ministry of Corporate Affairs documents verified.',
      description: 'Zenith Healthcare is a multi-speciality medical group operating world-class healthcare facilities, research labs, and clinical innovation centers.',
    },
  });

  // Employer 3: Nova Logistics (Pending approval)
  const novaUser = await prisma.user.create({
    data: {
      email: 'contact@novalogistics.com',
      password: employerPassword,
      role: 'EMPLOYER',
      fullName: 'Karan Mehra',
      phone: '+91 9833344556',
      isVerified: false,
      isActive: true,
    },
  });

  await prisma.employerProfile.create({
    data: {
      userId: novaUser.id,
      companyName: 'Nova Global Logistics',
      businessEmail: 'hr@novalogistics.com',
      businessPhone: '+91 11 2543 9087',
      website: 'https://novalogistics.example.com',
      address: 'Plot 45, Udyog Vihar Phase 4',
      city: 'Gurugram, Haryana',
      industry: 'Logistics & Supply Chain',
      companySize: '100-250 employees',
      verificationStatus: 'PENDING',
      verificationNotes: 'Pending PAN verification by admin.',
      description: 'Next-generation tech-enabled freight forwarding and intelligent supply chain delivery.',
    },
  });
  console.log('✓ Seeded employers (Apex, Zenith, Nova)');

  // 5. Job Seekers
  // Seeker 1: Rahul Sharma (Full Stack)
  const rahulUser = await prisma.user.create({
    data: {
      email: 'rahul.sharma@example.com',
      password: seekerPassword,
      role: 'SEEKER',
      fullName: 'Rahul Sharma',
      phone: '+91 9988776655',
      isVerified: true,
      isActive: true,
    },
  });

  const rahulProfile = await prisma.seekerProfile.create({
    data: {
      userId: rahulUser.id,
      headline: 'Senior Full Stack Developer | Node.js, React, Cloud & Distributed Systems',
      bio: 'Enthusiastic software engineer with 5+ years of experience in architecting scalable SaaS applications, microservices, and modern responsive web frontends. Passionate about clean code, test-driven development, and high-performance databases.',
      location: 'Bengaluru, Karnataka',
      resumeUrl: '/uploads/resumes/sample-rahul-resume.pdf',
      resumeFileName: 'Rahul_Sharma_FullStack_Resume.pdf',
      portfolioUrl: 'https://github.com/rahul-sharma-dev',
      preferredCategory: 'Technology & Engineering',
      preferredLocation: 'Bengaluru, Remote',
      expectedSalary: 1800000,
      employmentPreference: 'Full-time / Remote',
      experienceYears: 5.5,
      profileCompletion: 95,
    },
  });

  await prisma.education.create({
    data: {
      seekerId: rahulProfile.id,
      institution: 'National Institute of Technology Karnataka (NITK)',
      degree: 'B.Tech in Computer Science and Engineering',
      fieldOfStudy: 'Computer Science',
      startDate: '2016',
      endDate: '2020',
      isCurrent: false,
    },
  });

  await prisma.workExperience.create({
    data: {
      seekerId: rahulProfile.id,
      company: 'Innovate Cloud Systems',
      position: 'Senior Software Engineer',
      location: 'Bengaluru',
      startDate: '2022-01',
      endDate: null,
      isCurrent: true,
      description: 'Lead engineer for microservice architecture handling 2M+ requests/day. Mentored 4 junior engineers, migrated monolith to Node.js & Docker.',
    },
  });

  await prisma.workExperience.create({
    data: {
      seekerId: rahulProfile.id,
      company: 'QuickTech Labs',
      position: 'Full Stack Developer',
      location: 'Bengaluru',
      startDate: '2020-07',
      endDate: '2021-12',
      isCurrent: false,
      description: 'Developed RESTful APIs with Express, built frontend dashboards using React and Redux, integrated payment gateways.',
    },
  });

  const rahulSkills = ['JavaScript', 'TypeScript', 'Node.js', 'React.js', 'MySQL', 'Prisma ORM', 'Docker', 'AWS', 'REST APIs', 'Git'];
  for (const sk of rahulSkills) {
    await prisma.seekerSkill.create({
      data: {
        seekerId: rahulProfile.id,
        name: sk,
        level: 'Expert',
      },
    });
  }

  // Seeker 2: Priya Patel (Data & AI)
  const priyaUser = await prisma.user.create({
    data: {
      email: 'priya.patel@example.com',
      password: seekerPassword,
      role: 'SEEKER',
      fullName: 'Priya Patel',
      phone: '+91 9765432109',
      isVerified: true,
      isActive: true,
    },
  });

  const priyaProfile = await prisma.seekerProfile.create({
    data: {
      userId: priyaUser.id,
      headline: 'Machine Learning Engineer & Data Scientist | Python, PyTorch, SQL',
      bio: 'Data Scientist specializing in predictive modeling, NLP pipelines, and computer vision. 4 years of experience applying machine learning in healthcare and e-commerce.',
      location: 'Mumbai, Maharashtra',
      resumeUrl: '/uploads/resumes/sample-priya-resume.pdf',
      resumeFileName: 'Priya_Patel_DataScientist.pdf',
      portfolioUrl: 'https://priyapatel.ai',
      preferredCategory: 'Technology & Engineering',
      preferredLocation: 'Mumbai, Pune, Remote',
      expectedSalary: 1600000,
      employmentPreference: 'Full-time',
      experienceYears: 4,
      profileCompletion: 85,
    },
  });

  const priyaSkills = ['Python', 'Machine Learning', 'PyTorch', 'SQL', 'FastAPI', 'Pandas', 'Computer Vision', 'NLP'];
  for (const sk of priyaSkills) {
    await prisma.seekerSkill.create({
      data: {
        seekerId: priyaProfile.id,
        name: sk,
        level: 'Advanced',
      },
    });
  }

  // Seeker 3: Aman Verma (UI/UX)
  const amanUser = await prisma.user.create({
    data: {
      email: 'aman.verma@example.com',
      password: seekerPassword,
      role: 'SEEKER',
      fullName: 'Aman Verma',
      phone: '+91 9845098765',
      isVerified: true,
      isActive: true,
    },
  });

  const amanProfile = await prisma.seekerProfile.create({
    data: {
      userId: amanUser.id,
      headline: 'Lead Product Designer | UI/UX, Design Systems, Figma, User Research',
      bio: 'User experience designer with 6 years of proven track record creating enterprise products and consumer apps. Passionate about accessibility, responsive design systems, and rapid prototyping.',
      location: 'Delhi NCR',
      resumeUrl: '/uploads/resumes/sample-aman-resume.pdf',
      resumeFileName: 'Aman_Verma_UIUX_Portfolio.pdf',
      portfolioUrl: 'https://dribbble.com/aman-verma',
      preferredCategory: 'Design & Creative',
      preferredLocation: 'Delhi NCR, Remote',
      expectedSalary: 1500000,
      employmentPreference: 'Full-time / Hybrid',
      experienceYears: 6,
      profileCompletion: 90,
    },
  });

  const amanSkills = ['Figma', 'UI/UX Design', 'Design Systems', 'User Research', 'Prototyping', 'Wireframing', 'HTML/CSS'];
  for (const sk of amanSkills) {
    await prisma.seekerSkill.create({
      data: {
        seekerId: amanProfile.id,
        name: sk,
        level: 'Expert',
      },
    });
  }
  console.log('✓ Seeded job seekers (Rahul, Priya, Aman)');

  // 6. Realistic Jobs
  const techCat = categories.find(c => c.slug === 'technology-engineering');
  const healthCat = categories.find(c => c.slug === 'healthcare-life-sciences');
  const designCat = categories.find(c => c.slug === 'design-creative');
  const financeCat = categories.find(c => c.slug === 'banking-financial-services');
  const salesCat = categories.find(c => c.slug === 'sales-marketing');

  // Job 1: Senior Full Stack Developer (Apex)
  const job1 = await prisma.job.create({
    data: {
      employerId: apexProfile.id,
      categoryId: techCat.id,
      title: 'Senior Full Stack Engineer (Node.js & React)',
      companyName: 'Apex Global Technologies',
      description: 'We are seeking an experienced Senior Full Stack Engineer to lead the development of our next-generation cloud collaboration suite. You will collaborate closely with product management and architecture teams to design, implement, and maintain highly scalable web services.',
      responsibilities: '• Architect and implement resilient REST and GraphQL APIs using Node.js and Express.\n• Build interactive, accessible web applications using React, Vite, and modern CSS.\n• Optimize database queries and schema performance with MySQL and Prisma ORM.\n• Mentor junior team members and conduct code reviews for high code standards.',
      qualifications: '• Bachelor’s degree in Computer Science or equivalent practical experience.\n• 4+ years of professional full-stack development experience.\n• Deep expertise in JavaScript/TypeScript, React, Node.js, and relational databases.\n• Experience with CI/CD pipelines, Docker, and AWS cloud services.',
      minSalary: 1600000,
      maxSalary: 2400000,
      salaryCurrency: 'INR',
      location: 'Bengaluru (Remote Available)',
      workplaceType: 'REMOTE',
      employmentType: 'FULL_TIME',
      experienceMin: 4,
      experienceMax: 8,
      openings: 3,
      deadline: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      contactEmail: 'careers@apextech.io',
      contactPhone: '+91 80 4123 4567',
      applicationMethod: 'PORTAL',
      status: 'ACTIVE',
      isPaid: true,
      isFeatured: true,
      viewsCount: 248,
    },
  });

  // Skills for Job 1
  for (const s of ['Node.js', 'React.js', 'TypeScript', 'MySQL', 'Prisma', 'REST APIs', 'Docker']) {
    await prisma.jobSkill.create({ data: { jobId: job1.id, name: s } });
  }

  // Screening questions for Job 1
  const q1 = await prisma.screeningQuestion.create({
    data: {
      jobId: job1.id,
      question: 'How many years of commercial experience do you have with Node.js and React?',
      questionType: 'text',
      isRequired: true,
    },
  });
  const q2 = await prisma.screeningQuestion.create({
    data: {
      jobId: job1.id,
      question: 'What is your current notice period in days?',
      questionType: 'text',
      isRequired: true,
    },
  });
  const q3 = await prisma.screeningQuestion.create({
    data: {
      jobId: job1.id,
      question: 'Are you comfortable working in a distributed remote team?',
      questionType: 'yes_no',
      isRequired: true,
    },
  });

  // Job 2: Cloud DevOps & Site Reliability Engineer (Apex)
  const job2 = await prisma.job.create({
    data: {
      employerId: apexProfile.id,
      categoryId: techCat.id,
      title: 'Cloud DevOps & Site Reliability Engineer',
      companyName: 'Apex Global Technologies',
      description: 'Join our infrastructure team to drive automation, infrastructure-as-code, and 99.99% uptime across Kubernetes clusters and AWS infrastructure.',
      responsibilities: '• Manage and automate Kubernetes clusters across multiple AWS regions.\n• Implement Terraform infrastructure-as-code modules.\n• Maintain observability and alerting via Prometheus, Grafana, and ELK stack.',
      qualifications: '• 3+ years experience with AWS, Kubernetes, Helm, Terraform, and CI/CD pipelines.\n• Strong Linux administration and Bash/Python scripting skills.',
      minSalary: 1500000,
      maxSalary: 2200000,
      salaryCurrency: 'INR',
      location: 'Bengaluru, Karnataka',
      workplaceType: 'HYBRID',
      employmentType: 'FULL_TIME',
      experienceMin: 3,
      experienceMax: 7,
      openings: 2,
      deadline: new Date(Date.now() + 45 * 24 * 60 * 60 * 1000),
      contactEmail: 'devops-jobs@apextech.io',
      status: 'ACTIVE',
      isPaid: true,
      isFeatured: false,
      viewsCount: 182,
    },
  });
  for (const s of ['Kubernetes', 'AWS', 'Terraform', 'Docker', 'Linux', 'CI/CD']) {
    await prisma.jobSkill.create({ data: { jobId: job2.id, name: s } });
  }

  // Job 3: Lead Product Designer (Apex)
  const job3 = await prisma.job.create({
    data: {
      employerId: apexProfile.id,
      categoryId: designCat.id,
      title: 'Lead UI/UX Product Designer',
      companyName: 'Apex Global Technologies',
      description: 'Lead the visual craft and user research for our flagship enterprise SaaS software. You will craft intuitive workflows, lead user interviews, and maintain our enterprise design system.',
      responsibilities: '• Own the end-to-end design lifecycle from discovery to high-fidelity prototypes.\n• Conduct usability testing and synthesize quantitative and qualitative data.\n• Expand and maintain the Figma design token system.',
      qualifications: '• 5+ years designing enterprise SaaS or complex digital products.\n• Outstanding Figma and prototyping proficiency.\n• Strong portfolio demonstrating structured thinking and pixel-perfect design.',
      minSalary: 1400000,
      maxSalary: 2000000,
      salaryCurrency: 'INR',
      location: 'Mumbai / Remote',
      workplaceType: 'REMOTE',
      employmentType: 'FULL_TIME',
      experienceMin: 4,
      experienceMax: 9,
      openings: 1,
      deadline: new Date(Date.now() + 25 * 24 * 60 * 60 * 1000),
      contactEmail: 'design-careers@apextech.io',
      status: 'ACTIVE',
      isPaid: true,
      isFeatured: true,
      viewsCount: 156,
    },
  });
  for (const s of ['Figma', 'UI/UX', 'Design Systems', 'User Research', 'Prototyping']) {
    await prisma.jobSkill.create({ data: { jobId: job3.id, name: s } });
  }

  // Job 4: Senior Clinical Research Scientist (Zenith)
  const job4 = await prisma.job.create({
    data: {
      employerId: zenithProfile.id,
      categoryId: healthCat.id,
      title: 'Senior Clinical Research Scientist',
      companyName: 'Zenith Healthcare & Life Sciences',
      description: 'Lead phase II and III clinical trials and protocol design in oncology and immunology research at our state-of-the-art facility.',
      responsibilities: '• Design and author clinical trial protocols, investigator brochures, and regulatory filings.\n• Oversee trial operations adhering strictly to ICH-GCP guidelines.\n• Partner with medical biostatisticians and medical monitors.',
      qualifications: '• MD, Ph.D. or Master’s in Life Sciences/Pharmacology.\n• 4+ years in pharmaceutical or clinical CRO environment.',
      minSalary: 1200000,
      maxSalary: 1900000,
      salaryCurrency: 'INR',
      location: 'Mumbai, Maharashtra',
      workplaceType: 'ONSITE',
      employmentType: 'FULL_TIME',
      experienceMin: 3,
      experienceMax: 8,
      openings: 2,
      deadline: new Date(Date.now() + 40 * 24 * 60 * 60 * 1000),
      contactEmail: 'clinical@zenithhealth.org',
      status: 'ACTIVE',
      isPaid: true,
      isFeatured: true,
      viewsCount: 110,
    },
  });
  for (const s of ['Clinical Trials', 'ICH-GCP', 'Pharmacology', 'Protocol Design']) {
    await prisma.jobSkill.create({ data: { jobId: job4.id, name: s } });
  }

  // Job 5: Senior Financial Analyst & Risk Specialist (Zenith)
  const job5 = await prisma.job.create({
    data: {
      employerId: zenithProfile.id,
      categoryId: financeCat.id,
      title: 'Senior Financial Analyst & Risk Specialist',
      companyName: 'Zenith Healthcare & Life Sciences',
      description: 'Oversee capital allocation, budget forecasting, and corporate risk assessment across multi-speciality hospital units.',
      responsibilities: '• Financial modeling, budget variance analysis, and M&A evaluations.\n• Present quarterly executive financial summaries to the board.\n• Ensure financial compliance and risk mitigation.',
      qualifications: '• CA, CFA or MBA Finance from a premier institution.\n• 3-6 years of corporate finance or advisory experience.',
      minSalary: 1100000,
      maxSalary: 1700000,
      salaryCurrency: 'INR',
      location: 'Mumbai, Maharashtra',
      workplaceType: 'ONSITE',
      employmentType: 'FULL_TIME',
      experienceMin: 3,
      experienceMax: 6,
      openings: 1,
      deadline: new Date(Date.now() + 20 * 24 * 60 * 60 * 1000),
      contactEmail: 'finance@zenithhealth.org',
      status: 'ACTIVE',
      isPaid: true,
      isFeatured: false,
      viewsCount: 94,
    },
  });
  for (const s of ['Financial Modeling', 'Risk Assessment', 'Budgeting', 'Excel', 'Corporate Finance']) {
    await prisma.jobSkill.create({ data: { jobId: job5.id, name: s } });
  }

  // Job 6: Growth Marketing Manager (Zenith)
  const job6 = await prisma.job.create({
    data: {
      employerId: zenithProfile.id,
      categoryId: salesCat.id,
      title: 'Enterprise Growth Marketing Manager',
      companyName: 'Zenith Healthcare & Life Sciences',
      description: 'Drive patient engagement, B2B wellness partnerships, and brand awareness through multi-channel digital campaigns.',
      responsibilities: '• Plan and execute digital performance marketing campaigns.\n• Manage marketing budgets and report on CAC, ROAS, and LTV.\n• Lead content strategy and SEO optimization.',
      qualifications: '• 4+ years of growth marketing or digital advertising experience.\n• Proficiency with Google Ads, Meta Ads, HubSpot, and Google Analytics 4.',
      minSalary: 1000000,
      maxSalary: 1500000,
      salaryCurrency: 'INR',
      location: 'Pune / Mumbai',
      workplaceType: 'HYBRID',
      employmentType: 'FULL_TIME',
      experienceMin: 3,
      experienceMax: 7,
      openings: 2,
      deadline: new Date(Date.now() + 35 * 24 * 60 * 60 * 1000),
      contactEmail: 'marketing@zenithhealth.org',
      status: 'ACTIVE',
      isPaid: true,
      isFeatured: false,
      viewsCount: 88,
    },
  });
  for (const s of ['Digital Marketing', 'SEO', 'Google Analytics', 'Growth Marketing', 'HubSpot']) {
    await prisma.jobSkill.create({ data: { jobId: job6.id, name: s } });
  }
  const extraCount = await ensureAdditionalJobs(prisma);
  console.log(`✓ Seeded ${6 + extraCount} realistic jobs across all categories`);

  // 7. Applications
  // Rahul applied to Job 1 (Senior Full Stack) -> SHORTLISTED
  const app1 = await prisma.jobApplication.create({
    data: {
      jobId: job1.id,
      seekerId: rahulProfile.id,
      status: 'SHORTLISTED',
      resumeUrl: rahulProfile.resumeUrl || '/uploads/resumes/sample.pdf',
      coverLetter: 'Dear Apex Global Technologies Team,\n\nI am thrilled to apply for the Senior Full Stack Engineer role. With over 5 years of experience architecting large scale Node.js and React systems, I have delivered microservices that scaled to millions of users while maintaining exceptional test coverage and reliability.\n\nLooking forward to speaking with you!',
      hiringNotes: 'Strong resume, outstanding GitHub repositories, solid experience with Node.js and distributed systems. Shortlisted for technical round.',
    },
  });

  await prisma.applicationAnswer.create({
    data: {
      applicationId: app1.id,
      questionId: q1.id,
      questionText: q1.question,
      answerText: '5.5 years of production experience with Node.js and React.',
    },
  });
  await prisma.applicationAnswer.create({
    data: {
      applicationId: app1.id,
      questionId: q2.id,
      questionText: q2.question,
      answerText: '15 days / immediately negotiable.',
    },
  });
  await prisma.applicationAnswer.create({
    data: {
      applicationId: app1.id,
      questionId: q3.id,
      questionText: q3.question,
      answerText: 'Yes, fully comfortable and have 3+ years remote experience.',
    },
  });

  await prisma.applicationStatusHistory.create({
    data: {
      applicationId: app1.id,
      status: 'APPLIED',
      changedBy: 'Applicant (Rahul Sharma)',
      notes: 'Application submitted with resume and screening responses.',
    },
  });
  await prisma.applicationStatusHistory.create({
    data: {
      applicationId: app1.id,
      status: 'UNDER_REVIEW',
      changedBy: 'Employer (Apex Talent Team)',
      notes: 'Profile screened by Technical Recruiter.',
    },
  });
  await prisma.applicationStatusHistory.create({
    data: {
      applicationId: app1.id,
      status: 'SHORTLISTED',
      changedBy: 'Employer (Vikramaditya Singhania)',
      notes: 'Candidate meets all technical prerequisites. Moving to technical interview.',
    },
  });

  // Schedule Interview for Rahul
  await prisma.interview.create({
    data: {
      applicationId: app1.id,
      scheduledAt: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000 + 4 * 60 * 60 * 1000), // in 2 days at afternoon
      durationMinutes: 60,
      locationOrLink: 'https://meet.google.com/xyz-job-apex',
      interviewType: 'Online',
      status: 'SCHEDULED',
      notes: 'Technical round focusing on system design, database indexing, and React architecture.',
    },
  });

  // Priya applied to Job 1 (Senior Full Stack) -> INTERVIEW_SCHEDULED
  const app2 = await prisma.jobApplication.create({
    data: {
      jobId: job1.id,
      seekerId: priyaProfile.id,
      status: 'INTERVIEW_SCHEDULED',
      resumeUrl: priyaProfile.resumeUrl || '/uploads/resumes/sample.pdf',
      coverLetter: 'Dear Hiring Manager,\n\nI bring 4 years of hands-on experience developing backend APIs and integrating machine learning workflows in Python and Node.js. Excited to contribute to Apex.',
      hiringNotes: 'Impressive machine learning background with solid backend foundations.',
    },
  });

  await prisma.applicationStatusHistory.create({
    data: {
      applicationId: app2.id,
      status: 'APPLIED',
      changedBy: 'Applicant (Priya Patel)',
      notes: 'Applied through portal.',
    },
  });
  await prisma.applicationStatusHistory.create({
    data: {
      applicationId: app2.id,
      status: 'INTERVIEW_SCHEDULED',
      changedBy: 'Employer (Apex Talent Team)',
      notes: 'Initial interview scheduled.',
    },
  });

  // Aman applied to Job 3 (Lead UI/UX Product Designer) -> APPLIED
  const app3 = await prisma.jobApplication.create({
    data: {
      jobId: job3.id,
      seekerId: amanProfile.id,
      status: 'APPLIED',
      resumeUrl: amanProfile.resumeUrl || '/uploads/resumes/sample.pdf',
      coverLetter: 'Hello Apex Design Team,\n\nI have crafted design systems and product UX for 6 years. I would love to shape the next visual language for Apex.',
    },
  });

  await prisma.applicationStatusHistory.create({
    data: {
      applicationId: app3.id,
      status: 'APPLIED',
      changedBy: 'Applicant (Aman Verma)',
      notes: 'Application submitted.',
    },
  });

  // Saved Jobs
  await prisma.savedJob.create({
    data: {
      seekerId: rahulProfile.id,
      jobId: job2.id,
    },
  });
  await prisma.savedJob.create({
    data: {
      seekerId: rahulProfile.id,
      jobId: job3.id,
    },
  });
  console.log('✓ Seeded applications, interviews, and saved jobs');

  // 8. Payment Orders & Transactions for Apex Tech
  const order1 = await prisma.paymentOrder.create({
    data: {
      employerId: apexProfile.id,
      planId: standardPlan.id,
      orderId: 'order_apex_std_1001',
      amount: standardPlan.price * 100, // in paise
      currency: 'INR',
      receipt: 'rcpt_apex_2026_01',
      status: 'PAID',
      idempotencyKey: 'idemp_apex_std_1001',
    },
  });

  await prisma.paymentTransaction.create({
    data: {
      paymentOrderId: order1.id,
      paymentId: 'pay_apex_success_9988',
      signature: 'sig_mock_verified_signature_9988',
      amount: standardPlan.price * 100,
      method: 'upi',
      status: 'SUCCESS',
      invoiceNumber: 'INV-2026-0001',
    },
  });
  console.log('✓ Seeded payment order and verified transaction');

  // 9. Employees and Attendance Records for Apex Technologies
  const emp1 = await prisma.employee.create({
    data: {
      employerId: apexProfile.id,
      employeeCode: 'APEX-101',
      fullName: 'Ananya Deshmukh',
      email: 'ananya.d@apextech.io',
      department: 'Engineering',
      designation: 'Senior Frontend Developer',
      pin: '1234',
      faceEnrolled: true,
      faceEnrollmentDate: new Date(),
      faceConsentGiven: true,
      isActive: true,
    },
  });

  const emp2 = await prisma.employee.create({
    data: {
      employerId: apexProfile.id,
      employeeCode: 'APEX-102',
      fullName: 'Karthik Nair',
      email: 'karthik.n@apextech.io',
      department: 'Cloud Infrastructure',
      designation: 'DevOps Specialist',
      pin: '5678',
      faceEnrolled: true,
      faceEnrollmentDate: new Date(),
      faceConsentGiven: true,
      isActive: true,
    },
  });

  const emp3 = await prisma.employee.create({
    data: {
      employerId: apexProfile.id,
      employeeCode: 'APEX-103',
      fullName: 'Roshni Sengupta',
      email: 'roshni.s@apextech.io',
      department: 'Product & Design',
      designation: 'Product Analyst',
      pin: '9012',
      faceEnrolled: false,
      faceConsentGiven: false,
      isActive: true,
    },
  });

  // Seed attendance for today and yesterday
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
  yesterday.setHours(0, 0, 0, 0);

  // Emp1 today
  const att1 = await prisma.attendanceRecord.create({
    data: {
      employeeId: emp1.id,
      date: today,
      checkInTime: new Date(today.getTime() + 9 * 60 * 60 * 1000 + 15 * 60 * 1000), // 09:15 AM
      checkOutTime: null,
      method: 'FACE_VERIFICATION',
      status: 'PRESENT',
      recordedBy: 'Self (Face Verification)',
      verified: true,
      livenessScore: 0.98,
      notes: 'Face verification passed with high confidence liveness detection.',
    },
  });

  // Face session for Emp1 check-in
  await prisma.faceVerificationSession.create({
    data: {
      employeeId: emp1.id,
      action: 'PUNCH_IN',
      outcome: 'SUCCESS',
      livenessScore: 0.98,
      confidenceScore: 0.99,
      providerUsed: 'ServerSide-BiometricService',
      deviceInfo: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/128',
      ipAddress: '127.0.0.1',
    },
  });

  // Emp2 today
  await prisma.attendanceRecord.create({
    data: {
      employeeId: emp2.id,
      date: today,
      checkInTime: new Date(today.getTime() + 9 * 60 * 60 * 1000 + 45 * 60 * 1000), // 09:45 AM
      checkOutTime: null,
      method: 'MANUAL',
      status: 'LATE',
      recordedBy: 'Employer (HR Manager)',
      verified: true,
      notes: 'Recorded manually due to network maintenance.',
    },
  });

  // Emp1 yesterday with check-out and correction log
  const attYesterday = await prisma.attendanceRecord.create({
    data: {
      employeeId: emp1.id,
      date: yesterday,
      checkInTime: new Date(yesterday.getTime() + 9 * 60 * 60 * 1000),
      checkOutTime: new Date(yesterday.getTime() + 18 * 60 * 60 * 1000 + 30 * 60 * 1000),
      method: 'PIN',
      status: 'PRESENT',
      recordedBy: 'Self (PIN Alternative)',
      verified: true,
      notes: 'Check-out updated after correction request.',
    },
  });

  await prisma.attendanceCorrection.create({
    data: {
      attendanceRecordId: attYesterday.id,
      requestedBy: 'Ananya Deshmukh (APEX-101)',
      originalCheckIn: new Date(yesterday.getTime() + 9 * 60 * 60 * 1000),
      originalCheckOut: null,
      correctedCheckIn: new Date(yesterday.getTime() + 9 * 60 * 60 * 1000),
      correctedCheckOut: new Date(yesterday.getTime() + 18 * 60 * 60 * 1000 + 30 * 60 * 1000),
      reason: 'Forgot to punch out due to client production deployment meeting.',
      status: 'APPROVED',
    },
  });
  console.log('✓ Seeded employees, attendance records, and face sessions');

  // 10. Homepage Content & Carousel Slides (exactly 3 promotional slides as requested)
  await prisma.carouselSlide.create({
    data: {
      title: 'Accelerate Your Professional Career With Top Employers',
      subtitle: 'Discover over 1,500+ verified tech, healthcare, and engineering opportunities tailored to your skills.',
      imageUrl: 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=1600&q=80',
      ctaText: 'Explore Verified Jobs',
      ctaLink: '/jobs',
      orderIndex: 1,
      isActive: true,
    },
  });

  await prisma.carouselSlide.create({
    data: {
      title: 'Empower Your Business With Pre-Screened Top 1% Talent',
      subtitle: 'Post high-impact vacancies with instant screening, interview coordination, and seamless attendance tracking.',
      imageUrl: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=1600&q=80',
      ctaText: 'Post a Job Today',
      ctaLink: '/pricing',
      orderIndex: 2,
      isActive: true,
    },
  });

  await prisma.carouselSlide.create({
    data: {
      title: 'Smart Hiring & Automated Workforce Attendance Management',
      subtitle: 'Experience modern recruitment workflows backed by biometric verification, instant notifications, and audit-grade records.',
      imageUrl: 'https://images.unsplash.com/photo-1551836022-d5d88e9218df?auto=format&fit=crop&w=1600&q=80',
      ctaText: 'Learn How It Works',
      ctaLink: '/#how-it-works',
      orderIndex: 3,
      isActive: true,
    },
  });

  // Promotional Video Homepage Content
  await prisma.homepageContent.create({
    data: {
      key: 'promo_video',
      value: JSON.stringify({
        title: 'Discover the Future of Intelligent Recruitment',
        description: 'Watch how our platform unites ambitious professionals and forward-thinking enterprises through verified credentials and seamless collaboration.',
        videoUrl: 'builtin://nexthire-overview',
        posterUrl: 'https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?auto=format&fit=crop&w=1200&q=80',
        durationText: '1:00 min',
      }),
    },
  });

  // In-app notifications
  await prisma.notification.create({
    data: {
      userId: rahulUser.id,
      title: 'Application Shortlisted!',
      message: 'Congratulations! Apex Global Technologies shortlisted your application for Senior Full Stack Engineer.',
      type: 'APPLICATION',
      link: '/seeker/applications',
    },
  });

  await prisma.notification.create({
    data: {
      userId: rahulUser.id,
      title: 'Interview Scheduled',
      message: 'Technical interview scheduled with Apex Global Technologies for Senior Full Stack Engineer.',
      type: 'INTERVIEW',
      link: '/seeker/interviews',
    },
  });

  await prisma.notification.create({
    data: {
      userId: apexUser.id,
      title: 'New Candidate Applied',
      message: 'Aman Verma applied for Lead UI/UX Product Designer.',
      type: 'APPLICATION',
      link: '/employer/applicants',
    },
  });

  await prisma.notification.create({
    data: {
      userId: adminUser.id,
      title: 'New Employer Verification Request',
      message: 'Nova Global Logistics has submitted registration documents for admin review.',
      type: 'SYSTEM',
      link: '/admin/employers',
    },
  });

  // Audit Logs
  await prisma.auditLog.create({
    data: {
      userId: adminUser.id,
      action: 'SYSTEM_SEED',
      entityType: 'DATABASE',
      details: 'Initial database seeding executed successfully with complete demo fixtures.',
      ipAddress: '127.0.0.1',
    },
  });

  console.log('--- Database Seeding Completed Successfully! ---');
}

main()
  .catch((e) => {
    console.error('Seeding error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
