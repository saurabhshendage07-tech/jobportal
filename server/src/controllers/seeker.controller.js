const prisma = require('../prisma/client');
const { sendEmail, templates } = require('../services/emailService');

// Helper to recalculate profile completion score (0 - 100%)
const calculateProfileScore = (profile, educations = [], experiences = [], skills = []) => {
  let score = 20; // Base for registering
  if (profile.headline) score += 10;
  if (profile.bio) score += 10;
  if (profile.location) score += 10;
  if (profile.resumeUrl) score += 20;
  if (profile.portfolioUrl) score += 5;
  if (educations.length > 0) score += 10;
  if (experiences.length > 0) score += 10;
  if (skills.length > 0) score += 5;
  return Math.min(score, 100);
};

const getProfile = async (req, res) => {
  try {
    const seeker = await prisma.seekerProfile.findUnique({
      where: { userId: req.user.id },
      include: {
        user: { select: { fullName: true, email: true, phone: true, avatar: true } },
        educations: true,
        experiences: true,
        skills: true,
      },
    });

    if (!seeker) {
      return res.status(404).json({ success: false, message: 'Candidate profile not found.' });
    }

    res.json({ success: true, profile: seeker });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to retrieve profile.' });
  }
};

const updateProfile = async (req, res) => {
  try {
    const {
      headline,
      bio,
      location,
      portfolioUrl,
      preferredCategory,
      preferredLocation,
      expectedSalary,
      employmentPreference,
      experienceYears,
      fullName,
      phone,
    } = req.body;

    const seeker = await prisma.seekerProfile.findUnique({
      where: { userId: req.user.id },
      include: { educations: true, experiences: true, skills: true },
    });

    if (!seeker) {
      return res.status(404).json({ success: false, message: 'Candidate profile not found.' });
    }

    // Update user info
    if (fullName || phone) {
      await prisma.user.update({
        where: { id: req.user.id },
        data: {
          fullName: fullName ? fullName.trim() : undefined,
          phone: phone ? phone.trim() : undefined,
        },
      });
    }

    const updatedProfileData = {
      headline,
      bio,
      location,
      portfolioUrl,
      preferredCategory,
      preferredLocation,
      expectedSalary: expectedSalary ? parseInt(expectedSalary, 10) : undefined,
      employmentPreference,
      experienceYears: experienceYears ? parseFloat(experienceYears) : undefined,
    };

    const completion = calculateProfileScore(
      { ...seeker, ...updatedProfileData },
      seeker.educations,
      seeker.experiences,
      seeker.skills
    );

    const updated = await prisma.seekerProfile.update({
      where: { id: seeker.id },
      data: {
        ...updatedProfileData,
        profileCompletion: completion,
      },
      include: {
        user: { select: { fullName: true, email: true, phone: true, avatar: true } },
        educations: true,
        experiences: true,
        skills: true,
      },
    });

    res.json({
      success: true,
      message: 'Profile updated successfully!',
      profile: updated,
    });
  } catch (error) {
    console.error('updateProfile error:', error);
    res.status(500).json({ success: false, message: 'Failed to update profile.' });
  }
};

const addEducation = async (req, res) => {
  try {
    const { institution, degree, fieldOfStudy, startDate, endDate, isCurrent } = req.body;
    const seeker = await prisma.seekerProfile.findUnique({ where: { userId: req.user.id } });

    if (!institution || !degree || !startDate) {
      return res.status(400).json({ success: false, message: 'Institution, degree, and start date are required.' });
    }

    const education = await prisma.education.create({
      data: {
        seekerId: seeker.id,
        institution,
        degree,
        fieldOfStudy,
        startDate,
        endDate: isCurrent ? null : endDate,
        isCurrent: Boolean(isCurrent),
      },
    });

    // Update completion
    const allEd = await prisma.education.findMany({ where: { seekerId: seeker.id } });
    await prisma.seekerProfile.update({
      where: { id: seeker.id },
      data: { profileCompletion: { increment: allEd.length === 1 ? 10 : 0 } },
    });

    res.status(201).json({ success: true, education });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to add education.' });
  }
};

const deleteEducation = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const seeker = await prisma.seekerProfile.findUnique({ where: { userId: req.user.id } });

    await prisma.education.deleteMany({
      where: { id, seekerId: seeker.id },
    });

    res.json({ success: true, message: 'Education record removed.' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to delete education record.' });
  }
};

