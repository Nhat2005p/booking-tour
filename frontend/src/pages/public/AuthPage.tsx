import {
  CheckCircle2,
  Eye,
  EyeOff,
  Info,
  KeyRound,
  Mail,
  MapPin,
} from "lucide-react";
import React, { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Logo } from "../../components/Logo";
import { useAuth } from "../../contexts/AuthContext";
import { getErrorMessage } from "../../lib/api";
import { authService } from "../../services/auth.service";

type AuthTab = "login" | "register" | "activate" | "forgot";

export const AuthPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const initialTab = (searchParams.get("tab") as AuthTab) || "login";
  const [tab, setTab] = useState<AuthTab>(
    ["login", "register", "activate", "forgot"].includes(initialTab)
      ? initialTab
      : "login",
  );

  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [activationToken, setActivationToken] = useState("");
  const [resendEmail, setResendEmail] = useState("");
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotStep, setForgotStep] = useState<"request" | "reset">("request");
  const [resetOtp, setResetOtp] = useState("");
  const [resetNewPassword, setResetNewPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const switchTab = (next: AuthTab) => {
    setTab(next);
    setError("");
    setSuccessMsg("");
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const user = await login(email, password);
      const rawRedirect = searchParams.get("redirect");
      const safeRedirect =
        rawRedirect &&
        rawRedirect.startsWith("/") &&
        !rawRedirect.startsWith("//")
          ? rawRedirect
          : null;
      if (user.role === "ADMIN") {
        navigate("/admin");
      } else {
        navigate(safeRedirect || "/");
      }
    } catch (err) {
      setError(
        getErrorMessage(
          err,
          "Email hoặc mật khẩu chưa đúng. Vui lòng thử lại.",
        ),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");
    setSubmitting(true);
    try {
      await authService.register({ email, password, fullName, phone });
      setActivationToken("");
      setSuccessMsg(
        "Đăng ký thành công! Vui lòng kiểm tra hộp thư email để lấy mã kích hoạt tài khoản trong vòng 24 giờ.",
      );
      setTab("activate");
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

  const handleActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");
    setSubmitting(true);
    try {
      await authService.activate(activationToken);
      setSuccessMsg(
        "Kích hoạt tài khoản thành công! Bạn có thể đăng nhập ngay bây giờ.",
      );
      setTab("login");
    } catch (err) {
      setError(
        getErrorMessage(err, "Mã kích hoạt không hợp lệ hoặc đã hết hạn."),
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendActivation = async () => {
    const targetEmail = (resendEmail || email).trim();
    if (!targetEmail) {
      setError("Vui lòng nhập email để gửi lại mã kích hoạt.");
      return;
    }
    setError("");
    setSuccessMsg("");
    setSubmitting(true);
    try {
      await authService.resendActivation(targetEmail);
      setSuccessMsg(
        "Đã gửi lại email kích hoạt tài khoản. Vui lòng kiểm tra hộp thư của bạn (mã mới có hiệu lực 24 giờ).",
      );
    } catch (err) {
      setError(getErrorMessage(err, "Không thể gửi lại email kích hoạt."));
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");
    setSubmitting(true);
    try {
      await authService.forgotPassword(forgotEmail);
      setForgotStep("reset");
      setSuccessMsg(
        "Mã OTP 6 chữ số đã được gửi tới email của bạn (hiệu lực 15 phút). Vui lòng kiểm tra hộp thư.",
      );
    } catch (err) {
      setError(getErrorMessage(err, "Không thể gửi mã OTP đặt lại mật khẩu."));
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");
    setSubmitting(true);
    try {
      await authService.resetPassword({
        email: forgotEmail,
        otp: resetOtp,
        newPassword: resetNewPassword,
      });
      setEmail(forgotEmail);
      setPassword("");
      setResetOtp("");
      setResetNewPassword("");
      setForgotStep("request");
      setSuccessMsg(
        "Đặt lại mật khẩu thành công! Bạn có thể đăng nhập bằng mật khẩu mới.",
      );
      setTab("login");
    } catch (err) {
      setError(getErrorMessage(err, "Mã OTP không đúng hoặc đã hết hạn."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid min-h-screen grid-cols-1 bg-ivory lg:grid-cols-2">
      {/* Left 50%: Editorial Vietnam Travel Photography matching Stitch Screen 4 */}
      <div className="relative hidden overflow-hidden bg-navy-900 lg:flex lg:flex-col lg:justify-between lg:p-12">
        <img
          src="/images/auth-1.jpg"
          alt="Sapa, Lào Cai — TourNow"
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="hero-scrim absolute inset-0" />

        <div className="relative z-10">
          <Logo variant="dark" />
        </div>

        <div className="relative z-10 max-w-md">
          <h2 className="font-heading text-3xl font-bold leading-snug text-ivory">
            Mỗi chuyến đi đều đáng nhớ
          </h2>
          <p className="mt-3 text-sm text-navy-100">
            Khám phá những điểm đến tuyệt đẹp khắp Việt Nam với lịch trình tinh
            gọn và dịch vụ tận tâm.
          </p>
          <div className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-navy-900 px-3.5 py-1.5 text-xs font-medium text-ivory">
            <MapPin className="h-3.5 w-3.5 text-gold-500" />
            Sapa, Lào Cai
          </div>
        </div>
      </div>

      {/* Right 50%: Centered Auth Card */}
      <div className="flex flex-col items-center justify-center px-6 py-12">
        <div className="mb-8 lg:hidden">
          <Logo variant="light" />
        </div>

        <div className="w-full max-w-[460px] rounded-lg border border-border bg-white p-8">
          <h1 className="font-heading text-2xl font-bold text-navy-900">
            Chào mừng đến với TourNow
          </h1>
          <p className="mt-1.5 text-sm text-body">
            Đăng nhập để đặt tour và quản lý các chuyến đi của bạn.
          </p>

          {/* Clean Tab Switcher */}
          <div className="mt-6 grid grid-cols-2 gap-1 rounded-md border border-border bg-ivory p-1">
            {(
              [
                { id: "login", label: "Đăng nhập" },
                { id: "register", label: "Đăng ký" },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => switchTab(item.id)}
                className={`h-9 rounded-sm text-xs font-medium transition-colors sm:text-sm ${
                  tab === item.id
                    ? "bg-navy-900 text-ivory"
                    : "text-navy-900 hover:bg-navy-100"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {error && (
            <div className="mt-5 flex items-start gap-2.5 rounded-md border border-red-600 bg-red-100 px-4 py-3 text-sm text-red-800">
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="mt-5 flex items-start gap-2.5 rounded-md border border-teal-500 bg-teal-100 px-4 py-3 text-sm text-teal-800">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {tab === "login" && (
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
                <label className="mb-1.5 block text-sm font-medium text-navy-900">
                  Mật khẩu
                </label>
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
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-navy-900"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => {
                    setResendEmail(email);
                    switchTab("activate");
                  }}
                  className="text-xs font-medium text-body hover:text-navy-900 hover:underline"
                >
                  Kích hoạt bằng mã email
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setForgotEmail(email);
                    setForgotStep("request");
                    switchTab("forgot");
                  }}
                  className="text-xs font-medium text-teal-800 hover:underline"
                >
                  Quên mật khẩu?
                </button>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="btn-cta w-full"
              >
                {submitting ? "Đang đăng nhập..." : "Đăng nhập"}
              </button>
            </form>
          )}

          {tab === "register" && (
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
                  className="input-base"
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
                    placeholder="Tối thiểu 8 ký tự"
                    className="input-base pr-11"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-navy-900"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                <p className="mt-1 text-xs text-muted">
                  Tối thiểu 8 ký tự, gồm chữ và số.
                </p>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="btn-cta w-full"
              >
                {submitting ? "Đang tạo tài khoản..." : "Tạo tài khoản"}
              </button>

              <div className="flex items-start gap-2 rounded-md border border-border bg-gold-100 px-3.5 py-3 text-xs text-gold-700">
                <Mail className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  Sau khi đăng ký, tài khoản cần được kích hoạt trong vòng 24
                  giờ trước khi đăng nhập.
                </span>
              </div>
            </form>
          )}

          {tab === "activate" && (
            <form onSubmit={handleActivate} className="mt-6 space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-navy-900">
                  Mã kích hoạt tài khoản
                </label>
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                  <input
                    type="text"
                    required
                    value={activationToken}
                    onChange={(e) => setActivationToken(e.target.value)}
                    placeholder="Dán mã kích hoạt từ email..."
                    className="input-base pl-10"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="btn-cta w-full"
              >
                {submitting
                  ? "Đang kích hoạt..."
                  : "Xác nhận kích hoạt tài khoản"}
              </button>

              <div className="border-t border-border pt-4">
                <p className="mb-2 text-xs font-medium text-navy-900">
                  Chưa nhận được email hoặc mã đã hết hạn 24h?
                </p>
                <div className="flex gap-2">
                  <input
                    type="email"
                    value={resendEmail || email}
                    onChange={(e) => setResendEmail(e.target.value)}
                    placeholder="Nhập email đã đăng ký..."
                    className="input-base text-sm"
                  />
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleResendActivation}
                    className="btn-outline shrink-0 px-3 text-xs"
                  >
                    Gửi lại mã
                  </button>
                </div>
              </div>
            </form>
          )}

          {tab === "forgot" && (
            <div className="mt-6 space-y-4">
              {forgotStep === "request" ? (
                <form onSubmit={handleForgotPassword} className="space-y-4">
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-navy-900">
                      Email tài khoản cần khôi phục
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
                      ? "Đang gửi mã OTP..."
                      : "Gửi mã OTP 6 chữ số qua Email"}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleResetPassword} className="space-y-4">
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-navy-900">
                      Email
                    </label>
                    <input
                      type="email"
                      required
                      value={forgotEmail}
                      onChange={(e) => setForgotEmail(e.target.value)}
                      className="input-base bg-ivory"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-navy-900">
                      Mã OTP 6 chữ số (kiểm tra hộp thư email)
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={6}
                      pattern="\d{6}"
                      value={resetOtp}
                      onChange={(e) =>
                        setResetOtp(
                          e.target.value.replace(/\D/g, "").slice(0, 6),
                        )
                      }
                      placeholder="VD: 482915"
                      className="input-base font-mono text-center text-lg tracking-[0.35em]"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-navy-900">
                      Mật khẩu mới (tối thiểu 8 ký tự)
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
                          showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"
                        }
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-navy-900"
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setForgotStep("request")}
                      className="btn-outline shrink-0 px-3 text-xs"
                    >
                      Gửi lại OTP
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="btn-cta flex-1"
                    >
                      {submitting ? "Đang đặt lại..." : "Xác nhận đổi mật khẩu"}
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
