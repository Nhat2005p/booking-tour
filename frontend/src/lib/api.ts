import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1';

const ACCESS_TOKEN_KEY = 'tournow_access_token';
const REFRESH_TOKEN_KEY = 'tournow_refresh_token';

export const tokenStorage = {
  getAccessToken: () => localStorage.getItem(ACCESS_TOKEN_KEY),
  getRefreshToken: () => localStorage.getItem(REFRESH_TOKEN_KEY),
  setTokens: (accessToken: string, refreshToken: string) => {
    localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
    localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
  },
  clear: () => {
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
  },
};

export const cleanParams = <T extends Record<string, unknown>>(params: T): Record<string, unknown> => {
  const cleaned: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') {
      cleaned[key] = value;
    }
  }
  return cleaned;
};

const ERROR_CODE_VI: Record<string, string> = {
  ACCOUNT_NOT_ACTIVATED: 'Tài khoản chưa được kích hoạt. Vui lòng kiểm tra email để kích hoạt.',
  ACCOUNT_LOCKED: 'Tài khoản của bạn hiện đang bị khóa. Vui lòng liên hệ bộ phận hỗ trợ.',
  ACCOUNT_ALREADY_ACTIVATED: 'Tài khoản này đã được kích hoạt trước đó.',
  EMAIL_ALREADY_EXISTS: 'Email này đã được đăng ký. Vui lòng sử dụng email khác hoặc đăng nhập.',
  INVALID_ACTIVATION_TOKEN: 'Mã kích hoạt không hợp lệ.',
  ACTIVATION_TOKEN_EXPIRED: 'Mã kích hoạt đã hết hạn. Vui lòng yêu cầu gửi lại mã mới.',
  INVALID_CREDENTIALS: 'Email hoặc mật khẩu chưa đúng. Vui lòng thử lại.',
  INVALID_REFRESH_TOKEN: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
  TOKEN_REVOKED: 'Phiên đăng nhập đã hết hiệu lực. Vui lòng đăng nhập lại.',
  FORBIDDEN_RESOURCE: 'Bạn không có quyền thực hiện thao tác này.',
  USER_NOT_FOUND: 'Không tìm thấy tài khoản tương ứng.',
  INVALID_OR_EXPIRED_OTP: 'Mã OTP không đúng hoặc đã hết hạn.',
  INVALID_OTP: 'Mã OTP chưa chính xác. Vui lòng kiểm tra lại.',
  OTP_MAX_ATTEMPTS_EXCEEDED: 'Bạn đã nhập sai OTP quá nhiều lần. Vui lòng yêu cầu mã mới.',
  INVALID_CURRENT_PASSWORD: 'Mật khẩu hiện tại không đúng.',
  CANNOT_LOCK_SELF: 'Không thể tự khóa tài khoản của chính mình.',
  CATEGORY_NAME_EXISTS: 'Tên danh mục này đã tồn tại.',
  CATEGORY_SLUG_EXISTS: 'Đường dẫn danh mục này đã tồn tại.',
  CATEGORY_NOT_FOUND: 'Không tìm thấy danh mục.',
  INVALID_CATEGORY_SLUG: 'Đường dẫn danh mục không hợp lệ.',
  CATEGORY_HAS_TOURS: 'Không thể xóa danh mục vì vẫn còn tour thuộc danh mục này.',
  TOUR_NOT_FOUND: 'Không tìm thấy tour du lịch.',
  TOUR_NOT_PUBLISHED: 'Tour này hiện chưa mở bán.',
  TOUR_SLUG_EXISTS: 'Đường dẫn tour này đã tồn tại.',
  INVALID_TOUR_SLUG: 'Đường dẫn tour không hợp lệ.',
  TOUR_HAS_ACTIVE_BOOKINGS: 'Không thể xóa tour vì vẫn còn đơn đặt tour đang hiệu lực.',
  SCHEDULE_NOT_FOUND: 'Không tìm thấy đợt khởi hành.',
  SCHEDULE_HAS_ACTIVE_BOOKINGS: 'Không thể xóa đợt khởi hành vì vẫn còn đơn đặt đang hiệu lực.',
  SCHEDULE_ALREADY_COMPLETED: 'Đợt khởi hành này đã được xác nhận hoàn thành trước đó.',
  SCHEDULE_NOT_ENDED_YET: 'Chưa thể hoàn thành vì đợt khởi hành chưa kết thúc.',
  INVALID_SCHEDULE_DATES: 'Ngày kết thúc phải sau ngày khởi hành.',
  MAX_PARTICIPANTS_BELOW_BOOKED: 'Số chỗ tối đa không thể nhỏ hơn số chỗ đã đặt.',
  REVIEW_ALREADY_EXISTS: 'Bạn đã gửi đánh giá cho tour này rồi.',
  REVIEW_REQUIRES_COMPLETED_BOOKING: 'Chỉ khách hàng đã hoàn thành chuyến đi mới có thể đánh giá.',
  REVIEW_NOT_FOUND: 'Không tìm thấy đánh giá.',
  INVALID_UPLOAD_FILE: 'Tệp tải lên không hợp lệ (hỗ trợ JPG, PNG, WEBP tối đa 5MB).',
  ATTACHMENT_NOT_FOUND: 'Không tìm thấy ảnh đính kèm.',
  RESOURCE_NOT_FOUND: 'Không tìm thấy dữ liệu yêu cầu.',
  INVALID_DATE_RANGE: 'Ngày bắt đầu không được sau ngày kết thúc. Vui lòng kiểm tra lại.',
  INVALID_PRICE_RANGE: 'Giá tối thiểu không được lớn hơn giá tối đa. Vui lòng kiểm tra lại.',
  INVALID_WEBHOOK_SIGNATURE: 'Không thể xác thực giao dịch thanh toán.',
  DUPLICATE_IDEMPOTENCY_KEY: 'Giao dịch này đã được xử lý trước đó.',
  SERVICE_UNAVAILABLE: 'Hệ thống đang tạm bận. Vui lòng thử lại sau ít phút.',
};

