import { apiClient } from '../lib/api';
import type { User } from '../types';

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  expiresIn: string;
  user: User;
}

export interface RegisterResponse {
  id: number;
  email: string;
  fullName: string;
  phone: string | null;
  role: 'USER';
  status: 'INACTIVE';
  activationToken: string;
  activationTokenExpiresAt: string;
  createdAt: string;
}

export const authService = {
  async register(payload: {
    email: string;
    password: string;
    fullName: string;
    phone?: string;
  }): Promise<RegisterResponse> {
    const body: Record<string, string> = {
      email: payload.email.trim(),
      password: payload.password,
      fullName: payload.fullName.trim(),
    };
    if (payload.phone?.trim()) body.phone = payload.phone.trim();
    const { data } = await apiClient.post<RegisterResponse>('/auth/register', body);
    return data;
  },

  async activate(
    token: string,
    email?: string,
  ): Promise<{ message: string; email: string; status: string }> {
    const payload: { token: string; email?: string } = { token: token.trim() };
    if (email?.trim()) payload.email = email.trim();
    const { data } = await apiClient.post('/auth/activate', payload);
    return data;
  },

  async login(payload: { email: string; password: string }): Promise<LoginResponse> {
    const { data } = await apiClient.post<LoginResponse>('/auth/login', {
      email: payload.email.trim(),
      password: payload.password,
    });
    return data;
  },

  async logout(refreshToken?: string | null): Promise<void> {
    await apiClient.post('/auth/logout', refreshToken ? { refreshToken } : {});
  },

  async resendActivation(email: string): Promise<{
    message: string;
    email: string;
    activationToken?: string;
    activationTokenExpiresAt?: string;
  }> {
    const { data } = await apiClient.post('/auth/resend-activation', { email: email.trim() });
    return data;
  },

  async forgotPassword(email: string): Promise<{
    message: string;
    expiresInSeconds?: number;
  }> {
    const { data } = await apiClient.post('/auth/forgot-password', { email: email.trim() });
    return data;
  },

  async resetPassword(payload: {
    email: string;
    otp: string;
    newPassword: string;
  }): Promise<{ message: string }> {
    const { data } = await apiClient.post('/auth/reset-password', {
      email: payload.email.trim(),
      otp: payload.otp.trim(),
      newPassword: payload.newPassword,
    });
    return data;
  },
};

