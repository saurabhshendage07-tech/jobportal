const prisma = require('../prisma/client');
const { stringify } = require('csv-stringify/sync');

const getDashboardMetrics = async (req, res) => {
  try {
    const [
      totalUsers,
      totalSeekers,
      totalEmployers,
      activeJobs,
      pendingJobs,
      totalApplications,
      totalOrders,
      paidTransactions,
      recentUsers,
      recentPayments,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { role: 'SEEKER' } }),
      prisma.user.count({ where: { role: 'EMPLOYER' } }),
      prisma.job.count({ where: { status: 'ACTIVE' } }),
      prisma.job.count({ where: { status: 'PENDING' } }),
      prisma.jobApplication.count(),
      prisma.paymentOrder.count({ where: { status: 'PAID' } }),
      prisma.paymentTransaction.findMany({
        where: { status: 'SUCCESS' },
        select: { amount: true, createdAt: true },
      }),
      prisma.user.findMany({
        take: 5,
        orderBy: { createdAt: 'desc' },
        select: { id: true, fullName: true, email: true, role: true, isActive: true, createdAt: true },
      }),
      prisma.paymentTransaction.findMany({
        take: 5,
        orderBy: { createdAt: 'desc' },
        include: {
          order: {
            include: {
              employer: { select: { companyName: true } },
              plan: { select: { name: true } },
            },
          },
        },
      }),
    ]);

    // Calculate total revenue in INR (transactions store amount in paise)
    const totalRevenuePaise = paidTransactions.reduce((acc, curr) => acc + (curr.amount || 0), 0);
    const totalRevenueInr = Math.round(totalRevenuePaise / 100);

    // Distribution by month for chart
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthlyRevenueMap = {};
    monthNames.forEach((m) => (monthlyRevenueMap[m] = 0));

    paidTransactions.forEach((t) => {
      const month = monthNames[new Date(t.createdAt).getMonth()];
      monthlyRevenueMap[month] += Math.round(t.amount / 100);
    });

    const revenueChartData = Object.keys(monthlyRevenueMap).map((m) => ({
      month: m,
      revenue: monthlyRevenueMap[m],
    }));

    // Categories breakdown
    const categoryStats = await prisma.jobCategory.findMany({
      include: { _count: { select: { jobs: true } } },
    });

    res.json({
      success: true,
      metrics: {
        totalUsers,
        totalSeekers,
        totalEmployers,
        activeJobs,
        pendingJobs,
        totalApplications,
        paidJobOrders: totalOrders,
        totalRevenueInr,
      },
      revenueChartData,
      categoryDistribution: categoryStats.map((c) => ({ name: c.name, count: c._count.jobs })),
      recentUsers,
      recentPayments,
    });
  } catch (error) {
    console.error('getDashboardMetrics error:', error);
    res.status(500).json({ success: false, message: 'Failed to retrieve admin dashboard metrics.' });
  }
};

// User Management
const getUsers = async (req, res) => {
  try {
    const { role, status, q, page = 1, limit = 15 } = req.query;
    const pageNum = parseInt(page, 10);
    const limitNum = parseInt(limit, 10);
    const skip = (pageNum - 1) * limitNum;

    const where = {};
    if (role) where.role = role.toUpperCase();
    if (status === 'ACTIVE') where.isActive = true;
    if (status === 'SUSPENDED') where.isActive = false;
    if (q) {
      where.OR = [
        { fullName: { contains: q } },
        { email: { contains: q } },
      ];
    }

    const [total, users] = await Promise.all([
      prisma.user.count({ where }),
      prisma.user.findMany({
        where,
        skip,
        take: limitNum,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          fullName: true,
          email: true,
          phone: true,
          role: true,
          isActive: true,
          isVerified: true,
          createdAt: true,
          employerProfile: { select: { companyName: true, verificationStatus: true } },
          seekerProfile: { select: { profileCompletion: true } },
        },
      }),
    ]);

    res.json({
      success: true,
      users,
      pagination: {
        total,
        page: pageNum,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch users.' });
  }
};

const updateUserStatus = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const { isActive } = req.body;

    const user = await prisma.user.update({
      where: { id },
      data: { isActive: Boolean(isActive) },
    });

    await prisma.auditLog.create({
      data: {
        userId: req.user.id,
        action: isActive ? 'USER_ACTIVATED' : 'USER_SUSPENDED',
        entityType: 'USER',
        entityId: id.toString(),
        details: `User ${user.email} status changed to ${isActive ? 'Active' : 'Suspended'}`,
      },
    });

    res.json({ success: true, message: `User account is now ${isActive ? 'active' : 'suspended'}.`, user });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to update user status.' });
  }
};

