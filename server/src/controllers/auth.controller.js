const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const prisma = require('../prisma/client');
const { generateToken } = require('../middleware/auth');
const {
  normalizePhoneDigits,
  isValidMobileDigits,
  formatPhoneDisplay,
  issueOtp,
  verifyOtp,
} = require('../services/otpService');

const setAuthCookie = (res, token) => {
  res.cookie('token', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
};

const findUserByPhoneDigits = async (phoneDigits) => {
  const candidates = await prisma.user.findMany({
    where: { phone: { not: null } },
    select: { id: true, phone: true },
  });

  const match = candidates.find((u) => normalizePhoneDigits(u.phone) === phoneDigits);
  if (!match) return null;

  return prisma.user.findUnique({
    where: { id: match.id },
    include: {
      seekerProfile: true,
      employerProfile: true,
    },
  });
};

const register = async (req, res) => {
  try {
    const { email, password, fullName, phone, role, companyName, industry, companySize } = req.body;

    if (!email || !fullName || !role) {
      return res.status(400).json({
        success: false,
        message: 'Please provide full name, email, and role.',
      });
    }

    if (!['ADMIN', 'SEEKER', 'EMPLOYER'].includes(role)) {
      return res.status(400).json({
        success: false,
        message: 'Role must be ADMIN, SEEKER, or EMPLOYER.',
      });
    }

    if (!password && (!phone || !String(phone).trim())) {
      return res.status(400).json({
        success: false,
        message: 'Mobile number is required for registration.',
      });
    }

    if (password && password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters long.',
      });
    }

    let formattedPhone = null;
    if (phone && String(phone).trim()) {
      const phoneDigits = normalizePhoneDigits(phone);
      if (!isValidMobileDigits(phoneDigits)) {
        return res.status(400).json({
          success: false,
          message: 'Please provide a valid mobile number (10 to 15 digits).',
        });
      }

      const existingPhoneUser = await findUserByPhoneDigits(phoneDigits);
      if (existingPhoneUser) {
        return res.status(409).json({
          success: false,
          message: 'An account with this mobile number already exists.',
        });
      }
      formattedPhone = formatPhoneDisplay(phoneDigits);
    }

    const existingUser = await prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email address already exists.',
      });
    }

    const rawPassword = password || crypto.randomBytes(32).toString('hex');
    const hashedPassword = await bcrypt.hash(rawPassword, 10);

    const user = await prisma.user.create({
      data: {
        email: email.toLowerCase().trim(),
        password: hashedPassword,
        fullName: fullName.trim(),
        phone: formattedPhone,
        role,
        isVerified: true, // Auto-verify email for dev convenience
      },
    });

    // Create corresponding profile
    if (role === 'SEEKER') {
      await prisma.seekerProfile.create({
        data: {
          userId: user.id,
          profileCompletion: 25,
        },
      });
    } else if (role === 'EMPLOYER') {
      const employer = await prisma.employerProfile.create({
        data: {
          userId: user.id,
          companyName: companyName ? companyName.trim() : `${fullName}'s Company`,
          industry: industry || 'Technology',
          companySize: companySize || '1-10 employees',
          verificationStatus: 'PENDING',
        },
      });

      // Grant free trial subscription if exists
      const freePlan = await prisma.pricingPlan.findFirst({
        where: { code: 'FREE', isActive: true },
      });

      if (freePlan) {
        await prisma.employerSubscription.create({
          data: {
            employerId: employer.id,
            planId: freePlan.id,
            creditsRemaining: Math.max(freePlan.jobPostingLimit || 10, 10),
            startDate: new Date(),
            endDate: new Date(Date.now() + freePlan.validityDays * 24 * 60 * 60 * 1000),
            isActive: true,
          },
        });
      }
    }

    // Welcome Notification
    await prisma.notification.create({
      data: {
        userId: user.id,
        title: 'Welcome to JobPortal!',
        message: `Welcome ${fullName}! Your account has been registered successfully.`,
        type: 'SYSTEM',
        link: role === 'ADMIN' ? '/admin' : role === 'EMPLOYER' ? '/employer' : '/seeker',
      },
    });

    const token = generateToken(user);
    setAuthCookie(res, token);

    const fullUser = await prisma.user.findUnique({
      where: { id: user.id },
      include: {
        seekerProfile: true,
        employerProfile: true,
      },
    });

    delete fullUser.password;

    res.status(201).json({
      success: true,
      message: 'Registration successful!',
      token,
      user: fullUser,
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({
      success: false,
      message: 'Registration failed due to a server error.',
      error: error.message,
    });
  }
};

