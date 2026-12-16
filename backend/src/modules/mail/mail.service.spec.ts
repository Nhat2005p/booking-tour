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

  it('should enqueue TourNow activation email with 1-tap link, 24h notice and retry options', async () => {
    await service.sendActivationEmail('user@example.com', 'Nguyen Van A', 'token-123');

    expect(mailQueue.add).toHaveBeenCalledTimes(1);
    const [jobName, payload, options] = mailQueue.add.mock.calls[0];
    expect(jobName).toBe('send');
    expect(payload.to).toBe('user@example.com');
    expect(payload.subject).toContain('[TourNow]');
    expect(payload.subject).toContain('Kích hoạt tài khoản');
    expect(payload.html).toContain('TourNow');
    expect(payload.html).toContain('http://localhost:5173/auth?tab=activate&token=token-123');
    expect(payload.html).toContain('Nguyen Van A');
    expect(payload.html).toContain('token-123');
    expect(payload.html).toContain('24 giờ');
    expect(options).toEqual(
      expect.objectContaining({
        attempts: 3,
        removeOnComplete: true,
      }),
    );
  });

  it('should enqueue TourNow deposit, payment completed, and refund emails', async () => {
    await service.sendDepositConfirmedEmail('a@test.com', 'Khách A', 'BK-01', 1500000, 3500000);
    await service.sendPaymentCompletedEmail('a@test.com', 'Khách A', 'BK-01', 5000000);
    await service.sendRefundConfirmedEmail('a@test.com', 'Khách A', 'BK-01', 4000000, 'REF-99');

    expect(mailQueue.add).toHaveBeenCalledTimes(3);
    expect(mailQueue.add.mock.calls[0][1].html).toContain('BK-01');
    expect(mailQueue.add.mock.calls[1][1].html).toContain('100%');
    expect(mailQueue.add.mock.calls[2][1].html).toContain('REF-99');
  });
});