// Employer Verification
const getEmployers = async (req, res) => {
  try {
    const { status, q } = req.query;
    const where = {};
    if (status) where.verificationStatus = status.toUpperCase();
    if (q) {
      where.OR = [
        { companyName: { contains: q } },
        { user: { email: { contains: q } } },
      ];
    }

    const employers = await prisma.employerProfile.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: { fullName: true, email: true, phone: true } },
        _count: { select: { jobs: true } },
      },
    });

    res.json({ success: true, data: employers });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch employers.' });
  }
};

const reviewEmployerVerification = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const { status, notes } = req.body; // status: APPROVED or REJECTED

    if (!['APPROVED', 'REJECTED', 'PENDING'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid verification status.' });
    }

    const employer = await prisma.employerProfile.update({
      where: { id },
      data: {
        verificationStatus: status,
        verificationNotes: notes || null,
        verifiedAt: status === 'APPROVED' ? new Date() : null,
      },
      include: { user: true },
    });

    // Notify Employer
    await prisma.notification.create({
      data: {
        userId: employer.userId,
        title: `Employer Verification ${status}`,
        message: status === 'APPROVED'
          ? 'Your business credentials have been verified! Verified badge is now active on your company profile and job postings.'
          : `Your employer verification was not approved: ${notes || 'Please resubmit valid registration documents.'}`,
        type: 'SYSTEM',
        link: '/employer/profile',
      },
    });

    res.json({ success: true, message: `Employer verification ${status.toLowerCase()} successfully.`, employer });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to review verification.' });
  }
};

// Job Moderation
const getAllJobs = async (req, res) => {
  try {
    const { status, q, page = 1, limit = 15 } = req.query;
    const pageNum = parseInt(page, 10);
    const limitNum = parseInt(limit, 10);
    const skip = (pageNum - 1) * limitNum;

    const where = {};
    if (status) where.status = status.toUpperCase();
    if (q) {
      where.OR = [
        { title: { contains: q } },
        { companyName: { contains: q } },
      ];
    }

    const [total, jobs] = await Promise.all([
      prisma.job.count({ where }),
      prisma.job.findMany({
        where,
        skip,
        take: limitNum,
        orderBy: { createdAt: 'desc' },
        include: {
          category: true,
          employer: { select: { companyName: true, verificationStatus: true } },
          _count: { select: { applications: true, reports: true } },
        },
      }),
    ]);

    res.json({
      success: true,
      jobs,
      pagination: {
        total,
        page: pageNum,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch jobs.' });
  }
};

const updateJobModeration = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const { status, isFeatured } = req.body;

    const data = {};
    if (status) data.status = status.toUpperCase();
    if (isFeatured !== undefined) data.isFeatured = Boolean(isFeatured);

    const job = await prisma.job.update({
      where: { id },
      data,
    });

    res.json({ success: true, message: 'Job moderation status updated.', job });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to update job status.' });
  }
};

// Categories Management
const createCategory = async (req, res) => {
  try {
    const { name, slug, icon, description } = req.body;
    if (!name || !slug) {
      return res.status(400).json({ success: false, message: 'Category name and slug are required.' });
    }

    const cat = await prisma.jobCategory.create({
      data: { name: name.trim(), slug: slug.trim().toLowerCase(), icon: icon || 'bi-briefcase', description },
    });

    res.status(201).json({ success: true, category: cat });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to create category.' });
  }
};

const updateCategory = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const { name, icon, description } = req.body;

    const cat = await prisma.jobCategory.update({
      where: { id },
      data: { name, icon, description },
    });

    res.json({ success: true, category: cat });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to update category.' });
  }
};

