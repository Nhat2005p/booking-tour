import { Process, Processor } from '@nestjs/bull';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Job } from 'bull';
import * as nodemailer from 'nodemailer';
import { SendMailJobPayload } from './mail.service';

@Processor('mail')
export class MailProcessor {
  private readonly logger = new Logger(MailProcessor.name);
  private readonly transporter: nodemailer.Transporter;

  constructor(private readonly configService: ConfigService) {
    this.transporter = nodemailer.createTransport({
      host: this.configService.get<string>('MAIL_HOST', 'smtp.gmail.com'),
      port: Number(this.configService.get<number>('MAIL_PORT', 587)),
      secure: false,
      auth: {
        user: this.configService.get<string>('MAIL_USER', ''),
        pass: this.configService.get<string>('MAIL_PASS', ''),
      },
    });
  }

  @Process('send-email')
  async handleSendEmail(job: Job<SendMailJobPayload>): Promise<void> {
    const { to, subject, html } = job.data;
    const mailUser = this.configService.get<string>('MAIL_USER', '');

    if (!mailUser || mailUser === 'your_email@gmail.com') {
      this.logger.log(`[Mail Dry-Run] To=${to} | Subject="${subject}"`);
      return;
    }

    await this.transporter.sendMail({
      from: this.configService.get<string>(
        'MAIL_FROM',
        '"Tour Booking System" <no-reply@tourbooking.local>',
      ),
      to,
      subject,
      html,
    });
    this.logger.log(`Sent email to ${to} (${subject})`);
  }
}
