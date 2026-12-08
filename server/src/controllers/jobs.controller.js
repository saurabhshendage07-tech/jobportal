const prisma = require('../prisma/client');

const getJobs = async (req, res) => {
  try {
    const {
      q,
      category,
      location,
      workplaceType,
      employmentType,
      salaryMin,
      salaryMax,
      experience,
      featured,
      sortBy = 'latest',
      page = 1,
      limit = 10,
    } = req.query;

    const pageNum = parseInt(page, 10) || 1;
    const limitNum = parseInt(limit, 10) || 10;
    const skip = (pageNum - 1) * limitNum;

    // Build Prisma filter
    const where = {
      status: 'ACTIVE',
    };

    if (q) {
      where.OR = [
        { title: { contains: q } },
        { description: { contains: q } },
        { companyName: { contains: q } },
        { skills: { some: { name: { contains: q } } } },
      ];
    }

    if (category) {
      if (!isNaN(category)) {
        where.categoryId = parseInt(category, 10);
      } else {
        where.category = { slug: category };
      }
    }

    if (location) {
      where.location = { contains: location };
    }

    if (workplaceType) {
      where.workplaceType = workplaceType.toUpperCase();
    }

    if (employmentType) {
      where.employmentType = employmentType.toUpperCase();
    }

    if (salaryMin) {
      where.maxSalary = { gte: parseInt(salaryMin, 10) };
    }

    if (salaryMax) {
      where.minSalary = { lte: parseInt(salaryMax, 10) };
    }

    if (experience) {
      where.experienceMin = { lte: parseInt(experience, 10) };
    }

    if (featured === 'true') {
      where.isFeatured = true;
    }

    // Determine orderBy
    let orderBy = [{ isFeatured: 'desc' }, { createdAt: 'desc' }];
    if (sortBy === 'salary_high') {
      orderBy = [{ maxSalary: 'desc' }];
    } else if (sortBy === 'salary_low') {
      orderBy = [{ minSalary: 'asc' }];
    } else if (sortBy === 'oldest') {
      orderBy = [{ createdAt: 'asc' }];
    }

    const [total, jobs] = await Promise.all([
      prisma.job.count({ where }),
      prisma.job.findMany({
        where,
        skip,
        take: limitNum,
        orderBy,
        include: {
          category: true,
          skills: true,
          employer: {
            select: {
              id: true,
              companyName: true,
              logo: true,
              city: true,
              industry: true,
              verificationStatus: true,
            },
          },
        },
      }),
    ]);

    // If seeker user is logged in, mark bookmarked jobs
    let bookmarkedJobIds = new Set();
    if (req.user && req.user.seekerProfile) {
      const saved = await prisma.savedJob.findMany({
        where: { seekerId: req.user.seekerProfile.id },
        select: { jobId: true },
      });
      bookmarkedJobIds = new Set(saved.map((s) => s.jobId));
    }

    const jobsWithSavedState = jobs.map((j) => ({
      ...j,
      isSaved: bookmarkedJobIds.has(j.id),
    }));

    res.json({
      success: true,
      data: jobsWithSavedState,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (error) {
    console.error('getJobs error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch jobs.', error: error.message });
  }
};

const getJobById = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (isNaN(id)) {
      return res.status(400).json({ success: false, message: 'Invalid job ID.' });
    }

    const job = await prisma.job.findUnique({
      where: { id },
      include: {
        category: true,
        skills: true,
        screeningQuestions: true,
        employer: {
          include: {
            user: {
              select: {
                fullName: true,
                email: true,
                phone: true,
              },
            },
          },
        },
      },
    });

    if (!job) {
      return res.status(404).json({ success: false, message: 'Job not found or has been removed.' });
    }

    // Increment views count asynchronously
    prisma.job.update({
      where: { id },
      data: { viewsCount: { increment: 1 } },
    }).catch(() => {});

    // Check if current user has already applied or saved
    let hasApplied = false;
    let isSaved = false;
    let applicationStatus = null;

    if (req.user && req.user.seekerProfile) {
      const seekerId = req.user.seekerProfile.id;
      const app = await prisma.jobApplication.findUnique({
        where: { jobId_seekerId: { jobId: id, seekerId } },
      });
      if (app) {
        hasApplied = true;
        applicationStatus = app.status;
      }

      const saved = await prisma.savedJob.findUnique({
        where: { seekerId_jobId: { seekerId, jobId: id } },
      });
      if (saved) isSaved = true;
    }

    // Find similar jobs in same category
    const similarJobs = await prisma.job.findMany({
      where: {
        categoryId: job.categoryId,
        id: { not: job.id },
        status: 'ACTIVE',
      },
      take: 4,
      include: {
        employer: {
          select: { companyName: true, logo: true, verificationStatus: true },
        },
        skills: true,
      },
    });

    res.json({
      success: true,
      data: {
        ...job,
        hasApplied,
        isSaved,
        applicationStatus,
      },
      similarJobs,
    });
  } catch (error) {
    console.error('getJobById error:', error);
    res.status(500).json({ success: false, message: 'Failed to retrieve job details.' });
  }
};

