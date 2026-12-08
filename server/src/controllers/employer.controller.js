const prisma = require('../prisma/client');
const { createOrder, verifyPaymentSignature, key_id, isMockKey } = require('../services/razorpayService');
const { sendEmail, templates } = require('../services/emailService');
const { getServiceStatus, verifyFaceAttendance } = require('../services/faceVerificationService');

const getDashboardStats = async (req, res) => {
  try {
    const employer = await prisma.employerProfile.findUnique({
      where: { userId: req.user.id },
      include: {
        subscriptions: {
          where: { isActive: true },
          include: { plan: true },
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
    });

    if (!employer) {
      return res.status(404).json({ success: false, message: 'Employer profile not found.' });
    }

    const [totalJobs, activeJobs, expiredJobs, totalApplicants, shortlisted, interviewsCount, recentApps] =
      await Promise.all([
        prisma.job.count({ where: { employerId: employer.id } }),
        prisma.job.count({ where: { employerId: employer.id, status: 'ACTIVE' } }),
        prisma.job.count({ where: { employerId: employer.id, status: 'EXPIRED' } }),
        prisma.jobApplication.count({ where: { job: { employerId: employer.id } } }),
        prisma.jobApplication.count({ where: { job: { employerId: employer.id }, status: 'SHORTLISTED' } }),
        prisma.interview.count({ where: { application: { job: { employerId: employer.id } } } }),
        prisma.jobApplication.findMany({
          where: { job: { employerId: employer.id } },
          take: 5,
          orderBy: { createdAt: 'desc' },
          include: {
            job: { select: { title: true } },
            seeker: {
              include: {
                user: { select: { fullName: true, email: true, avatar: true } },
              },
            },
          },
        }),
      ]);

    const activeSubscription = employer.subscriptions[0] || null;

    res.json({
      success: true,
      stats: {
        totalJobs,
        activeJobs,
        expiredJobs,
        totalApplicants,
        shortlisted,
        interviewsCount,
        creditsRemaining: activeSubscription ? activeSubscription.creditsRemaining : 0,
        featuredCreditsRemaining: activeSubscription ? activeSubscription.featuredCreditsRemaining : 0,
        subscriptionPlan: activeSubscription ? activeSubscription.plan.name : 'No Active Plan',
        subscriptionExpiresAt: activeSubscription ? activeSubscription.endDate : null,
        verificationStatus: employer.verificationStatus,
      },
      recentApplications: recentApps,
    });
  } catch (error) {
    console.error('getDashboardStats error:', error);
    res.status(500).json({ success: false, message: 'Failed to retrieve employer statistics.' });
  }
};

const getProfile = async (req, res) => {
  try {
    const employer = await prisma.employerProfile.findUnique({
      where: { userId: req.user.id },
      include: {
        user: { select: { fullName: true, email: true, phone: true } },
        subscriptions: { include: { plan: true } },
      },
    });

    if (!employer) {
      return res.status(404).json({ success: false, message: 'Employer profile not found.' });
    }

    res.json({ success: true, profile: employer });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to load profile.' });
  }
};

const updateProfile = async (req, res) => {
  try {
    const {
      companyName,
      businessEmail,
      businessPhone,
      website,
      address,
      city,
      industry,
      companySize,
      description,
      fullName,
      phone,
    } = req.body;

    const employer = await prisma.employerProfile.findUnique({ where: { userId: req.user.id } });
    if (!employer) {
      return res.status(404).json({ success: false, message: 'Employer profile not found.' });
    }

    if (fullName || phone) {
      await prisma.user.update({
        where: { id: req.user.id },
        data: {
          fullName: fullName ? fullName.trim() : undefined,
          phone: phone ? phone.trim() : undefined,
        },
      });
    }

    const updated = await prisma.employerProfile.update({
      where: { id: employer.id },
      data: {
        companyName: companyName ? companyName.trim() : employer.companyName,
        businessEmail,
        businessPhone,
        website,
        address,
        city,
        industry,
        companySize,
        description,
      },
      include: {
        user: { select: { fullName: true, email: true, phone: true } },
      },
    });

    res.json({ success: true, message: 'Company profile updated successfully.', profile: updated });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to update employer profile.' });
  }
};

const submitVerificationDocs = async (req, res) => {
  try {
    const { documentsInfo } = req.body;
    const employer = await prisma.employerProfile.findUnique({ where: { userId: req.user.id } });

    await prisma.employerProfile.update({
      where: { id: employer.id },
      data: {
        verificationDocs: typeof documentsInfo === 'string' ? documentsInfo : JSON.stringify(documentsInfo),
        verificationStatus: 'PENDING',
      },
    });

    res.json({
      success: true,
      message: 'Business verification documents submitted. Admin will review within 24-48 business hours.',
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to submit verification documents.' });
  }
};

// Jobs Management
const getMyJobs = async (req, res) => {
  try {
    const employer = await prisma.employerProfile.findUnique({ where: { userId: req.user.id } });
    const { status, q } = req.query;

    const where = { employerId: employer.id };
    if (status) where.status = status;
    if (q) {
      where.OR = [
        { title: { contains: q } },
        { location: { contains: q } },
      ];
    }

    const jobs = await prisma.job.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        category: true,
        skills: true,
        _count: { select: { applications: true } },
      },
    });

    res.json({ success: true, data: jobs });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch jobs.' });
  }
};

const buildJobCreateData = (employer, body, markFeatured) => {
  const {
    title,
    categoryId,
    description,
    responsibilities,
    qualifications,
    minSalary,
    maxSalary,
    location,
    workplaceType = 'ONSITE',
    employmentType = 'FULL_TIME',
    experienceMin = 0,
    experienceMax,
    openings = 1,
    deadline,
    contactEmail,
    contactPhone,
    applicationMethod = 'PORTAL',
    skills = [],
    screeningQuestions = [],
    status = 'ACTIVE',
  } = body;

  return {
    employerId: employer.id,
    categoryId: parseInt(categoryId, 10),
    title: title.trim(),
    companyName: employer.companyName,
    description,
    responsibilities: responsibilities || null,
    qualifications: qualifications || null,
    minSalary: minSalary ? parseInt(minSalary, 10) : null,
    maxSalary: maxSalary ? parseInt(maxSalary, 10) : null,
    location: location.trim(),
    workplaceType,
    employmentType,
    experienceMin: parseInt(experienceMin, 10) || 0,
    experienceMax: experienceMax ? parseInt(experienceMax, 10) : null,
    openings: parseInt(openings, 10) || 1,
    deadline: deadline ? new Date(deadline) : null,
    contactEmail: contactEmail || employer.businessEmail,
    contactPhone: contactPhone || employer.businessPhone,
    applicationMethod,
    status,
    isPaid: true,
    isFeatured: markFeatured,
    skills: {
      create: (skills || []).map((s) => ({ name: typeof s === 'string' ? s : s.name })),
    },
    screeningQuestions: {
      create: (screeningQuestions || []).map((q) => ({
        question: q.question,
        questionType: q.questionType || 'text',
        isRequired: Boolean(q.isRequired),
        options: q.options ? JSON.stringify(q.options) : null,
      })),
    },
  };
};

const createJob = async (req, res) => {
  try {
    const employer = await prisma.employerProfile.findUnique({
      where: { userId: req.user.id },
      include: {
        subscriptions: {
          where: { isActive: true },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!employer) {
      return res.status(404).json({ success: false, message: 'Employer not found.' });
    }

    const activeSub = employer.subscriptions.find(
      (s) => s.creditsRemaining > 0 && new Date(s.endDate) > new Date()
    );

    const { title, categoryId, description, location, isFeatured = false } = req.body;

    if (!title || !categoryId || !description || !location) {
      return res.status(400).json({
        success: false,
        message: 'Title, category, description, and location are required.',
      });
    }

    const markFeatured = Boolean(isFeatured && activeSub && activeSub.featuredCreditsRemaining > 0);

    const job = await prisma.$transaction(async (tx) => {
      if (activeSub) {
        await tx.employerSubscription.update({
          where: { id: activeSub.id },
          data: {
            creditsRemaining: { decrement: 1 },
            featuredCreditsRemaining: markFeatured ? { decrement: 1 } : undefined,
          },
        });
      }

      return tx.job.create({
        data: buildJobCreateData(employer, req.body, markFeatured),
        include: {
          skills: true,
          screeningQuestions: true,
          category: true,
        },
      });
    });

    res.status(201).json({
      success: true,
      message: 'Job vacancy published successfully!',
      job,
      creditsRemaining: activeSub ? Math.max(0, activeSub.creditsRemaining - 1) : 0,
    });
  } catch (error) {
    console.error('createJob error:', error);
    res.status(500).json({ success: false, message: 'Failed to create job posting.', error: error.message });
  }
};

const createMultipleJobs = async (req, res) => {
  try {
    const employer = await prisma.employerProfile.findUnique({
      where: { userId: req.user.id },
      include: {
        subscriptions: {
          where: { isActive: true },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!employer) {
      return res.status(404).json({ success: false, message: 'Employer not found.' });
    }

    const { jobs } = req.body;
    if (!Array.isArray(jobs) || jobs.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Please provide at least one job to publish.',
      });
    }

    if (jobs.length > 20) {
      return res.status(400).json({
        success: false,
        message: 'You can publish up to 20 jobs at once.',
      });
    }

    for (let i = 0; i < jobs.length; i++) {
      const j = jobs[i];
      if (!j.title || !j.categoryId || !j.description || !j.location) {
        return res.status(400).json({
          success: false,
          message: `Job #${i + 1} is missing required fields (title, category, description, location).`,
        });
      }
    }

    const activeSub = employer.subscriptions.find(
      (s) => s.creditsRemaining > 0 && new Date(s.endDate) > new Date()
    );

    const createdJobs = await prisma.$transaction(async (tx) => {
      let availableFeatured = activeSub ? activeSub.featuredCreditsRemaining : 0;
      let featuredUsed = 0;
      const results = [];

      for (const jobInput of jobs) {
        const markFeatured = Boolean(jobInput.isFeatured && availableFeatured > 0);
        if (markFeatured) {
          availableFeatured -= 1;
          featuredUsed += 1;
        }

        const created = await tx.job.create({
          data: buildJobCreateData(employer, jobInput, markFeatured),
          include: {
            skills: true,
            screeningQuestions: true,
            category: true,
          },
        });
        results.push(created);
      }

      if (activeSub) {
        const decrementCredits = Math.min(activeSub.creditsRemaining, results.length);
        await tx.employerSubscription.update({
          where: { id: activeSub.id },
          data: {
            creditsRemaining: { decrement: decrementCredits },
            featuredCreditsRemaining: featuredUsed > 0 ? { decrement: featuredUsed } : undefined,
          },
        });
      }

      return results;
    });

    res.status(201).json({
      success: true,
      message: `${createdJobs.length} job${createdJobs.length === 1 ? '' : 's'} published successfully!`,
      count: createdJobs.length,
      jobs: createdJobs,
    });
  } catch (error) {
    console.error('createMultipleJobs error:', error);
    res.status(500).json({ success: false, message: 'Failed to publish jobs.', error: error.message });
  }
};

const updateJob = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const employer = await prisma.employerProfile.findUnique({ where: { userId: req.user.id } });

    const job = await prisma.job.findFirst({ where: { id, employerId: employer.id } });
    if (!job) {
      return res.status(404).json({ success: false, message: 'Job not found.' });
    }

    const {
      title,
      categoryId,
      description,
      responsibilities,
      qualifications,
      minSalary,
      maxSalary,
      location,
      workplaceType,
      employmentType,
      experienceMin,
      experienceMax,
      openings,
      deadline,
      status,
    } = req.body;

    const updated = await prisma.job.update({
      where: { id },
      data: {
        title: title ? title.trim() : job.title,
        categoryId: categoryId ? parseInt(categoryId, 10) : job.categoryId,
        description: description || job.description,
        responsibilities: responsibilities !== undefined ? responsibilities : job.responsibilities,
        qualifications: qualifications !== undefined ? qualifications : job.qualifications,
        minSalary: minSalary !== undefined ? parseInt(minSalary, 10) : job.minSalary,
        maxSalary: maxSalary !== undefined ? parseInt(maxSalary, 10) : job.maxSalary,
        location: location || job.location,
        workplaceType: workplaceType || job.workplaceType,
        employmentType: employmentType || job.employmentType,
        experienceMin: experienceMin !== undefined ? parseInt(experienceMin, 10) : job.experienceMin,
        experienceMax: experienceMax !== undefined ? parseInt(experienceMax, 10) : job.experienceMax,
        openings: openings !== undefined ? parseInt(openings, 10) : job.openings,
        deadline: deadline ? new Date(deadline) : job.deadline,
        status: status || job.status,
      },
    });

    res.json({ success: true, message: 'Job updated successfully.', job: updated });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to update job.' });
  }
};

const deleteJob = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const employer = await prisma.employerProfile.findUnique({ where: { userId: req.user.id } });

    await prisma.job.updateMany({
      where: { id, employerId: employer.id },
      data: { status: 'EXPIRED' },
    });

    res.json({ success: true, message: 'Job marked as closed/expired.' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to close job.' });
  }
};

// Applicants Management
const getApplicants = async (req, res) => {
  try {
    const employer = await prisma.employerProfile.findUnique({ where: { userId: req.user.id } });
    const { jobId, status, q } = req.query;

    const where = {
      job: { employerId: employer.id },
    };

    if (jobId) where.jobId = parseInt(jobId, 10);
    if (status) where.status = status;
    if (q) {
      where.seeker = {
        OR: [
          { user: { fullName: { contains: q } } },
          { user: { email: { contains: q } } },
          { skills: { some: { name: { contains: q } } } },
        ],
      };
    }

    const applicants = await prisma.jobApplication.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        job: { select: { id: true, title: true } },
        answers: true,
        interviews: true,
        statusHistory: { orderBy: { createdAt: 'desc' } },
        seeker: {
          include: {
            user: { select: { id: true, fullName: true, email: true, phone: true, avatar: true } },
            educations: true,
            experiences: true,
            skills: true,
          },
        },
      },
    });

    res.json({ success: true, data: applicants });
  } catch (error) {
    console.error('getApplicants error:', error);
    res.status(500).json({ success: false, message: 'Failed to retrieve applicants.' });
  }
};

