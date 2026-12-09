import { InjectQueue } from '@nestjs/bull';
import { Injectable } from '@nestjs/common';
import { Queue } from 'bull';

export interface SendMailJobPayload {
  to: string;
  subject: string;
  html: string;
}

@Injectable()
export class MailService {
  constructor(@InjectQueue('mail') private readonly mailQueue: Queue<SendMailJobPayload>) {}

  private async enqueueMail(payload: SendMailJobPayload): Promise<void> {
    await this.mailQueue.add('send-email', payload, {
      attempts: 3,
      backoff: { type: 'exponential', delay: 2000 },
      removeOnComplete: true,
    });
  }

  async sendDepositConfirmedEmail(
    email: string,
    fullName: string,
    bookingCode: string,
    depositAmount: number,
    remainingAmount: number,
  ): Promise<void> {
    await this.enqueueMail({
      to: email,
      subject: `[Tour Booking] Xác nhận đặt cọc thành công đơn ${bookingCode}`,
      html: `
        <h2>Xin chào ${fullName},</h2>
        <p>Đơn đặt tour <strong>${bookingCode}</strong> của bạn đã được xác nhận đặt cọc 30%.</p>
        <ul>
          <li>Số tiền đã đặt cọc: <strong>${depositAmount.toLocaleString('vi-VN')} VNĐ</strong></li>
          <li>Số tiền còn lại cần thanh toán trước ngày khởi hành ít nhất 3 ngày: <strong>${remainingAmount.toLocaleString('vi-VN')} VNĐ</strong></li>
        </ul>
        <p>Trân trọng,<br/>Tour Booking System</p>
      `,
    });
  }

  async sendPaymentCompletedEmail(
    email: string,
    fullName: string,
    bookingCode: string,
    totalAmount: number,
  ): Promise<void> {
    await this.enqueueMail({
      to: email,
      subject: `[Tour Booking] Xác nhận thanh toán đủ đơn ${bookingCode}`,
      html: `
        <h2>Xin chào ${fullName},</h2>
        <p>Đơn đặt tour <strong>${bookingCode}</strong> của bạn đã hoàn tất thanh toán 100%.</p>
        <p>Tổng số tiền đã thanh toán: <strong>${totalAmount.toLocaleString('vi-VN')} VNĐ</strong>.</p>
        <p>Chúc bạn có một chuyến đi tuyệt vời!<br/>Tour Booking System</p>
      `,
    });
  }

  async sendRefundConfirmedEmail(
    email: string,
    fullName: string,
    bookingCode: string,
    refundAmount: number,
    transactionRef: string,
  ): Promise<void> {
    await this.enqueueMail({
      to: email,
      subject: `[Tour Booking] Xác nhận hoàn tiền đơn ${bookingCode}`,
      html: `
        <h2>Xin chào ${fullName},</h2>
        <p>Yêu cầu hoàn tiền cho đơn đặt tour <strong>${bookingCode}</strong> đã được xử lý thành công.</p>
        <ul>
          <li>Số tiền hoàn: <strong>${refundAmount.toLocaleString('vi-VN')} VNĐ</strong></li>
          <li>Mã tham chiếu giao dịch: <strong>${transactionRef}</strong></li>
        </ul>
        <p>Trân trọng,<br/>Tour Booking System</p>
      `,
    });
  }
}
