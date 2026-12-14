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
}