const updateApplicantStage = async (req, res) => {
  try {
    const applicationId = parseInt(req.params.id, 10);
    const { status, notes } = req.body;
    const employer = await prisma.employerProfile.findUnique({
      where: { userId: req.user.id },
      include: { user: true },
    });

    const application = await prisma.jobApplication.findFirst({
      where: { id: applicationId, job: { employerId: employer.id } },
      include: {
        job: true,
        seeker: { include: { user: true } },
      },
    });

    if (!application) {
      return res.status(404).json({ success: false, message: 'Applicant not found.' });
    }

    const updated = await prisma.jobApplication.update({
      where: { id: applicationId },
      data: {
        status,
        statusHistory: {
          create: {
            status,
            changedBy: `Employer (${employer.companyName})`,
            notes: notes || `Application moved to ${status.replace('_', ' ')}`,
          },
        },
      },
    });

    // Notify Candidate in-app
    await prisma.notification.create({
      data: {
        userId: application.seeker.userId,
        title: 'Application Status Updated',
        message: `Your application for "${application.job.title}" at ${employer.companyName} is now: ${status.replace('_', ' ')}.`,
        type: 'APPLICATION',
        link: '/seeker/applications',
      },
    });

    // Send email notification to candidate
    const emailData = templates.statusUpdate(
      application.seeker.user.fullName,
      application.job.title,
      employer.companyName,
      status
    );
    sendEmail({
      to: application.seeker.user.email,
      subject: emailData.subject,
      html: emailData.html,
    }).catch(() => {});

    res.json({
      success: true,
      message: `Applicant stage updated to ${status}.`,
      application: updated,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to update applicant stage.' });
  }
};

const updateHiringNotes = async (req, res) => {
  try {
    const applicationId = parseInt(req.params.id, 10);
    const { hiringNotes } = req.body;
    const employer = await prisma.employerProfile.findUnique({ where: { userId: req.user.id } });

    const application = await prisma.jobApplication.findFirst({
      where: { id: applicationId, job: { employerId: employer.id } },
    });

    if (!application) {
      return res.status(404).json({ success: false, message: 'Application not found.' });
    }

    await prisma.jobApplication.update({
      where: { id: applicationId },
      data: { hiringNotes },
    });

    res.json({ success: true, message: 'Private hiring notes saved.' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to update notes.' });
  }
};

const scheduleInterview = async (req, res) => {
  try {
    const applicationId = parseInt(req.params.id, 10);
    const { scheduledAt, durationMinutes = 45, locationOrLink, interviewType = 'Online', notes } = req.body;

    if (!scheduledAt || !locationOrLink) {
      return res.status(400).json({ success: false, message: 'Scheduled time and meeting link/location are required.' });
    }

    const employer = await prisma.employerProfile.findUnique({ where: { userId: req.user.id } });

    const application = await prisma.jobApplication.findFirst({
      where: { id: applicationId, job: { employerId: employer.id } },
      include: {
        job: true,
        seeker: { include: { user: true } },
      },
    });

    if (!application) {
      return res.status(404).json({ success: false, message: 'Application not found.' });
    }

    const interview = await prisma.interview.create({
      data: {
        applicationId,
        scheduledAt: new Date(scheduledAt),
        durationMinutes: parseInt(durationMinutes, 10),
        locationOrLink,
        interviewType,
        notes,
      },
    });

    // Update application status to INTERVIEW_SCHEDULED
    await prisma.jobApplication.update({
      where: { id: applicationId },
      data: {
        status: 'INTERVIEW_SCHEDULED',
        statusHistory: {
          create: {
            status: 'INTERVIEW_SCHEDULED',
            changedBy: `Employer (${employer.companyName})`,
            notes: `Interview scheduled on ${new Date(scheduledAt).toLocaleString()}`,
          },
        },
      },
    });

    // Notify candidate
    await prisma.notification.create({
      data: {
        userId: application.seeker.userId,
        title: 'Interview Scheduled!',
        message: `${employer.companyName} has scheduled an interview with you on ${new Date(scheduledAt).toLocaleString()}.`,
        type: 'INTERVIEW',
        link: '/seeker/interviews',
      },
    });

    // Send email invitation
    const emailData = templates.interviewInvitation(
      application.seeker.user.fullName,
      application.job.title,
      employer.companyName,
      scheduledAt,
      locationOrLink,
      notes
    );
    sendEmail({
      to: application.seeker.user.email,
      subject: emailData.subject,
      html: emailData.html,
    }).catch(() => {});

    res.status(201).json({ success: true, message: 'Interview scheduled successfully!', interview });
  } catch (error) {
    console.error('scheduleInterview error:', error);
    res.status(500).json({ success: false, message: 'Failed to schedule interview.' });
  }
};

// Pricing & Subscriptions
const getPricingPlans = async (req, res) => {
  try {
    const plans = await prisma.pricingPlan.findMany({
      where: { isActive: true },
      orderBy: { price: 'asc' },
    });

    const parsedPlans = plans.map((p) => ({
      ...p,
      features: typeof p.features === 'string' ? JSON.parse(p.features) : p.features,
    }));

    res.json({
      success: true,
      plans: parsedPlans,
      razorpayKeyId: key_id,
      isMockKey,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to retrieve pricing plans.' });
  }
};

const createSubscriptionOrder = async (req, res) => {
  try {
    const { planId, idempotencyKey } = req.body;
    const employer = await prisma.employerProfile.findUnique({
      where: { userId: req.user.id },
      include: { user: true },
    });

    if (!employer) {
      return res.status(404).json({ success: false, message: 'Employer profile not found.' });
    }

    const plan = await prisma.pricingPlan.findUnique({ where: { id: parseInt(planId, 10) } });
    if (!plan || !plan.isActive) {
      return res.status(400).json({ success: false, message: 'Invalid or inactive plan.' });
    }

    // Check if free trial already consumed or free plan selected
    if (plan.price === 0) {
      // Direct activation of free trial
      const subscription = await prisma.employerSubscription.create({
        data: {
          employerId: employer.id,
          planId: plan.id,
          creditsRemaining: plan.jobPostingLimit,
          featuredCreditsRemaining: plan.featuredJobs,
          startDate: new Date(),
          endDate: new Date(Date.now() + plan.validityDays * 24 * 60 * 60 * 1000),
          isActive: true,
        },
      });

      return res.json({
        success: true,
        isFreePlan: true,
        message: 'Free Trial Plan activated successfully!',
        subscription,
      });
    }

    // Check idempotency if key provided
    if (idempotencyKey) {
      const existingOrder = await prisma.paymentOrder.findUnique({
        where: { idempotencyKey },
      });
      if (existingOrder && existingOrder.status === 'CREATED') {
        return res.json({
          success: true,
          order: existingOrder,
          keyId: key_id,
        });
      }
    }

    const amountInPaise = plan.price * 100;
    const receipt = `rcpt_${employer.id}_${Date.now().toString().slice(-6)}`;

    const rzpOrder = await createOrder({
      amount: amountInPaise,
      currency: 'INR',
      receipt,
      notes: {
        employerId: employer.id,
        planId: plan.id,
        companyName: employer.companyName,
      },
    });

    const paymentOrder = await prisma.paymentOrder.create({
      data: {
        employerId: employer.id,
        planId: plan.id,
        orderId: rzpOrder.id,
        amount: amountInPaise,
        currency: 'INR',
        receipt,
        status: 'CREATED',
        idempotencyKey: idempotencyKey || null,
      },
    });

    res.json({
      success: true,
      order: paymentOrder,
      keyId: key_id,
      plan,
      isMockKey,
    });
  } catch (error) {
    console.error('createSubscriptionOrder error:', error);
    res.status(500).json({ success: false, message: 'Failed to create payment order.' });
  }
};

const verifySubscriptionPayment = async (req, res) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, method = 'card' } = req.body;

    if (!razorpay_order_id || !razorpay_payment_id) {
      return res.status(400).json({ success: false, message: 'Missing payment parameters.' });
    }

    const order = await prisma.paymentOrder.findUnique({
      where: { orderId: razorpay_order_id },
      include: {
        plan: true,
        employer: { include: { user: true } },
      },
    });

    if (!order) {
      return res.status(404).json({ success: false, message: 'Order record not found.' });
    }

    if (order.status === 'PAID') {
      return res.json({
        success: true,
        message: 'Payment already processed and credits applied.',
      });
    }

    // Verify cryptographic signature server-side
    const isValid = verifyPaymentSignature({
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    });

    if (!isValid) {
      await prisma.paymentOrder.update({
        where: { id: order.id },
        data: { status: 'FAILED' },
      });

      return res.status(400).json({
        success: false,
        message: 'Payment verification failed. Invalid cryptographic signature.',
      });
    }

    const invoiceNumber = `INV-${new Date().getFullYear()}-${order.id.toString().padStart(4, '0')}`;

    // Transaction to update order, create transaction, activate subscription & credits
    await prisma.$transaction(async (tx) => {
      await tx.paymentOrder.update({
        where: { id: order.id },
        data: { status: 'PAID' },
      });

      await tx.paymentTransaction.create({
        data: {
          paymentOrderId: order.id,
          paymentId: razorpay_payment_id,
          signature: razorpay_signature || null,
          amount: order.amount,
          method,
          status: 'SUCCESS',
          invoiceNumber,
        },
      });

      await tx.employerSubscription.create({
        data: {
          employerId: order.employerId,
          planId: order.planId,
          creditsRemaining: order.plan.jobPostingLimit,
          featuredCreditsRemaining: order.plan.featuredJobs,
          startDate: new Date(),
          endDate: new Date(Date.now() + order.plan.validityDays * 24 * 60 * 60 * 1000),
          isActive: true,
        },
      });
    });

    // Send confirmation email
    const emailData = templates.paymentReceipt(
      order.employer.user.fullName,
      order.employer.companyName,
      order.plan.name,
      order.amount,
      invoiceNumber
    );
    sendEmail({
      to: order.employer.user.email,
      subject: emailData.subject,
      html: emailData.html,
    }).catch(() => {});

    res.json({
      success: true,
      message: 'Payment verified successfully! Your subscription credits are active.',
      invoiceNumber,
    });
  } catch (error) {
    console.error('verifySubscriptionPayment error:', error);
    res.status(500).json({ success: false, message: 'Payment verification failed.' });
  }
};

// Attendance & Employee Management
const getEmployees = async (req, res) => {
  try {
    const employer = await prisma.employerProfile.findUnique({ where: { userId: req.user.id } });
    const employees = await prisma.employee.findMany({
      where: { employerId: employer.id },
      orderBy: { createdAt: 'desc' },
      include: {
        _count: { select: { attendanceRecords: true } },
      },
    });

    res.json({ success: true, data: employees });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch employees.' });
  }
};

const createEmployee = async (req, res) => {
  try {
    const employer = await prisma.employerProfile.findUnique({ where: { userId: req.user.id } });
    const { employeeCode, fullName, email, department, designation, pin } = req.body;

    if (!employeeCode || !fullName || !email) {
      return res.status(400).json({ success: false, message: 'Employee code, full name, and email are required.' });
    }

    const existing = await prisma.employee.findUnique({
      where: { employerId_employeeCode: { employerId: employer.id, employeeCode: employeeCode.trim() } },
    });

    if (existing) {
      return res.status(409).json({ success: false, message: 'An employee with this code already exists.' });
    }

    const employee = await prisma.employee.create({
      data: {
        employerId: employer.id,
        employeeCode: employeeCode.trim().toUpperCase(),
        fullName: fullName.trim(),
        email: email.trim().toLowerCase(),
        department,
        designation,
        pin: pin ? pin.trim() : '1234',
        faceEnrolled: false,
      },
    });

    res.status(201).json({ success: true, message: 'Employee added successfully.', employee });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to create employee.' });
  }
};

const getAttendanceRecords = async (req, res) => {
  try {
    const employer = await prisma.employerProfile.findUnique({ where: { userId: req.user.id } });
    const { date, employeeId } = req.query;

    const where = {
      employee: { employerId: employer.id },
    };

    if (date) {
      const parsedDate = new Date(date);
      parsedDate.setHours(0, 0, 0, 0);
      where.date = parsedDate;
    }

    if (employeeId) {
      where.employeeId = parseInt(employeeId, 10);
    }

    const records = await prisma.attendanceRecord.findMany({
      where,
      orderBy: { date: 'desc' },
      include: {
        employee: { select: { id: true, employeeCode: true, fullName: true, department: true } },
        corrections: { orderBy: { createdAt: 'desc' } },
      },
    });

    res.json({ success: true, data: records });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch attendance records.' });
  }
};

const normalizeAttendanceDate = (inputDate) => {
  if (!inputDate) {
    const todayStr = new Date().toISOString().split('T')[0];
    return new Date(`${todayStr}T00:00:00.000Z`);
  }
  if (typeof inputDate === 'string') {
    const dateStr = inputDate.split('T')[0];
    return new Date(`${dateStr}T00:00:00.000Z`);
  }
  const isoStr = inputDate.toISOString().split('T')[0];
  return new Date(`${isoStr}T00:00:00.000Z`);
};

const recordManualAttendance = async (req, res) => {
  try {
    const employer = await prisma.employerProfile.findUnique({
      where: { userId: req.user.id },
      include: { user: true },
    });
    const { employeeId, date, checkInTime, checkOutTime, status = 'PRESENT', notes } = req.body;

    if (!employeeId || !date) {
      return res.status(400).json({ success: false, message: 'Employee ID and date are required.' });
    }

    const employee = await prisma.employee.findFirst({
      where: { id: parseInt(employeeId, 10), employerId: employer.id },
    });

    if (!employee) {
      return res.status(404).json({ success: false, message: 'Employee not found.' });
    }

    const targetDate = normalizeAttendanceDate(date);

    const existingRecord = await prisma.attendanceRecord.findFirst({
      where: {
        employeeId: employee.id,
        date: targetDate,
      },
    });

    let record;
    if (existingRecord) {
      record = await prisma.attendanceRecord.update({
        where: { id: existingRecord.id },
        data: {
          checkInTime: checkInTime ? new Date(checkInTime) : existingRecord.checkInTime,
          checkOutTime: checkOutTime ? new Date(checkOutTime) : existingRecord.checkOutTime,
          status,
          notes: notes || existingRecord.notes,
          recordedBy: `Employer (${employer.user.fullName})`,
        },
      });
    } else {
      record = await prisma.attendanceRecord.create({
        data: {
          employeeId: employee.id,
          date: targetDate,
          checkInTime: checkInTime ? new Date(checkInTime) : new Date(),
          checkOutTime: checkOutTime ? new Date(checkOutTime) : null,
          method: 'MANUAL',
          status,
          notes,
          recordedBy: `Employer (${employer.user.fullName})`,
          verified: true,
        },
      });
    }

    res.json({ success: true, message: 'Attendance record saved successfully.', record });
  } catch (error) {
    console.error('recordManualAttendance error:', error);
    res.status(500).json({ success: false, message: 'Failed to record attendance.' });
  }
};

const getBiometricStatus = (req, res) => {
  const status = getServiceStatus();
  res.json({ success: true, status });
};

const punchFaceAttendance = async (req, res) => {
  try {
    const { employeeId, imageBase64, action = 'PUNCH_IN', consentGiven, allowDemoBypass } = req.body;

    const employer = await prisma.employerProfile.findUnique({ where: { userId: req.user.id } });
    const employee = await prisma.employee.findFirst({
      where: { id: parseInt(employeeId, 10), employerId: employer.id },
    });

    if (!employee) {
      return res.status(404).json({ success: false, message: 'Employee record not found.' });
    }

    const verificationResult = await verifyFaceAttendance({
      imageBase64,
      employeeId: employee.id,
      consentGiven: Boolean(consentGiven),
      allowDemoBypass: Boolean(allowDemoBypass),
    });

    if (!verificationResult.success) {
      // Record failed session for audit
      await prisma.faceVerificationSession.create({
        data: {
          employeeId: employee.id,
          action,
          outcome: verificationResult.code || 'FAILED_NO_MATCH',
          providerUsed: verificationResult.isConfigured ? 'Production-Biometric' : 'Unconfigured-Provider',
          deviceInfo: req.headers['user-agent'],
          ipAddress: req.ip,
        },
      });

      return res.status(400).json({
        success: false,
        code: verificationResult.code,
        message: verificationResult.message,
        guidance: verificationResult.guidance,
      });
    }

    const targetDate = normalizeAttendanceDate();

    // Record session
    await prisma.faceVerificationSession.create({
      data: {
        employeeId: employee.id,
        action,
        outcome: 'SUCCESS',
        livenessScore: verificationResult.livenessScore,
        confidenceScore: verificationResult.confidenceScore,
        providerUsed: verificationResult.providerUsed,
        deviceInfo: req.headers['user-agent'],
        ipAddress: req.ip,
      },
    });

    const existingRecord = await prisma.attendanceRecord.findFirst({
      where: {
        employeeId: employee.id,
        date: targetDate,
      },
    });

    // Record attendance
    let record;
    if (action === 'PUNCH_IN') {
      if (existingRecord) {
        record = await prisma.attendanceRecord.update({
          where: { id: existingRecord.id },
          data: {
            checkInTime: new Date(),
            method: 'FACE_VERIFICATION',
            verified: true,
            livenessScore: verificationResult.livenessScore,
          },
        });
      } else {
        record = await prisma.attendanceRecord.create({
          data: {
            employeeId: employee.id,
            date: targetDate,
            checkInTime: new Date(),
            method: 'FACE_VERIFICATION',
            status: 'PRESENT',
            recordedBy: 'Self (Face Verification)',
            verified: true,
            livenessScore: verificationResult.livenessScore,
          },
        });
      }
    } else {
      if (existingRecord) {
        record = await prisma.attendanceRecord.update({
          where: { id: existingRecord.id },
          data: {
            checkOutTime: new Date(),
          },
        });
      } else {
        record = await prisma.attendanceRecord.create({
          data: {
            employeeId: employee.id,
            date: targetDate,
            checkOutTime: new Date(),
            method: 'FACE_VERIFICATION',
            status: 'PRESENT',
            recordedBy: 'Self (Face Verification)',
            verified: true,
            livenessScore: verificationResult.livenessScore,
          },
        });
      }
    }

    res.json({
      success: true,
      message: `Face verification confirmed! ${action === 'PUNCH_IN' ? 'Check-in' : 'Check-out'} recorded.`,
      record,
      livenessScore: verificationResult.livenessScore,
      notice: verificationResult.notice,
    });
  } catch (error) {
    console.error('punchFaceAttendance error:', error);
    res.status(500).json({ success: false, message: 'Failed to process face attendance punch.' });
  }
};

const punchPinAttendance = async (req, res) => {
  try {
    const { employeeId, pin, action = 'PUNCH_IN' } = req.body;
    const employer = await prisma.employerProfile.findUnique({ where: { userId: req.user.id } });

    const employee = await prisma.employee.findFirst({
      where: { id: parseInt(employeeId, 10), employerId: employer.id },
    });

    if (!employee) {
      return res.status(404).json({ success: false, message: 'Employee not found.' });
    }

    if (employee.pin && employee.pin !== pin) {
      return res.status(401).json({ success: false, message: 'Incorrect employee PIN.' });
    }

    const targetDate = normalizeAttendanceDate();

    const existingRecord = await prisma.attendanceRecord.findFirst({
      where: {
        employeeId: employee.id,
        date: targetDate,
      },
    });

    let record;
    if (action === 'PUNCH_IN') {
      if (existingRecord) {
        record = await prisma.attendanceRecord.update({
          where: { id: existingRecord.id },
          data: {
            checkInTime: new Date(),
            method: 'PIN',
            recordedBy: 'Self (PIN Alternative)',
          },
        });
      } else {
        record = await prisma.attendanceRecord.create({
          data: {
            employeeId: employee.id,
            date: targetDate,
            checkInTime: new Date(),
            method: 'PIN',
            status: 'PRESENT',
            recordedBy: 'Self (PIN Alternative)',
            verified: true,
          },
        });
      }
    } else {
      if (existingRecord) {
        record = await prisma.attendanceRecord.update({
          where: { id: existingRecord.id },
          data: { checkOutTime: new Date() },
        });
      } else {
        record = await prisma.attendanceRecord.create({
          data: {
            employeeId: employee.id,
            date: targetDate,
            checkOutTime: new Date(),
            method: 'PIN',
            status: 'PRESENT',
            recordedBy: 'Self (PIN Alternative)',
            verified: true,
          },
        });
      }
    }

    res.json({
      success: true,
      message: `PIN verified! ${action === 'PUNCH_IN' ? 'Check-in' : 'Check-out'} recorded.`,
      record,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'PIN punch failed.' });
  }
};

const requestAttendanceCorrection = async (req, res) => {
  try {
    const { attendanceRecordId, correctedCheckIn, correctedCheckOut, reason } = req.body;

    if (!attendanceRecordId || !reason) {
      return res.status(400).json({ success: false, message: 'Attendance ID and reason are required.' });
    }

    const record = await prisma.attendanceRecord.findUnique({
      where: { id: parseInt(attendanceRecordId, 10) },
      include: { employee: true },
    });

    if (!record) {
      return res.status(404).json({ success: false, message: 'Attendance record not found.' });
    }

    const correction = await prisma.attendanceCorrection.create({
      data: {
        attendanceRecordId: record.id,
        requestedBy: `Employer (${req.user.fullName})`,
        originalCheckIn: record.checkInTime,
        originalCheckOut: record.checkOutTime,
        correctedCheckIn: correctedCheckIn ? new Date(correctedCheckIn) : record.checkInTime,
        correctedCheckOut: correctedCheckOut ? new Date(correctedCheckOut) : record.checkOutTime,
        reason,
        status: 'APPROVED',
      },
    });

    // Apply the correction directly
    await prisma.attendanceRecord.update({
      where: { id: record.id },
      data: {
        checkInTime: correctedCheckIn ? new Date(correctedCheckIn) : record.checkInTime,
        checkOutTime: correctedCheckOut ? new Date(correctedCheckOut) : record.checkOutTime,
        notes: `Correction applied: ${reason}`,
      },
    });

    res.json({ success: true, message: 'Attendance correction recorded and applied.', correction });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to record attendance correction.' });
  }
};

module.exports = {
  getDashboardStats,
  getProfile,
  updateProfile,
  submitVerificationDocs,
  getMyJobs,
  createJob,
  createMultipleJobs,
  updateJob,
  deleteJob,
  getApplicants,
  updateApplicantStage,
  updateHiringNotes,
  scheduleInterview,
  getPricingPlans,
  createSubscriptionOrder,
  verifySubscriptionPayment,
  getEmployees,
  createEmployee,
  getAttendanceRecords,
  recordManualAttendance,
  getBiometricStatus,
  punchFaceAttendance,
  punchPinAttendance,
  requestAttendanceCorrection,
};
