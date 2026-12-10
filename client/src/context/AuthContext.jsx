import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../services/api';
import {
  startEmailPasswordRegistration,
  sendEmailVerificationOtp,
  verifyEmailVerificationOtp,
  sendMobileVerificationOtp,
  verifyMobileVerificationOtp,
  loginWithMobileAndPassword,
  sendForgotPasswordMobileOtp,
  verifyForgotPasswordMobileOtp,
  resetPasswordWithMobileToken,
} from '../services/firebaseApi';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);

  const refreshUser = useCallback(async () => {
    try {
      const data = await api.get('/auth/me');
      if (data.success && data.user) {
        setUser(data.user);
        setUnreadCount(data.unreadNotificationsCount || 0);
      } else {
        setUser(null);
        localStorage.removeItem('token');
      }
    } catch {
      setUser(null);
      localStorage.removeItem('token');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async (email, password, expectedRole = 'MEMBER') => {
    const data = await api.post('/auth/login', { email, password, expectedRole });
    if (data.success && data.token) {
      localStorage.setItem('token', data.token);
      setUser(data.user);
      return data.user;
    }
    throw new Error(data.message || 'Login failed');
  };

  const loginWithMobile = async (mobile, password, expectedRole = 'MEMBER') => {
    const { email } = await loginWithMobileAndPassword(mobile, password);
    return login(email, password, expectedRole);
  };

  const sendForgotPasswordOtp = async (mobile) => sendForgotPasswordMobileOtp(mobile);

  const verifyForgotPasswordOtp = async (mobile, otpCode) =>
    verifyForgotPasswordMobileOtp(mobile, otpCode);

  const resetPasswordWithToken = async ({ mobile, resetToken, newPassword }) =>
    resetPasswordWithMobileToken({ mobile, resetToken, newPassword });

  const beginRegistration = async (registrationData) => {
    return startEmailPasswordRegistration(registrationData);
  };

  const sendOtp = async () => {
    return sendEmailVerificationOtp();
  };

  const verifyOtp = async (otpCode) => {
    return verifyEmailVerificationOtp(otpCode);
  };

  const sendMobileOtp = async (mobile) => {
    return sendMobileVerificationOtp(mobile);
  };

  const verifyMobileOtp = async (mobile, otpCode) => {
    return verifyMobileVerificationOtp(mobile, otpCode);
  };

  const completeOtpLogin = async () => {
    const data = await api.post('/auth/complete-otp-login', {});
    if (data.success && data.token) {
      localStorage.setItem('token', data.token);
      setUser(data.user);
      return data.user;
    }
    throw new Error(data.message || 'Could not complete login after verification.');
  };

  const register = async (userData) => {
    const data = await api.post('/auth/register', userData);
    if (data.success && data.token) {
      localStorage.setItem('token', data.token);
      setUser(data.user);
      return data.user;
    }
    throw new Error(data.message || 'Registration failed');
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // ignore
    } finally {
      localStorage.removeItem('token');
      setUser(null);
      setUnreadCount(0);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        unreadCount,
        login,
        loginWithMobile,
        sendForgotPasswordOtp,
        verifyForgotPasswordOtp,
        resetPasswordWithToken,
        beginRegistration,
        sendOtp,
        verifyOtp,
        sendMobileOtp,
        verifyMobileOtp,
        completeOtpLogin,
        register,
        logout,
        refreshUser,
        isAuthenticated: Boolean(user),
        isAdmin: user?.role === 'ADMIN',
        isEmployer: user?.role === 'EMPLOYER',
        isSeeker: user?.role === 'SEEKER',
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