const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required.',
      });
    }

    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
      include: {
        seekerProfile: true,
        employerProfile: true,
      },
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Your account has been deactivated or suspended.',
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const token = generateToken(user);
    setAuthCookie(res, token);

    delete user.password;

    res.json({
      success: true,
      message: 'Logged in successfully!',
      token,
      user,
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({
      success: false,
      message: 'Authentication failed due to a server error.',
    });
  }
};

const sendLoginOtp = async (req, res) => {
  try {
    const { phone } = req.body;
    const phoneDigits = normalizePhoneDigits(phone);

    if (!isValidMobileDigits(phoneDigits)) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid 10-digit mobile number.',
      });
    }

    const user = await findUserByPhoneDigits(phoneDigits);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'No account found with this mobile number. Please create an account first.',
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Your account has been deactivated or suspended.',
      });
    }

    const otpResult = await issueOtp(phoneDigits, user.id);
    if (!otpResult.success) {
      return res.status(otpResult.statusCode || 429).json({
        success: false,
        message: otpResult.message,
        retryAfterSeconds: otpResult.retryAfterSeconds,
      });
    }

    res.json({
      success: true,
      message: `OTP sent to ${formatPhoneDisplay(phoneDigits)}.`,
      phone: formatPhoneDisplay(phoneDigits),
      maskedPhone: otpResult.maskedPhone,
      expiresInSeconds: otpResult.expiresInSeconds,
      resendAfterSeconds: otpResult.resendAfterSeconds,
      mode: otpResult.mode,
      ...(otpResult.devOtp ? { devOtp: otpResult.devOtp } : {}),
    });
  } catch (error) {
    console.error('Send OTP error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to send OTP due to a server error.',
    });
  }
};

const verifyLoginOtp = async (req, res) => {
  try {
    const { phone, otp } = req.body;
    const phoneDigits = normalizePhoneDigits(phone);

    if (!isValidMobileDigits(phoneDigits) || !otp) {
      return res.status(400).json({
        success: false,
        message: 'Mobile number and 6-digit OTP are required.',
      });
    }

    const verification = verifyOtp(phoneDigits, otp);
    if (!verification.success) {
      return res.status(401).json({
        success: false,
        message: verification.message,
      });
    }

    const user = await prisma.user.findUnique({
      where: { id: verification.userId },
      include: {
        seekerProfile: true,
        employerProfile: true,
      },
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Account not found.',
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Your account has been deactivated or suspended.',
      });
    }

    const token = generateToken(user);
    setAuthCookie(res, token);

    delete user.password;

    res.json({
      success: true,
      message: 'Logged in successfully!',
      token,
      user,
    });
  } catch (error) {
    console.error('Verify OTP error:', error);
    res.status(500).json({
      success: false,
      message: 'OTP verification failed due to a server error.',
    });
  }
};

const logout = (req, res) => {
  res.clearCookie('token');
  res.json({
    success: true,
    message: 'Logged out successfully.',
  });
};

const getCurrentUser = async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      include: {
        seekerProfile: {
          include: {
            educations: true,
            experiences: true,
            skills: true,
          },
        },
        employerProfile: {
          include: {
            subscriptions: {
              where: { isActive: true },
              include: { plan: true },
            },
          },
        },
      },
    });

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    delete user.password;

    const unreadNotificationsCount = await prisma.notification.count({
      where: { userId: user.id, isRead: false },
    });

    res.json({
      success: true,
      user,
      unreadNotificationsCount,
    });
  } catch (error) {
    console.error('Get current user error:', error);
    res.status(500).json({ success: false, message: 'Server error retrieving user data.' });
  }
};

const updatePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Please supply current password and new password.',
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 6 characters long.',
      });
    }

    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    const isMatch = await bcrypt.compare(currentPassword, user.password);

    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: 'Current password does not match.',
      });
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await prisma.user.update({
      where: { id: user.id },
      data: { password: hashedPassword },
    });

    res.json({
      success: true,
      message: 'Password updated successfully.',
    });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Failed to update password.' });
  }
};

module.exports = {
  register,
  login,
  sendLoginOtp,
  verifyLoginOtp,
  logout,
  getCurrentUser,
  updatePassword,
};