export const getErrorMessage = (error: unknown, fallback = 'Đã xảy ra lỗi. Vui lòng thử lại.'): string => {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as
      | { errorCode?: string; message?: string | string[] }
      | undefined;
    if (data?.errorCode && ERROR_CODE_VI[data.errorCode]) {
      return ERROR_CODE_VI[data.errorCode];
    }
    if (Array.isArray(data?.message)) {
      return data.message.join(', ');
    }
    if (typeof data?.message === 'string' && data.message.trim()) {
      return data.message;
    }
  }
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return fallback;
};

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = tokenStorage.getAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let isRefreshing = false;
let pendingQueue: Array<(token: string | null) => void> = [];

const flushQueue = (token: string | null) => {
  pendingQueue.forEach((cb) => cb(token));
  pendingQueue = [];
};

apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;
    const status = error.response?.status;

    if (
      status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !originalRequest.url?.includes('/auth/login') &&
      !originalRequest.url?.includes('/auth/refresh')
    ) {
      const refreshToken = tokenStorage.getRefreshToken();
      if (!refreshToken) {
        tokenStorage.clear();
        return Promise.reject(error);
      }

      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          pendingQueue.push((newToken) => {
            if (!newToken) return reject(error);
            originalRequest.headers.Authorization = `Bearer ${newToken}`;
            resolve(apiClient(originalRequest));
          });
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const res = await axios.post<{ accessToken: string; refreshToken: string }>(
          `${API_BASE_URL}/auth/refresh`,
          { refreshToken },
        );
        tokenStorage.setTokens(res.data.accessToken, res.data.refreshToken);
        flushQueue(res.data.accessToken);
        originalRequest.headers.Authorization = `Bearer ${res.data.accessToken}`;
        return apiClient(originalRequest);
      } catch (refreshError) {
        tokenStorage.clear();
        flushQueue(null);
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  },
);