const deleteCategory = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const jobsCount = await prisma.job.count({ where: { categoryId: id } });
    if (jobsCount > 0) {
      return res.status(400).json({
        success: false,
        message: `Cannot delete category: ${jobsCount} jobs are currently mapped to it.`,
      });
    }

    await prisma.jobCategory.delete({ where: { id } });
    res.json({ success: true, message: 'Category deleted successfully.' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to delete category.' });
  }
};

// Pricing Plans Management
const getPlans = async (req, res) => {
  try {
    const plans = await prisma.pricingPlan.findMany({ orderBy: { price: 'asc' } });
    res.json({
      success: true,
      plans: plans.map((p) => ({
        ...p,
        features: typeof p.features === 'string' ? JSON.parse(p.features) : p.features,
      })),
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch plans.' });
  }
};

const updatePlan = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const { name, price, jobPostingLimit, validityDays, featuredJobs, features, isActive } = req.body;

    const updated = await prisma.pricingPlan.update({
      where: { id },
      data: {
        name,
        price: price !== undefined ? parseInt(price, 10) : undefined,
        jobPostingLimit: jobPostingLimit !== undefined ? parseInt(jobPostingLimit, 10) : undefined,
        validityDays: validityDays !== undefined ? parseInt(validityDays, 10) : undefined,
        featuredJobs: featuredJobs !== undefined ? parseInt(featuredJobs, 10) : undefined,
        features: features ? (typeof features === 'string' ? features : JSON.stringify(features)) : undefined,
        isActive: isActive !== undefined ? Boolean(isActive) : undefined,
      },
    });

    res.json({ success: true, message: 'Plan updated successfully.', plan: updated });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to update plan.' });
  }
};

// Payments & Transactions
const getTransactions = async (req, res) => {
  try {
    const transactions = await prisma.paymentTransaction.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        order: {
          include: {
            employer: { select: { companyName: true, user: { select: { email: true } } } },
            plan: { select: { name: true, price: true } },
          },
        },
      },
    });

    res.json({ success: true, data: transactions });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch transactions.' });
  }
};

// Homepage CMS (Promo Video & 3 Carousel Slides)
const getCmsContent = async (req, res) => {
  try {
    const [promoVideoRecord, slides] = await Promise.all([
      prisma.homepageContent.findUnique({ where: { key: 'promo_video' } }),
      prisma.carouselSlide.findMany({ orderBy: { orderIndex: 'asc' } }),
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

    res.json({ success: true, promoVideo, slides });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch CMS content.' });
  }
};

const updatePromoVideo = async (req, res) => {
  try {
    const { title, description, videoUrl, posterUrl, durationText } = req.body;

    const data = JSON.stringify({
      title: title || 'Intelligent Recruitment Platform',
      description: description || 'Watch how JobPortal accelerates hiring and talent connection.',
      videoUrl,
      posterUrl,
      durationText: durationText || '1:00 min',
    });

    await prisma.homepageContent.upsert({
      where: { key: 'promo_video' },
      update: { value: data },
      create: { key: 'promo_video', value: data },
    });

    res.json({ success: true, message: 'Promotional video configuration updated successfully.' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to update video configuration.' });
  }
};

const updateCarouselSlide = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const { title, subtitle, imageUrl, ctaText, ctaLink, orderIndex, isActive } = req.body;

    const slide = await prisma.carouselSlide.update({
      where: { id },
      data: {
        title,
        subtitle,
        imageUrl,
        ctaText,
        ctaLink,
        orderIndex: orderIndex !== undefined ? parseInt(orderIndex, 10) : undefined,
        isActive: isActive !== undefined ? Boolean(isActive) : undefined,
      },
    });

    res.json({ success: true, message: 'Carousel slide updated successfully.', slide });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to update carousel slide.' });
  }
};

// Job Reports & Complaints
const getJobReports = async (req, res) => {
  try {
    const reports = await prisma.jobReport.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        job: { select: { id: true, title: true, companyName: true, status: true } },
      },
    });

    res.json({ success: true, data: reports });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch job reports.' });
  }
};

