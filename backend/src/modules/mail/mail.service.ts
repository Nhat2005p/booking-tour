import { InjectQueue } from '@nestjs/bull';
import { Injectable, Logger, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Queue } from 'bull';
import { escapeHtml, renderInfoRow, renderTourNowEmailLayout } from './mail-templates';

export interface MailJobData {
  to: string;
  subject: string;
  html: string;
}

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  constructor(
    @InjectQueue('mail') private readonly mailQueue: Queue<MailJobData>,
    @Optional() private readonly configService?: ConfigService,
  ) {}

  private getFrontendUrl(): string {
    const raw = this.configService?.get<string>('FRONTEND_URL', 'http://localhost:5173');
    return (raw || 'http://localhost:5173').replace(/\/+$/, '');
  }

  private async enqueueMail(data: MailJobData): Promise<void> {
    try {
      await this.mailQueue.add('send', data, {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 2000,
        },
        removeOnComplete: true,
      });
    } catch (error) {
      this.logger.error(`Failed to enqueue email to ${data.to}: ${(error as Error).message}`);
    }
  }

  async sendActivationEmail(to: string, fullName: string, token: string): Promise<void> {
    const activationUrl = `${this.getFrontendUrl()}/auth/verify?email=${encodeURIComponent(to)}&token=${encodeURIComponent(token)}`;
    const safeName = escapeHtml(fullName);
    const safeToken = escapeHtml(token);

    const html = renderTourNowEmailLayout({
      title: 'Kích hoạt tài khoản TourNow',
      badge: 'XÁC THỰC TÀI KHOẢN',
      badgeColor: '#0B5757',
      badgeBg: '#D6F1F1',
      bodyHtml: `
        <p style="margin: 0 0 12px 0;">Xin chào <strong style="color: #0B1F3A;">${safeName}</strong>,</p>
        <p style="margin: 0 0 16px 0;">Cảm ơn bạn đã đăng ký tài khoản tại <strong>TourNow</strong>. Mã xác thực 6 chữ số để kích hoạt tài khoản của bạn là:</p>
        <div style="margin: 16px 0; text-align: center;">
          <span style="display: inline-block; font-size: 28px; font-weight: 800; letter-spacing: 6px; padding: 12px 24px; background-color: #D6F1F1; border: 1px solid #1FA3A3; color: #0B5757; border-radius: 8px;">
            ${safeToken}
          </span>
        </div>
        <p style="margin: 0 0 12px 0; font-size: 13px; color: #4A5568;">Hoặc nhấn nút bên dưới để mở thẳng trang xác thực kèm mã điền sẵn:</p>
        <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin: 16px 0;">
          <tr>
            <td align="center" style="border-radius: 8px; background-color: #0B1F3A;">
              <a href="${activationUrl}" target="_blank" style="display: inline-block; padding: 13px 26px; font-size: 15px; font-weight: 700; color: #D4B483; text-decoration: none; border-radius: 8px;">
                Kích hoạt tài khoản ngay
              </a>
            </td>
          </tr>
        </table>
        <p style="margin: 16px 0 0 0; font-size: 13px; color: #7A5B1E; background-color: #FBF3E4; padding: 10px 14px; border-radius: 8px;">
          Lưu ý: Mã kích hoạt có hiệu lực trong vòng <strong>24 giờ</strong> và chỉ sử dụng một lần.
        </p>
      `,
    });

    await this.enqueueMail({
      to,
      subject: '[TourNow] Kích hoạt tài khoản — Mã xác thực 6 chữ số',
      html,
    });
  }

  async sendResetPasswordEmail(to: string, fullName: string, otp: string): Promise<void> {
    const safeName = escapeHtml(fullName);
    const safeOtp = escapeHtml(otp);

    const html = renderTourNowEmailLayout({
      title: 'Đặt lại mật khẩu tài khoản',
      badge: 'BẢO MẬT TÀI KHOẢN',
      badgeColor: '#7A5B1E',
      badgeBg: '#FBF3E4',
      bodyHtml: `
        <p style="margin: 0 0 12px 0;">Xin chào <strong style="color: #0B1F3A;">${safeName}</strong>,</p>
        <p style="margin: 0 0 16px 0;">Chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản của bạn tại <strong>TourNow</strong>. Mã OTP xác thực của bạn là:</p>
        <div style="margin: 16px 0; text-align: center;">
          <span style="display: inline-block; font-size: 28px; font-weight: 800; letter-spacing: 6px; padding: 12px 24px; background-color: #D6F1F1; border: 1px solid #1FA3A3; color: #0B5757; border-radius: 8px;">
            ${safeOtp}
          </span>
        </div>
        <p style="margin: 0 0 8px 0;">Mã OTP có hiệu lực trong vòng <strong>15 phút</strong>, tối đa 5 lần nhập sai và chỉ sử dụng một lần.</p>
        <p style="margin: 0; font-size: 13px; color: #8A93A3;">Nếu bạn không thực hiện yêu cầu này, vui lòng bỏ qua email này.</p>
      `,
    });

    await this.enqueueMail({
      to,
      subject: '[TourNow] Mã OTP đặt lại mật khẩu của bạn',
      html,
    });
  }

  async sendDepositConfirmedEmail(
    to: string,
    fullName: string,
    bookingCode: string,
    depositAmount: number,
    remainingAmount: number,
  ): Promise<void> {
    const safeName = escapeHtml(fullName);
    const safeCode = escapeHtml(bookingCode);

    const html = renderTourNowEmailLayout({
      title: `Xác nhận đặt cọc đơn ${bookingCode}`,
      badge: 'ĐÃ ĐẶT CỌC 30%',
      badgeColor: '#0B5757',
      badgeBg: '#D6F1F1',
      bodyHtml: `
        <p style="margin: 0 0 12px 0;">Xin chào <strong style="color: #0B1F3A;">${safeName}</strong>,</p>
        <p style="margin: 0 0 16px 0;">Giao dịch đặt cọc cho đơn đặt tour của bạn đã được xác nhận thành công.</p>
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin: 16px 0;">
          ${renderInfoRow('Mã đơn đặt tour', safeCode)}
          ${renderInfoRow('Số tiền đã cọc (30%)', `${depositAmount.toLocaleString('vi-VN')} VNĐ`, '#0B5757')}
          ${renderInfoRow('Số tiền còn lại (70%)', `${remainingAmount.toLocaleString('vi-VN')} VNĐ`, '#0B1F3A')}
        </table>
        <p style="margin: 12px 0 0 0; font-size: 13px; color: #7A5B1E; background-color: #FBF3E4; padding: 10px 14px; border-radius: 8px;">
          Vui lòng hoàn tất thanh toán phần còn lại trước ngày khởi hành ít nhất <strong>3 ngày</strong>.
        </p>
      `,
    });

    await this.enqueueMail({
      to,
      subject: `[TourNow] Xác nhận đặt cọc đơn ${bookingCode}`,
      html,
    });
  }

  async sendPaymentCompletedEmail(
    to: string,
    fullName: string,
    bookingCode: string,
    totalAmount: number,
  ): Promise<void> {
    const safeName = escapeHtml(fullName);
    const safeCode = escapeHtml(bookingCode);

    const html = renderTourNowEmailLayout({
      title: `Thanh toán hoàn tất đơn ${bookingCode}`,
      badge: 'ĐÃ THANH TOÁN ĐỦ 100%',
      badgeColor: '#1F5A34',
      badgeBg: '#E3F1E7',
      bodyHtml: `
        <p style="margin: 0 0 12px 0;">Xin chào <strong style="color: #0B1F3A;">${safeName}</strong>,</p>
        <p style="margin: 0 0 16px 0;">Đơn đặt tour của bạn đã được thanh toán đủ <strong>100%</strong>. Vé điện tử và chỗ của bạn đã được giữ chắc chắn.</p>
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin: 16px 0;">
          ${renderInfoRow('Mã đơn đặt tour', safeCode)}
          ${renderInfoRow('Tổng số tiền đã thanh toán', `${totalAmount.toLocaleString('vi-VN')} VNĐ`, '#1F5A34')}
        </table>
        <p style="margin: 12px 0 0 0;">Chúc bạn có một chuyến đi thật nhiều trải nghiệm đáng nhớ cùng <strong>TourNow</strong>!</p>
      `,
    });

    await this.enqueueMail({
      to,
      subject: `[TourNow] Xác nhận thanh toán đủ đơn ${bookingCode}`,
      html,
    });
  }

  async sendRefundConfirmedEmail(
    to: string,
    fullName: string,
    bookingCode: string,
    refundAmount: number,
    transactionRef: string,
  ): Promise<void> {
    const safeName = escapeHtml(fullName);
    const safeCode = escapeHtml(bookingCode);
    const safeTxRef = escapeHtml(transactionRef);

    const html = renderTourNowEmailLayout({
      title: `Xác nhận hoàn tiền đơn ${bookingCode}`,
      badge: 'ĐÃ HOÀN TIỀN',
      badgeColor: '#4A4437',
      badgeBg: '#E8E4DA',
      bodyHtml: `
        <p style="margin: 0 0 12px 0;">Xin chào <strong style="color: #0B1F3A;">${safeName}</strong>,</p>
        <p style="margin: 0 0 16px 0;">Yêu cầu hoàn tiền cho đơn đặt tour của bạn đã được xử lý thành công.</p>
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin: 16px 0;">
          ${renderInfoRow('Mã đơn đặt tour', safeCode)}
          ${renderInfoRow('Số tiền hoàn lại', `${refundAmount.toLocaleString('vi-VN')} VNĐ`, '#0B5757')}
          ${renderInfoRow('Mã tham chiếu giao dịch', safeTxRef)}
        </table>
        <p style="margin: 12px 0 0 0; font-size: 13px; color: #4A5568;">Nếu có thắc mắc về giao dịch, vui lòng liên hệ bộ phận hỗ trợ TourNow kèm mã tham chiếu trên.</p>
      `,
    });

    await this.enqueueMail({
      to,
      subject: `[TourNow] Xác nhận hoàn tiền đơn ${bookingCode}`,
      html,
    });
  }

  async sendFinalPaymentReminderEmail(
    to: string,
    fullName: string,
    bookingCode: string,
    remainingAmount: number,
    deadlineDate: Date,
    startDate: Date,
  ): Promise<void> {
    const safeName = escapeHtml(fullName);
    const safeCode = escapeHtml(bookingCode);

    const html = renderTourNowEmailLayout({
      title: `Nhắc hạn thanh toán 70% — Đơn ${bookingCode}`,
      badge: 'SẮP ĐẾN HẠN THANH TOÁN',
      badgeColor: '#7A5B1E',
      badgeBg: '#FBF3E4',
      bodyHtml: `
        <p style="margin: 0 0 12px 0;">Xin chào <strong style="color: #0B1F3A;">${safeName}</strong>,</p>
        <p style="margin: 0 0 16px 0;">Đơn đặt tour của bạn sắp đến hạn chót thanh toán 70% còn lại (trước ngày khởi hành 3 ngày).</p>
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin: 16px 0;">
          ${renderInfoRow('Mã đơn đặt tour', safeCode)}
          ${renderInfoRow('Ngày khởi hành', startDate.toLocaleDateString('vi-VN'))}
          ${renderInfoRow('Số tiền cần thanh toán', `${remainingAmount.toLocaleString('vi-VN')} VNĐ`, '#B4403A')}
          ${renderInfoRow('Hạn chót thanh toán', deadlineDate.toLocaleString('vi-VN'))}
        </table>
        <p style="margin: 12px 0 0 0; font-size: 13px; color: #8A2F2A; background-color: #F8E6E4; padding: 10px 14px; border-radius: 8px;">
          Vui lòng hoàn tất thanh toán đúng hạn để tránh hệ thống tự động hủy đơn và mất cọc theo chính sách.
        </p>
      `,
    });

    await this.enqueueMail({
      to,
      subject: `[TourNow] Nhắc hạn thanh toán 70% còn lại cho đơn ${bookingCode}`,
      html,
    });
  }

  async sendDepositOverdueCancelledEmail(
    to: string,
    fullName: string,
    bookingCode: string,
    startDate: Date,
  ): Promise<void> {
    const safeName = escapeHtml(fullName);
    const safeCode = escapeHtml(bookingCode);

    const html = renderTourNowEmailLayout({
      title: `Thông báo hủy đơn ${bookingCode} do quá hạn`,
      badge: 'ĐÃ HỦY TỰ ĐỘNG',
      badgeColor: '#8A2F2A',
      badgeBg: '#F8E6E4',
      bodyHtml: `
        <p style="margin: 0 0 12px 0;">Xin chào <strong style="color: #0B1F3A;">${safeName}</strong>,</p>
        <p style="margin: 0 0 16px 0;">Đơn đặt tour <strong>${safeCode}</strong> (khởi hành ngày <strong>${startDate.toLocaleDateString('vi-VN')}</strong>) đã bị hệ thống tự động hủy do quá hạn thanh toán 70% còn lại.</p>
        <p style="margin: 0; font-size: 13px; color: #4A5568; background-color: #F8F5EF; padding: 10px 14px; border-radius: 8px;">
          Số chỗ của đơn đã được hoàn lại cho đợt khởi hành. Theo chính sách hoàn tiền (&lt; 3 ngày trước khởi hành), khoản tiền đặt cọc không được hoàn lại.
        </p>
      `,
    });

    await this.enqueueMail({
      to,
      subject: `[TourNow] Thông báo tự động hủy đơn ${bookingCode} do quá hạn thanh toán 70%`,
      html,
    });
  }
}
