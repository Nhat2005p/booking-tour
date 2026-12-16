import { Process, Processor } from '@nestjs/bull';
import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Job } from 'bull';
import * as nodemailer from 'nodemailer';
import { MailJobData } from './mail.service';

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
        pass: this.configService.get<string>('MAIL_PASS', '').replace(/\s+/g, ''),
      },
    });
  }

  @Process('send')
  async handleSendMail(job: Job<MailJobData>): Promise<void> {
    const { to, subject, html } = job.data;
    const mailUser = this.configService.get<string>('MAIL_USER', '');
    const mailPass = this.configService.get<string>('MAIL_PASS', '');
    const from = this.configService.get<string>(
      'MAIL_FROM',
      mailUser ? `"TourNow" <${mailUser}>` : 'no-reply@tournow.vn',
    );

    if (
      !mailUser ||
      !mailPass ||
      mailUser === 'your_email@gmail.com' ||
      mailPass === 'your_app_password'
    ) {
      this.logger.log(`[DEV MAIL] To: ${to} | Subject: ${subject}`);
      return;
    }

    try {
      await this.transporter.sendMail({
        from,
        to,
        subject,
        html,
      });
      this.logger.log(`Email sent from ${mailUser} to ${to} (subject: ${subject})`);
    } catch (error) {
      this.logger.error(
        `Failed to send email to ${to} (subject: ${subject}): ${(error as Error).message}`,
      );
      throw error;
    }
  }
}
