import { apiClient, cleanParams } from '../lib/api';
import type { Category, PaginatedResponse, User, UserRole, UserStatus } from '../types';

export const usersService = {
  async getMe(): Promise<User> {
    const { data } = await apiClient.get<User>('/users/me');
    return data;
  },

  async updateMe(payload: { fullName?: string; phone?: string }): Promise<User> {
    const { data } = await apiClient.patch<User>('/users/me', cleanParams(payload));
    return data;
  },

  async changePassword(payload: {
    currentPassword: string;
    newPassword: string;
  }): Promise<{ message: string }> {
    const { data } = await apiClient.patch<{ message: string }>('/users/me/password', payload);
    return data;
  },

  async uploadAvatar(file: File): Promise<{ id: string; avatarUrl: string }> {
    const formData = new FormData();
    formData.append('file', file);
    const { data } = await apiClient.post('/users/me/avatar', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },

  async adminList(params: {
    keyword?: string;
    role?: UserRole | '';
    status?: UserStatus | '';
    page?: number;
    size?: number;
  }): Promise<PaginatedResponse<User>> {
    const { data } = await apiClient.get<{
      data: User[];
      meta: { page: number; size: number; total: number; totalPages: number };
    }>('/admin/users', { params: cleanParams(params) });

    return {
      data: data.data,
      meta: {
        page: data.meta.page,
        limit: data.meta.size,
        totalItems: data.meta.total,
        totalPages: data.meta.totalPages,
      },
    };
  },

  async adminGetById(id: number): Promise<User> {
    const { data } = await apiClient.get<User>(`/admin/users/${id}`);
    return data;
  },

  async adminUpdateStatus(id: number, status: 'ACTIVE' | 'LOCKED'): Promise<User> {
    const { data } = await apiClient.patch<User>(`/admin/users/${id}/status`, { status });
    return data;
  },
};

export const categoriesService = {
  async listPublic(): Promise<Category[]> {
    const { data } = await apiClient.get<Category[]>('/categories');
    return data;
  },

  async listAdmin(): Promise<Category[]> {
    const { data } = await apiClient.get<Category[]>('/admin/categories');
    return data;
  },

  async create(payload: { name: string; slug?: string; description?: string }): Promise<Category> {
    const { data } = await apiClient.post<Category>('/admin/categories', cleanParams(payload));
    return data;
  },

  async update(
    id: number,
    payload: { name?: string; slug?: string; description?: string },
  ): Promise<Category> {
    const { data } = await apiClient.patch<Category>(`/admin/categories/${id}`, cleanParams(payload));
    return data;
  },

  async remove(id: number): Promise<{ deleted: true; id: number }> {
    const { data } = await apiClient.delete(`/admin/categories/${id}`);
    return data;
  },
};

