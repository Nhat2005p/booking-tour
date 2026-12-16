import axios from "axios";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Info,
  MapPin,
  RefreshCw,
} from "lucide-react";
import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Logo } from "../../components/Logo";
import { OtpInput } from "../../components/OtpInput";
import { useAuth } from "../../contexts/AuthContext";
import { getErrorMessage } from "../../lib/api";
import { authService } from "../../services/auth.service";

export type AuthView = "login" | "register" | "forgot" | "verify";

interface AuthPageProps {
  view: AuthView;
}

const RESEND_COOLDOWN_SECONDS = 60;

const evaluatePasswordRules = (pw: string) => ({
  minLength: pw.length >= 8,
  hasLetter: /[A-Za-zÀ-ỹ]/.test(pw),
  hasNumber: /\d/.test(pw),
});

export const AuthPage: React.FC<AuthPageProps> = ({ view }) => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { login } = useAuth();

  const rawRedirect = searchParams.get("redirect");
  const safeRedirect =
    rawRedirect && rawRedirect.startsWith("/") && !rawRedirect.startsWith("//")
      ? rawRedirect
      : null;
  const redirectQuery = safeRedirect
    ? `?redirect=${encodeURIComponent(safeRedirect)}`
    : "";

  const paramEmail = searchParams.get("email") || "";

  // Shared / per-view form states
  const [email, setEmail] = useState(paramEmail);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");

  // Verify view states
  const [verifyEmail, setVerifyEmail] = useState(paramEmail);
  const [editingVerifyEmail, setEditingVerifyEmail] = useState(!paramEmail);
  const [verifyOtp, setVerifyOtp] = useState("");

  // Forgot password view states
  const [forgotStep, setForgotStep] = useState<"request" | "reset">("request");
  const [forgotEmail, setForgotEmail] = useState(paramEmail);
  const [resetOtp, setResetOtp] = useState("");
  const [resetNewPassword, setResetNewPassword] = useState("");
  const [resetConfirmPassword, setResetConfirmPassword] = useState("");

  // Visibility toggles
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Resend 60s countdown (shared across verify & forgot step 2)
  const [resendCooldown, setResendCooldown] = useState(0);

  // Feedback states
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState("");
  const [unactivatedEmail, setUnactivatedEmail] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Reset transient feedback whenever view changes
  useEffect(() => {
    setError("");
    setUnactivatedEmail("");
    setShowPassword(false);
    setShowConfirmPassword(false);

    const urlEmail = searchParams.get("email") || "";
    if (urlEmail) {
      setEmail(urlEmail);
      setVerifyEmail(urlEmail);
      setForgotEmail(urlEmail);
      setEditingVerifyEmail(false);
    } else if (view === "verify") {
      setEditingVerifyEmail(true);
    }

    if (view === "login") {
      if (searchParams.get("activated") === "1") {
        setSuccessMsg(
          "Kích hoạt tài khoản thành công! Vui lòng đăng nhập để tiếp tục.",
        );
      } else if (searchParams.get("reset") === "1") {
        setSuccessMsg(
          "Đặt lại mật khẩu thành công! Vui lòng đăng nhập bằng mật khẩu mới.",
        );
      } else {
        setSuccessMsg("");
      }
    } else if (view === "verify") {
      const urlToken = (searchParams.get("token") || "").replace(/\D/g, "").slice(0, 6);
      setVerifyOtp(urlToken);
      const sentMode = searchParams.get("sent");
      if (sentMode === "1") {
        setSuccessMsg(
          "Đăng ký thành công! Mã xác thực 6 chữ số đã được gửi tới hộp thư của bạn.",
        );
        setResendCooldown(RESEND_COOLDOWN_SECONDS);
      } else if (sentMode === "resend") {
        setSuccessMsg("Đã gửi mã xác thực 6 chữ số tới hộp thư của bạn.");
        setResendCooldown(RESEND_COOLDOWN_SECONDS);
      } else {
        setSuccessMsg("");
      }
    } else if (view === "forgot") {
      setForgotStep("request");
      setResetOtp("");
      setResetNewPassword("");
      setResetConfirmPassword("");
      setSuccessMsg("");
    } else {
      setSuccessMsg("");
    }
  }, [view, searchParams]);

  // Countdown ticker for resend button
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  const headerMeta = useMemo(() => {
    if (view === "register") {
      return {
        heading: "Tạo tài khoản",
        subtitle: "Chỉ mất vài giây để bắt đầu.",
      };
    }
    if (view === "forgot") {
      return {
        heading: "Quên mật khẩu?",
        subtitle:
          forgotStep === "request"
            ? "Nhập email, chúng tôi sẽ gửi mã 6 chữ số."
            : "Nhập mã 6 chữ số trong hộp thư và đặt mật khẩu mới.",
      };
    }
    if (view === "verify") {
      const hasSentCode = Boolean(successMsg) || resendCooldown > 0;
      return {
        heading: "Kiểm tra email của bạn",
        subtitle:
          verifyEmail.trim() && !editingVerifyEmail
            ? hasSentCode
              ? "Nhập mã 6 chữ số đã được gửi tới hộp thư của bạn."
              : "Nhập mã 6 chữ số trong hộp thư hoặc bấm Gửi lại mã."
            : "Nhập email đã đăng ký và mã 6 chữ số trong hộp thư của bạn.",
      };
    }
    return {
      heading: "Chào mừng trở lại",
      subtitle: "Đăng nhập để đặt tour và quản lý các chuyến đi của bạn.",
    };
  }, [
    view,
    forgotStep,
    verifyEmail,
    editingVerifyEmail,
    successMsg,
    resendCooldown,
  ]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setUnactivatedEmail("");
    setSuccessMsg("");
    setSubmitting(true);
    try {
      const user = await login(email, password);
      if (user.role === "ADMIN") {
        navigate("/admin");
      } else {
        navigate(safeRedirect || "/");
      }
    } catch (err) {
      const errorCode = axios.isAxiosError(err)
        ? (err.response?.data as { errorCode?: string } | undefined)?.errorCode
        : undefined;
      if (errorCode === "ACCOUNT_NOT_ACTIVATED") {
        setUnactivatedEmail(email.trim());
        setError(
          "Tài khoản của bạn chưa được kích hoạt. Vui lòng xác thực mã 6 chữ số qua email.",
        );
      } else {
        setError(
          getErrorMessage(
            err,
            "Email hoặc mật khẩu chưa đúng. Vui lòng thử lại.",
          ),
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleActivateFromLogin = async () => {
    const target = unactivatedEmail.trim();
    if (!target || resending) return;
    setResending(true);
    try {
      await authService.resendActivation(target);
      navigate(`/auth/verify?email=${encodeURIComponent(target)}&sent=resend`);
    } catch (err) {
      setError(
        getErrorMessage(err, "Không thể gửi mã kích hoạt. Vui lòng thử lại."),
      );
    } finally {
      setResending(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");

    const rules = evaluatePasswordRules(password);
    if (!rules.minLength || !rules.hasLetter || !rules.hasNumber) {
      setError("Mật khẩu cần tối thiểu 8 ký tự, gồm cả chữ cái và chữ số.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Mật khẩu xác nhận không khớp. Vui lòng kiểm tra lại.");
      return;
    }

    setSubmitting(true);
    try {
      const normalizedEmail = email.trim();
      await authService.register({
        email: normalizedEmail,
        password,
        fullName,
        phone,
      });
      navigate(
        `/auth/verify?email=${encodeURIComponent(normalizedEmail)}&sent=1`,
        {
          replace: true,
        },
      );
    } catch (err) {
      setError(
        getErrorMessage(
          err,
          "Không thể tạo tài khoản. Vui lòng kiểm tra thông tin.",
        ),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");
    if (verifyOtp.length !== 6) {
      setError("Vui lòng nhập đủ 6 chữ số mã xác thực.");
      return;
    }
    setSubmitting(true);
    try {
      await authService.activate(verifyOtp, verifyEmail.trim() || undefined);
      const targetEmail = verifyEmail.trim();
      const loginUrl = targetEmail
        ? `/auth/login?email=${encodeURIComponent(targetEmail)}&activated=1`
        : "/auth/login?activated=1";
      navigate(loginUrl, { replace: true });
    } catch (err) {
      setError(
        getErrorMessage(err, "Mã xác thực không hợp lệ hoặc đã hết hạn."),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendActivation = async () => {
    const target = verifyEmail.trim();
    if (!target) {
      setEditingVerifyEmail(true);
      setError("Vui lòng nhập email đã đăng ký để nhận lại mã xác thực.");
      return;
    }
    if (resendCooldown > 0 || resending) return;

    setError("");
    setSuccessMsg("");
    setResending(true);
    try {
      await authService.resendActivation(target);
      setVerifyOtp("");
      setEditingVerifyEmail(false);
      setResendCooldown(RESEND_COOLDOWN_SECONDS);
      setSuccessMsg("Đã gửi lại mã xác thực 6 chữ số mới tới hộp thư của bạn.");
    } catch (err) {
      setError(getErrorMessage(err, "Không thể gửi lại mã kích hoạt."));
    } finally {
      setResending(false);
    }
  };

  const handleRequestForgotOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");
    setSubmitting(true);
    try {
      await authService.forgotPassword(forgotEmail.trim());
      setForgotStep("reset");
      setResetOtp("");
      setResendCooldown(RESEND_COOLDOWN_SECONDS);
      setSuccessMsg(
        "Nếu email tồn tại, mã xác thực 6 chữ số đã được gửi tới hộp thư của bạn.",
      );
    } catch (err) {
      setError(
        getErrorMessage(
          err,
          "Không thể gửi yêu cầu khôi phục mật khẩu. Vui lòng thử lại.",
        ),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendForgotOtp = async () => {
    if (!forgotEmail.trim() || resendCooldown > 0 || resending) return;
    setError("");
    setSuccessMsg("");
    setResending(true);
    try {
      await authService.forgotPassword(forgotEmail.trim());
      setResetOtp("");
      setResendCooldown(RESEND_COOLDOWN_SECONDS);
      setSuccessMsg(
        "Nếu email tồn tại, mã xác thực 6 chữ số mới đã được gửi tới hộp thư của bạn.",
      );
    } catch (err) {
      setError(
        getErrorMessage(err, "Không thể gửi lại mã OTP. Vui lòng thử lại."),
      );
    } finally {
      setResending(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");

    if (resetOtp.length !== 6) {
      setError("Vui lòng nhập đủ 6 chữ số mã OTP.");
      return;
    }
    const rules = evaluatePasswordRules(resetNewPassword);
    if (!rules.minLength || !rules.hasLetter || !rules.hasNumber) {
      setError("Mật khẩu mới cần tối thiểu 8 ký tự, gồm cả chữ cái và chữ số.");
      return;
    }
    if (resetNewPassword !== resetConfirmPassword) {
      setError("Mật khẩu xác nhận không khớp. Vui lòng kiểm tra lại.");
      return;
    }

    setSubmitting(true);
    try {
      const normalized = forgotEmail.trim();
      await authService.resetPassword({
        email: normalized,
        otp: resetOtp,
        newPassword: resetNewPassword,
      });
      navigate(`/auth/login?email=${encodeURIComponent(normalized)}&reset=1`, {
        replace: true,
      });
    } catch (err) {
      setError(getErrorMessage(err, "Mã OTP không đúng hoặc đã hết hạn."));
    } finally {
      setSubmitting(false);
    }
  };

  const showTabSwitcher = view === "login" || view === "register";

  return (
    <div className="grid min-h-screen grid-cols-1 bg-ivory lg:grid-cols-2">
      {/* Left Visual Column */}
      <div className="relative hidden overflow-hidden bg-navy-900 lg:flex lg:flex-col lg:justify-between lg:p-12">
        <img
          src="/images/auth-1.jpg"
          alt="Du lịch Việt Nam cùng TourNow"
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="hero-scrim absolute inset-0" />

        <div className="relative z-10">
          <Logo variant="dark" />
        </div>

        <div className="relative z-10 max-w-md text-ivory">
          <h2 className="font-heading text-3xl font-bold leading-snug text-ivory">
            Mỗi chuyến đi đều đáng nhớ
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-navy-100">
            Khám phá những điểm đến tuyệt đẹp khắp Việt Nam với lịch trình tinh
            gọn và dịch vụ tận tâm.
          </p>
          <div className="mt-6 inline-flex items-center gap-2 rounded-full bg-navy-900 px-3.5 py-1.5 text-xs font-medium text-ivory">
            <MapPin className="h-3.5 w-3.5 text-gold-500" />
            Sapa, Lào Cai
          </div>
        </div>
      </div>

      {/* Right Auth Column — centered vertically for balanced layout */}
      <div className="flex flex-col items-center justify-center px-6 py-8 lg:px-10">
        <div className="mb-6 lg:hidden">
          <Logo variant="light" />
        </div>

        <div className="w-full max-w-[460px] rounded-lg border border-border bg-white p-7">
          {/* Back button on Forgot & Verify views (no tabs) */}
          {!showTabSwitcher && (
            <Link
              to="/auth/login"
              className="mb-4 inline-flex w-fit items-center gap-1.5 text-xs font-semibold text-navy-900 transition-colors hover:text-teal-800 hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Quay lại đăng nhập
            </Link>
          )}

          <h1 className="font-heading text-2xl font-bold text-navy-900">
            {headerMeta.heading}
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-body">
            {headerMeta.subtitle}
          </p>

          {/* Tab Switcher ONLY for Login / Register */}
          {showTabSwitcher && (
            <div className="mt-6 grid grid-cols-2 gap-1 rounded-md border border-border bg-ivory p-1">
              <Link
                to={`/auth/login${redirectQuery}`}
                className={`inline-flex h-9 items-center justify-center rounded-sm text-xs font-medium transition-colors sm:text-sm ${
                  view === "login"
                    ? "bg-navy-900 text-ivory"
                    : "text-navy-900 hover:bg-navy-100"
                }`}
              >
                Đăng nhập
              </Link>
              <Link
                to={`/auth/register${redirectQuery}`}
                className={`inline-flex h-9 items-center justify-center rounded-sm text-xs font-medium transition-colors sm:text-sm ${
                  view === "register"
                    ? "bg-navy-900 text-ivory"
                    : "text-navy-900 hover:bg-navy-100"
                }`}
              >
                Đăng ký
              </Link>
            </div>
          )}

          {/* Error Banner (with direct "Kích hoạt ngay" button when ACCOUNT_NOT_ACTIVATED) */}
          {error && (
            <div className="mt-5 rounded-md border border-red-600 bg-red-100 px-4 py-3 text-sm text-red-800">
              <div className="flex items-start gap-2.5">
                <Info className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
              {unactivatedEmail && (
                <div className="mt-2.5 pl-6">
                  <button
                    type="button"
                    disabled={resending}
                    onClick={() => void handleActivateFromLogin()}
                    className="inline-flex h-8 items-center rounded-sm bg-navy-900 px-3 text-xs font-semibold text-ivory transition-colors hover:bg-navy-700 disabled:cursor-not-allowed disabled:bg-navy-700"
                  >
                    {resending ? "Đang gửi mã..." : "Kích hoạt ngay →"}
                  </button>
                </div>
              )}
            </div>
          )}

          {successMsg && (
            <div className="mt-5 flex items-start gap-2.5 rounded-md border border-teal-500 bg-teal-100 px-4 py-3 text-sm text-teal-800">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* VIEW 1: LOGIN */}
          {view === "login" && (
            <form onSubmit={handleLogin} className="mt-6 space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-navy-900">
                  Email
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ban@email.com"
                  className="input-base"
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="text-sm font-medium text-navy-900">
                    Mật khẩu
                  </label>
                  <Link
                    to={
                      email.trim()
                        ? `/auth/forgot-password?email=${encodeURIComponent(email.trim())}`
                        : "/auth/forgot-password"
                    }
                    className="text-xs font-semibold text-teal-800 hover:underline"
                  >
                    Quên mật khẩu?
                  </Link>
                </div>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Nhập mật khẩu"
                    className="input-base pr-11"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-body hover:text-navy-900"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="btn-cta mt-2 w-full"
              >
                {submitting ? "Đang đăng nhập..." : "Đăng nhập"}
              </button>
            </form>
          )}

          {/* VIEW 2: REGISTER */}
          {view === "register" && (
            <form onSubmit={handleRegister} className="mt-6 space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-navy-900">
                  Họ và tên
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Nguyễn Minh Anh"
                  className="input-base"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-navy-900">
                  Email
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="minhanh@email.vn"
                  className="input-base"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-navy-900">
                  Số điện thoại
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0912345678"
                  className="input-base tabular"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-navy-900">
                  Mật khẩu
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Nhập mật khẩu"
                    className="input-base pr-11"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-body hover:text-navy-900"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-navy-900">
                  Xác nhận mật khẩu
                </label>
                <div className="relative">
                  <input
                    type={showConfirmPassword ? "text" : "password"}
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Nhập lại mật khẩu"
                    className={`input-base pr-11 ${
                      confirmPassword && confirmPassword !== password
                        ? "border-red-600"
                        : ""
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((s) => !s)}
                    aria-label={
                      showConfirmPassword
                        ? "Ẩn mật khẩu xác nhận"
                        : "Hiện mật khẩu xác nhận"
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-body hover:text-navy-900"
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                {confirmPassword && confirmPassword !== password && (
                  <p className="mt-1.5 text-xs font-medium text-red-600">
                    Mật khẩu xác nhận chưa khớp.
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="btn-cta w-full"
              >
                {submitting ? "Đang tạo tài khoản..." : "Tạo tài khoản"}
              </button>
            </form>
          )}

          {/* VIEW 3: VERIFY EMAIL (6-digit OTP) */}
          {view === "verify" && (
            <form onSubmit={handleVerifyAccount} className="mt-6 space-y-5">
              {editingVerifyEmail ? (
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-navy-900">
                    Email đã đăng ký
                  </label>
                  <input
                    type="email"
                    required
                    value={verifyEmail}
                    onChange={(e) => setVerifyEmail(e.target.value)}
                    placeholder="ban@email.com"
                    className="input-base"
                  />
                </div>
              ) : (
                <div className="flex items-center justify-between gap-3 rounded-md border border-border bg-ivory px-3.5 py-2.5 text-xs">
                  <span className="min-w-0 break-all font-medium text-navy-900">
                    {verifyEmail}
                  </span>
                  <button
                    type="button"
                    onClick={() => setEditingVerifyEmail(true)}
                    className="shrink-0 font-semibold text-teal-800 hover:underline"
                  >
                    Đổi email
                  </button>
                </div>
              )}

              <div>
                <label className="mb-2 block text-sm font-medium text-navy-900">
                  Mã xác thực 6 chữ số
                </label>
                <OtpInput
                  value={verifyOtp}
                  onChange={setVerifyOtp}
                  disabled={submitting}
                  ariaLabelPrefix="Mã kích hoạt ô"
                />
              </div>

              <div className="flex items-center gap-2 rounded-md border border-border bg-gold-100 px-3.5 py-2.5 text-xs font-medium text-gold-700">
                <Clock className="h-4 w-4 shrink-0" />
                <span>Mã kích hoạt có hiệu lực trong vòng 24 giờ.</span>
              </div>

              <button
                type="submit"
                disabled={submitting || verifyOtp.length < 6}
                className="btn-cta w-full"
              >
                {submitting ? "Đang xác thực..." : "Xác nhận kích hoạt"}
              </button>

              <div className="flex items-center justify-between border-t border-border pt-4 text-xs">
                <span className="text-body">
                  Chưa nhận được mã trong hộp thư?
                </span>
                <button
                  type="button"
                  disabled={resendCooldown > 0 || resending}
                  onClick={() => void handleResendActivation()}
                  className="tabular inline-flex items-center gap-1.5 font-semibold text-navy-900 hover:text-teal-800 hover:underline disabled:cursor-not-allowed disabled:text-body disabled:no-underline"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${resending ? "animate-spin" : ""}`}
                  />
                  {resending
                    ? "Đang gửi..."
                    : resendCooldown > 0
                      ? `Gửi lại sau ${resendCooldown}s`
                      : "Gửi lại mã"}
                </button>
              </div>
            </form>
          )}

          {/* VIEW 4: FORGOT PASSWORD */}
          {view === "forgot" && (
            <div className="mt-6">
              {forgotStep === "request" ? (
                <form onSubmit={handleRequestForgotOtp} className="space-y-4">
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-navy-900">
                      Email tài khoản
                    </label>
                    <input
                      type="email"
                      required
                      value={forgotEmail}
                      onChange={(e) => setForgotEmail(e.target.value)}
                      placeholder="ban@email.com"
                      className="input-base"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="btn-cta w-full"
                  >
                    {submitting
                      ? "Đang gửi mã..."
                      : "Gửi mã 6 chữ số qua Email"}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleResetPassword} className="space-y-4">
                  <div className="flex items-center justify-between gap-3 rounded-md border border-border bg-ivory px-3.5 py-2.5 text-xs">
                    <span className="min-w-0 break-all font-medium text-navy-900">
                      {forgotEmail}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setForgotStep("request");
                        setError("");
                        setSuccessMsg("");
                      }}
                      className="shrink-0 font-semibold text-teal-800 hover:underline"
                    >
                      Đổi email
                    </button>
                  </div>

                  <div>
                    <label className="mb-2 block text-sm font-medium text-navy-900">
                      Mã OTP 6 chữ số
                    </label>
                    <OtpInput
                      value={resetOtp}
                      onChange={setResetOtp}
                      disabled={submitting}
                      ariaLabelPrefix="Mã đặt lại mật khẩu ô"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-navy-900">
                      Mật khẩu mới
                    </label>
                    <div className="relative">
                      <input
                        type={showPassword ? "text" : "password"}
                        required
                        minLength={8}
                        value={resetNewPassword}
                        onChange={(e) => setResetNewPassword(e.target.value)}
                        placeholder="Nhập mật khẩu mới"
                        className="input-base pr-11"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((s) => !s)}
                        aria-label={
                          showPassword ? "Ẩn mật khẩu mới" : "Hiện mật khẩu mới"
                        }
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-body hover:text-navy-900"
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                    <p className="mt-1.5 text-xs text-body">
                      Tối thiểu 8 ký tự, gồm chữ cái và chữ số.
                    </p>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-navy-900">
                      Xác nhận mật khẩu mới
                    </label>
                    <div className="relative">
                      <input
                        type={showConfirmPassword ? "text" : "password"}
                        required
                        minLength={8}
                        value={resetConfirmPassword}
                        onChange={(e) =>
                          setResetConfirmPassword(e.target.value)
                        }
                        placeholder="Nhập lại mật khẩu mới"
                        className={`input-base pr-11 ${
                          resetConfirmPassword &&
                          resetConfirmPassword !== resetNewPassword
                            ? "border-red-600"
                            : ""
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword((s) => !s)}
                        aria-label={
                          showConfirmPassword
                            ? "Ẩn mật khẩu xác nhận"
                            : "Hiện mật khẩu xác nhận"
                        }
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-body hover:text-navy-900"
                      >
                        {showConfirmPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                    {resetConfirmPassword &&
                      resetConfirmPassword !== resetNewPassword && (
                        <p className="mt-1.5 text-xs font-medium text-red-600">
                          Mật khẩu xác nhận chưa khớp.
                        </p>
                      )}
                  </div>

                  <button
                    type="submit"
                    disabled={submitting || resetOtp.length < 6}
                    className="btn-cta w-full"
                  >
                    {submitting ? "Đang đặt lại..." : "Xác nhận đổi mật khẩu"}
                  </button>

                  <div className="flex items-center justify-between border-t border-border pt-4 text-xs">
                    <span className="text-body">
                      Mã có hiệu lực trong 15 phút.
                    </span>
                    <button
                      type="button"
                      disabled={resendCooldown > 0 || resending}
                      onClick={() => void handleResendForgotOtp()}
                      className="tabular inline-flex items-center gap-1.5 font-semibold text-navy-900 hover:text-teal-800 hover:underline disabled:cursor-not-allowed disabled:text-body disabled:no-underline"
                    >
                      <RefreshCw
                        className={`h-3.5 w-3.5 ${resending ? "animate-spin" : ""}`}
                      />
                      {resending
                        ? "Đang gửi..."
                        : resendCooldown > 0
                          ? `Gửi lại sau ${resendCooldown}s`
                          : "Gửi lại mã"}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
