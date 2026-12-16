import { getQueueToken } from '@nestjs/bull';
import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import { MailService } from './mail.service';

describe('MailService (N02)', () => {
  let service: MailService;
  let mailQueue: { add: jest.Mock };

  beforeEach(async () => {
    mailQueue = {
      add: jest.fn().mockResolvedValue({ id: 'job-1' }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MailService,
        { provide: getQueueToken('mail'), useValue: mailQueue },
        {
          provide: ConfigService,
          useValue: { get: jest.fn((_k: string, def?: string) => def) },
        },
      ],
    }).compile();

    service = module.get<MailService>(MailService);
  });

  it('should enqueue TourNow activation email with 6-digit code, verify link, 24h notice and retry options', async () => {
    await service.sendActivationEmail('user@example.com', 'Nguyen Van A', '123456');

    expect(mailQueue.add).toHaveBeenCalledTimes(1);
    const [jobName, payload, options] = mailQueue.add.mock.calls[0];
    expect(jobName).toBe('send');
    expect(payload.to).toBe('user@example.com');
    expect(payload.subject).toContain('[TourNow]');
    expect(payload.subject).toContain('Kích hoạt tài khoản');
    expect(payload.html).toContain('TourNow');
    expect(payload.html).toContain(
      'http://localhost:5173/auth/verify?email=user%40example.com&token=123456',
    );
    expect(payload.html).toContain('Nguyen Van A');
    expect(payload.html).toContain('123456');
    expect(payload.html).toContain('24 giờ');
    expect(options).toEqual(
      expect.objectContaining({
        attempts: 3,
        removeOnComplete: true,
      }),
    );
  });

  it('should enqueue reset password, deposit, payment, refund, reminder and overdue emails', async () => {
    const startDate = new Date('2026-12-25T07:00:00Z');
    const deadlineDate = new Date('2026-12-22T07:00:00Z');

    await service.sendResetPasswordEmail('u@example.com', 'User A', '123456');
    await service.sendDepositConfirmedEmail('u@example.com', 'User A', 'BK-01', 1500000, 3500000);
    await service.sendPaymentCompletedEmail('u@example.com', 'User A', 'BK-01', 5000000);
    await service.sendRefundConfirmedEmail('u@example.com', 'User A', 'BK-01', 1200000, 'REF-99');
    await service.sendFinalPaymentReminderEmail(
      'u@example.com',
      'User A',
      'BK-01',
      3500000,
      deadlineDate,
      startDate,
    );
    await service.sendDepositOverdueCancelledEmail('u@example.com', 'User A', 'BK-01', startDate);

    expect(mailQueue.add).toHaveBeenCalledTimes(6);
    expect(mailQueue.add.mock.calls[1][1].html).toContain('BK-01');
    expect(mailQueue.add.mock.calls[2][1].html).toContain('100%');
    expect(mailQueue.add.mock.calls[3][1].html).toContain('REF-99');
  });

  it('should swallow queue errors gracefully without throwing', async () => {
    mailQueue.add.mockRejectedValueOnce(new Error('Redis queue offline'));
    await expect(
      service.sendActivationEmail('u@example.com', 'User A', 'tok'),
    ).resolves.toBeUndefined();
  });
});