const resolveJobReport = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const { status, action } = req.body; // status: RESOLVED or DISMISSED, action: 'FLAG_JOB' etc.

    const report = await prisma.jobReport.update({
      where: { id },
      data: { status: status || 'RESOLVED' },
      include: { job: true },
    });

    if (action === 'FLAG_JOB') {
      await prisma.job.update({
        where: { id: report.jobId },
        data: { status: 'FLAGGED' },
      });
    }

    res.json({ success: true, message: 'Report resolved successfully.' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to resolve report.' });
  }
};

// Attendance Overview
const getAttendanceOverview = async (req, res) => {
  try {
    const records = await prisma.attendanceRecord.findMany({
      take: 50,
      orderBy: { date: 'desc' },
      include: {
        employee: {
          select: {
            employeeCode: true,
            fullName: true,
            department: true,
            employer: { select: { companyName: true } },
          },
        },
        corrections: true,
      },
    });

    res.json({ success: true, data: records });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to fetch attendance records.' });
  }
};

// CSV Export
const exportCsv = async (req, res) => {
  try {
    const { entity } = req.params; // users, jobs, applications, payments

    let data = [];
    let filename = `export_${entity}_${Date.now()}.csv`;

    if (entity === 'users') {
      const users = await prisma.user.findMany({
        select: { id: true, fullName: true, email: true, phone: true, role: true, isActive: true, createdAt: true },
      });
      data = users.map((u) => ({
        ID: u.id,
        Name: u.fullName,
        Email: u.email,
        Phone: u.phone || 'N/A',
        Role: u.role,
        Status: u.isActive ? 'Active' : 'Suspended',
        Joined: new Date(u.createdAt).toISOString().split('T')[0],
      }));
    } else if (entity === 'jobs') {
      const jobs = await prisma.job.findMany({
        include: { category: true, employer: true },
      });
      data = jobs.map((j) => ({
        ID: j.id,
        Title: j.title,
        Company: j.companyName,
        Category: j.category.name,
        Location: j.location,
        Type: j.employmentType,
        Status: j.status,
        Paid: j.isPaid ? 'Yes' : 'No',
        Views: j.viewsCount,
        Created: new Date(j.createdAt).toISOString().split('T')[0],
      }));
    } else if (entity === 'payments') {
      const txs = await prisma.paymentTransaction.findMany({
        include: {
          order: { include: { employer: true, plan: true } },
        },
      });
      data = txs.map((t) => ({
        Invoice: t.invoiceNumber,
        PaymentID: t.paymentId,
        Company: t.order.employer.companyName,
        Plan: t.order.plan.name,
        AmountINR: t.amount / 100,
        Method: t.method,
        Status: t.status,
        Date: new Date(t.createdAt).toISOString().split('T')[0],
      }));
    } else {
      return res.status(400).json({ success: false, message: 'Invalid entity for CSV export.' });
    }

    const csvOutput = stringify(data, { header: true });

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csvOutput);
  } catch (error) {
    console.error('exportCsv error:', error);
    res.status(500).json({ success: false, message: 'Failed to generate CSV export.' });
  }
};

module.exports = {
  getDashboardMetrics,
  getUsers,
  updateUserStatus,
  getEmployers,
  reviewEmployerVerification,
  getAllJobs,
  updateJobModeration,
  createCategory,
  updateCategory,
  deleteCategory,
  getPlans,
  updatePlan,
  getTransactions,
  getCmsContent,
  updatePromoVideo,
  updateCarouselSlide,
  getJobReports,
  resolveJobReport,
  getAttendanceOverview,
  exportCsv,
};
