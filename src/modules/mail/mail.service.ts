import { InjectQueue } from '@nestjs/bull';
import { Injectable, Logger } from '@nestjs/common';
import { Queue } from 'bull';

export interface MailJobData {
  to: string;
  subject: string;
  html: string;
}

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  constructor(@InjectQueue('mail') private readonly mailQueue: Queue<MailJobData>) {}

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
    await this.enqueueMail({
      to,
      subject: '[Tour Booking] Kích hoạt tài khoản của bạn',
      html: `
        <h2>Xin chào ${fullName},</h2>
        <p>Cảm ơn bạn đã đăng ký tài khoản tại Tour Booking System.</p>
        <p>Mã kích hoạt của bạn là: <strong>${token}</strong></p>
        <p>Mã có hiệu lực trong vòng 24 giờ.</p>
      `,
    });
  }

  async sendResetPasswordEmail(to: string, fullName: string, otp: string): Promise<void> {
    await this.enqueueMail({
      to,
      subject: '[Tour Booking] Mã OTP đặt lại mật khẩu của bạn',
      html: `
        <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #0f172a;">
          <h2>Xin chào ${fullName},</h2>
          <p>Chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản của bạn tại <strong>Tour Booking System</strong>.</p>
          <p>Mã OTP xác thực của bạn là:</p>
          <div style="font-size: 28px; font-weight: bold; letter-spacing: 6px; padding: 12px 20px; background: #f0fdfa; border: 1px solid #0f766e; color: #0f766e; display: inline-block; border-radius: 8px;">
            ${otp}
          </div>
          <p>Mã OTP có hiệu lực trong vòng <strong>15 phút</strong>, tối đa 5 lần nhập sai và chỉ sử dụng một lần.</p>
          <p>Nếu bạn không thực hiện yêu cầu này, vui lòng bỏ qua email này.</p>
        </div>
      `,
    });
  }

  async sendDepositConfirmedEmail(
    to: string,
    fullName: string,
    bookingCode: string,
    depositAmount: number,
    remainingAmount: number,
  ): Promise<void> {
    await this.enqueueMail({
      to,
      subject: `[Tour Booking] Xác nhận đặt cọc đơn ${bookingCode}`,
      html: `
        <h2>Xin chào ${fullName},</h2>
        <p>Giao dịch đặt cọc cho đơn <strong>${bookingCode}</strong> đã được xác nhận.</p>
        <p>Số tiền đã cọc: <strong>${depositAmount.toLocaleString('vi-VN')} VNĐ</strong></p>
        <p>Số tiền còn lại cần thanh toán trước ngày khởi hành ít nhất 3 ngày: <strong>${remainingAmount.toLocaleString('vi-VN')} VNĐ</strong></p>
      `,
    });
  }

  async sendPaymentCompletedEmail(
    to: string,
    fullName: string,
    bookingCode: string,
    totalAmount: number,
  ): Promise<void> {
    await this.enqueueMail({
      to,
      subject: `[Tour Booking] Xác nhận thanh toán đủ đơn ${bookingCode}`,
      html: `
        <h2>Xin chào ${fullName},</h2>
        <p>Đơn đặt tour <strong>${bookingCode}</strong> của bạn đã được thanh toán đủ 100%.</p>
        <p>Tổng số tiền đã thanh toán: <strong>${totalAmount.toLocaleString('vi-VN')} VNĐ</strong></p>
        <p>Chúc bạn có một chuyến đi tuyệt vời!</p>
      `,
    });
  }

  async sendRefundConfirmedEmail(
    to: string,
    fullName: string,
    bookingCode: string,
    refundAmount: number,
    transactionRef: string,
  ): Promise<void> {
    await this.enqueueMail({
      to,
      subject: `[Tour Booking] Xác nhận hoàn tiền đơn ${bookingCode}`,
      html: `
        <h2>Xin chào ${fullName},</h2>
        <p>Yêu cầu hoàn tiền cho đơn <strong>${bookingCode}</strong> đã được xử lý.</p>
        <p>Số tiền hoàn: <strong>${refundAmount.toLocaleString('vi-VN')} VNĐ</strong></p>
        <p>Mã tham chiếu giao dịch: <strong>${transactionRef}</strong></p>
      `,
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
    await this.enqueueMail({
      to,
      subject: `[Tour Booking] Nhắc hạn thanh toán 70% còn lại cho đơn ${bookingCode}`,
      html: `
        <h2>Xin chào ${fullName},</h2>
        <p>Đơn đặt tour <strong>${bookingCode}</strong> của bạn (khởi hành ngày <strong>${startDate.toLocaleDateString('vi-VN')}</strong>) sắp đến hạn thanh toán phần tiền 70% còn lại.</p>
        <p>Số tiền cần thanh toán: <strong>${remainingAmount.toLocaleString('vi-VN')} VNĐ</strong></p>
        <p>Hạn chót thanh toán (trước ngày khởi hành 3 ngày): <strong>${deadlineDate.toLocaleString('vi-VN')}</strong></p>
        <p>Vui lòng hoàn tất thanh toán đúng hạn để tránh hệ thống tự động hủy đơn và mất cọc theo chính sách.</p>
      `,
    });
  }

  async sendDepositOverdueCancelledEmail(
    to: string,
    fullName: string,
    bookingCode: string,
    startDate: Date,
  ): Promise<void> {
    await this.enqueueMail({
      to,
      subject: `[Tour Booking] Thông báo tự động hủy đơn ${bookingCode} do quá hạn thanh toán 70%`,
      html: `
        <h2>Xin chào ${fullName},</h2>
        <p>Đơn đặt tour <strong>${bookingCode}</strong> (khởi hành ngày <strong>${startDate.toLocaleDateString('vi-VN')}</strong>) đã bị hệ thống <strong>tự động hủy</strong> do quá hạn thanh toán 70% còn lại (trước ngày khởi hành 3 ngày).</p>
        <p>Số chỗ của đơn đã được hoàn lại cho đợt khởi hành. Theo chính sách QT4 (&lt; 3 ngày trước khởi hành), khoản tiền đặt cọc không được hoàn lại.</p>
      `,
    });
  }
}