const addExperience = async (req, res) => {
  try {
    const { company, position, location, startDate, endDate, isCurrent, description } = req.body;
    const seeker = await prisma.seekerProfile.findUnique({ where: { userId: req.user.id } });

    if (!company || !position || !startDate) {
      return res.status(400).json({ success: false, message: 'Company, position, and start date are required.' });
    }

    const experience = await prisma.workExperience.create({
      data: {
        seekerId: seeker.id,
        company,
        position,
        location,
        startDate,
        endDate: isCurrent ? null : endDate,
        isCurrent: Boolean(isCurrent),
        description,
      },
    });

    res.status(201).json({ success: true, experience });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to add work experience.' });
  }
};

const deleteExperience = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const seeker = await prisma.seekerProfile.findUnique({ where: { userId: req.user.id } });

    await prisma.workExperience.deleteMany({
      where: { id, seekerId: seeker.id },
    });

    res.json({ success: true, message: 'Experience record removed.' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to delete experience record.' });
  }
};

const addSkill = async (req, res) => {
  try {
    const { name, level = 'Intermediate' } = req.body;
    const seeker = await prisma.seekerProfile.findUnique({ where: { userId: req.user.id } });

    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: 'Skill name is required.' });
    }

    const skill = await prisma.seekerSkill.create({
      data: {
        seekerId: seeker.id,
        name: name.trim(),
        level,
      },
    });

    res.status(201).json({ success: true, skill });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to add skill.' });
  }
};

const deleteSkill = async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const seeker = await prisma.seekerProfile.findUnique({ where: { userId: req.user.id } });

    await prisma.seekerSkill.deleteMany({
      where: { id, seekerId: seeker.id },
    });

    res.json({ success: true, message: 'Skill removed.' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to delete skill.' });
  }
};

const applyJob = async (req, res) => {
  try {
    const jobId = parseInt(req.params.id, 10);
    const { coverLetter, answers = [], resumeUrl } = req.body;

    const seeker = await prisma.seekerProfile.findUnique({
      where: { userId: req.user.id },
      include: { user: true },
    });

    if (!seeker) {
      return res.status(404).json({ success: false, message: 'Candidate profile not found.' });
    }

    // Check if job exists and is ACTIVE
    const job = await prisma.job.findUnique({
      where: { id: jobId },
      include: {
        screeningQuestions: true,
        employer: { include: { user: true } },
      },
    });

    if (!job || job.status !== 'ACTIVE') {
      return res.status(400).json({ success: false, message: 'This job is no longer accepting applications.' });
    }

    // Prevent duplicate application
    const existingApplication = await prisma.jobApplication.findUnique({
      where: {
        jobId_seekerId: {
          jobId,
          seekerId: seeker.id,
        },
      },
    });

    if (existingApplication) {
      return res.status(400).json({
        success: false,
        message: 'You have already applied for this position.',
        applicationId: existingApplication.id,
      });
    }

    const finalResumeUrl = resumeUrl || seeker.resumeUrl;
    if (!finalResumeUrl) {
      return res.status(400).json({
        success: false,
        message: 'Please provide or upload a resume to complete your application.',
      });
    }

    // Validate screening questions
    const requiredQuestions = job.screeningQuestions.filter((q) => q.isRequired);
    for (const rq of requiredQuestions) {
      const provided = answers.find((a) => a.questionId === rq.id);
      if (!provided || !provided.answerText || !provided.answerText.trim()) {
        return res.status(400).json({
          success: false,
          message: `Please answer the required screening question: "${rq.question}"`,
        });
      }
    }

    // Create Application transaction
    const application = await prisma.jobApplication.create({
      data: {
        jobId,
        seekerId: seeker.id,
        resumeUrl: finalResumeUrl,
        coverLetter: coverLetter ? coverLetter.trim() : null,
        status: 'APPLIED',
        answers: {
          create: answers.map((a) => ({
            questionId: a.questionId,
            questionText: a.questionText || 'Screening Question',
            answerText: a.answerText,
          })),
        },
        statusHistory: {
          create: {
            status: 'APPLIED',
            changedBy: `Applicant (${seeker.user.fullName})`,
            notes: 'Application submitted through online portal.',
          },
        },
      },
      include: {
        job: true,
        answers: true,
      },
    });

    // Notify Candidate
    await prisma.notification.create({
      data: {
        userId: req.user.id,
        title: 'Application Submitted Successfully',
        message: `You successfully applied for "${job.title}" at ${job.companyName}.`,
        type: 'APPLICATION',
        link: '/seeker/applications',
      },
    });

    // Notify Employer
    if (job.employer && job.employer.user) {
      await prisma.notification.create({
        data: {
          userId: job.employer.user.id,
          title: 'New Applicant Received',
          message: `${seeker.user.fullName} just applied for "${job.title}".`,
          type: 'APPLICATION',
          link: '/employer/applicants',
        },
      });
    }

    // Send email confirmation
    const emailData = templates.applicationSubmitted(seeker.user.fullName, job.title, job.companyName);
    sendEmail({
      to: seeker.user.email,
      subject: emailData.subject,
      html: emailData.html,
    }).catch(() => {});

    res.status(201).json({
      success: true,
      message: 'Application submitted successfully!',
      application,
    });
  } catch (error) {
    console.error('applyJob error:', error);
    res.status(500).json({ success: false, message: 'Failed to submit application.', error: error.message });
  }
};