const getCategories = async (req, res) => {
  try {
    const categories = await prisma.jobCategory.findMany({
      include: {
        _count: {
          select: { jobs: { where: { status: 'ACTIVE' } } },
        },
      },
      orderBy: { name: 'asc' },
    });

    const formatted = categories.map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      icon: c.icon,
      description: c.description,
      jobCount: c._count.jobs,
    }));

    res.json({ success: true, data: formatted });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch categories.' });
  }
};

const getPlatformStats = async (req, res) => {
  try {
    const [totalJobs, totalCompanies, totalCandidates, totalApplications] = await Promise.all([
      prisma.job.count({ where: { status: 'ACTIVE' } }),
      prisma.employerProfile.count({ where: { verificationStatus: 'APPROVED' } }),
      prisma.seekerProfile.count(),
      prisma.jobApplication.count(),
    ]);

    res.json({
      success: true,
      stats: {
        activeJobs: totalJobs,
        verifiedCompanies: totalCompanies,
        registeredCandidates: totalCandidates,
        applicationsProcessed: totalApplications,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch platform stats.' });
  }
};

const getHomepageContent = async (req, res) => {
  try {
    const [slides, promoVideoRecord, featuredJobs, featuredCompanies] = await Promise.all([
      prisma.carouselSlide.findMany({
        where: { isActive: true },
        orderBy: { orderIndex: 'asc' },
      }),
      prisma.homepageContent.findUnique({
        where: { key: 'promo_video' },
      }),
      prisma.job.findMany({
        where: { status: 'ACTIVE' },
        take: 9,
        orderBy: [{ isFeatured: 'desc' }, { createdAt: 'desc' }],
        include: {
          category: true,
          skills: true,
          employer: {
            select: { companyName: true, logo: true, verificationStatus: true, city: true },
          },
        },
      }),
      prisma.employerProfile.findMany({
        where: {
          OR: [
            { verificationStatus: 'APPROVED' },
            { jobs: { some: { status: 'ACTIVE' } } },
          ],
        },
        take: 12,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          companyName: true,
          logo: true,
          industry: true,
          city: true,
          verificationStatus: true,
          _count: { select: { jobs: { where: { status: 'ACTIVE' } } } },
        },
      }),
    ]);

    let promoVideo = {
      title: 'Discover the Future of Intelligent Recruitment',
      description: 'Watch how our platform unites ambitious professionals and forward-thinking enterprises through verified credentials and seamless collaboration.',
      videoUrl: 'builtin://nexthire-overview',
      posterUrl: 'https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?auto=format&fit=crop&w=1200&q=80',
      durationText: '1:00 min',
    };

    if (promoVideoRecord && promoVideoRecord.value) {
      try {
        promoVideo = JSON.parse(promoVideoRecord.value);
      } catch (e) {}
    }

    res.json({
      success: true,
      slides,
      promoVideo,
      featuredJobs,
      featuredCompanies,
    });
  } catch (error) {
    console.error('getHomepageContent error:', error);
    res.status(500).json({ success: false, message: 'Failed to load homepage content.' });
  }
};

const reportJob = async (req, res) => {
  try {
    const jobId = parseInt(req.params.id, 10);
    const { reason, details } = req.body;

    if (!reason) {
      return res.status(400).json({ success: false, message: 'Please specify a reason for reporting.' });
    }

    const job = await prisma.job.findUnique({ where: { id: jobId } });
    if (!job) {
      return res.status(404).json({ success: false, message: 'Job not found.' });
    }

    const userId = req.user ? req.user.id : 1; // Fallback or authenticated user

    await prisma.jobReport.create({
      data: {
        jobId,
        reportedByUserId: userId,
        reason,
        details: details || null,
        status: 'PENDING',
      },
    });

    res.json({
      success: true,
      message: 'Thank you for your report. Our moderation team will investigate this listing.',
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to submit report.' });
  }
};

module.exports = {
  getJobs,
  getJobById,
  getCategories,
  getPlatformStats,
  getHomepageContent,
  reportJob,
};