const getMyApplications = async (req, res) => {
  try {
    const seeker = await prisma.seekerProfile.findUnique({ where: { userId: req.user.id } });
    if (!seeker) {
      return res.status(404).json({ success: false, message: 'Candidate not found.' });
    }

    const applications = await prisma.jobApplication.findMany({
      where: { seekerId: seeker.id },
      orderBy: { createdAt: 'desc' },
      include: {
        job: {
          include: {
            category: true,
            employer: {
              select: { companyName: true, logo: true, verificationStatus: true, city: true },
            },
          },
        },
        statusHistory: { orderBy: { createdAt: 'desc' } },
        interviews: true,
      },
    });

    res.json({ success: true, data: applications });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to retrieve applications.' });
  }
};

const withdrawApplication = async (req, res) => {
  try {
    const applicationId = parseInt(req.params.id, 10);
    const seeker = await prisma.seekerProfile.findUnique({ where: { userId: req.user.id } });

    const application = await prisma.jobApplication.findFirst({
      where: { id: applicationId, seekerId: seeker.id },
    });

    if (!application) {
      return res.status(404).json({ success: false, message: 'Application not found.' });
    }

    if (['SELECTED', 'REJECTED', 'WITHDRAWN'].includes(application.status)) {
      return res.status(400).json({
        success: false,
        message: `Cannot withdraw application currently in '${application.status}' stage.`,
      });
    }

    const updated = await prisma.jobApplication.update({
      where: { id: applicationId },
      data: {
        status: 'WITHDRAWN',
        statusHistory: {
          create: {
            status: 'WITHDRAWN',
            changedBy: `Applicant (${req.user.fullName})`,
            notes: 'Candidate withdrew the application.',
          },
        },
      },
    });

    res.json({ success: true, message: 'Application withdrawn successfully.', application: updated });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to withdraw application.' });
  }
};

const toggleSaveJob = async (req, res) => {
  try {
    const jobId = parseInt(req.params.id, 10);
    const seeker = await prisma.seekerProfile.findUnique({ where: { userId: req.user.id } });

    const existing = await prisma.savedJob.findUnique({
      where: { seekerId_jobId: { seekerId: seeker.id, jobId } },
    });

    if (existing) {
      await prisma.savedJob.delete({ where: { id: existing.id } });
      return res.json({ success: true, isSaved: false, message: 'Job removed from saved bookmarks.' });
    } else {
      await prisma.savedJob.create({
        data: { seekerId: seeker.id, jobId },
      });
      return res.json({ success: true, isSaved: true, message: 'Job saved to your bookmarks.' });
    }
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to toggle bookmark.' });
  }
};

const getSavedJobs = async (req, res) => {
  try {
    const seeker = await prisma.seekerProfile.findUnique({ where: { userId: req.user.id } });
    const saved = await prisma.savedJob.findMany({
      where: { seekerId: seeker.id },
      orderBy: { createdAt: 'desc' },
      include: {
        job: {
          include: {
            category: true,
            skills: true,
            employer: {
              select: { companyName: true, logo: true, verificationStatus: true, city: true },
            },
          },
        },
      },
    });

    res.json({ success: true, data: saved.map((s) => s.job) });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to retrieve saved jobs.' });
  }
};

const getMyInterviews = async (req, res) => {
  try {
    const seeker = await prisma.seekerProfile.findUnique({ where: { userId: req.user.id } });
    const interviews = await prisma.interview.findMany({
      where: { application: { seekerId: seeker.id } },
      orderBy: { scheduledAt: 'asc' },
      include: {
        application: {
          include: {
            job: {
              select: {
                id: true,
                title: true,
                companyName: true,
                employer: { select: { logo: true, verificationStatus: true } },
              },
            },
          },
        },
      },
    });

    res.json({ success: true, data: interviews });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to retrieve interviews.' });
  }
};

module.exports = {
  getProfile,
  updateProfile,
  addEducation,
  deleteEducation,
  addExperience,
  deleteExperience,
  addSkill,
  deleteSkill,
  applyJob,
  getMyApplications,
  withdrawApplication,
  toggleSaveJob,
  getSavedJobs,
  getMyInterviews,
};
