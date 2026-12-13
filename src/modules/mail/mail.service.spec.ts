import { getQueueToken } from '@nestjs/bull';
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
      ],
    }).compile();

    service = module.get<MailService>(MailService);
  });

  it('should enqueue activation email with 24h notice and retry options', async () => {
    await service.sendActivationEmail('user@example.com', 'Nguyen Van A', 'token-123');

    expect(mailQueue.add).toHaveBeenCalledTimes(1);
    const [jobName, payload, options] = mailQueue.add.mock.calls[0];
    expect(jobName).toBe('send');
    expect(payload.to).toBe('user@example.com');
    expect(payload.subject).toContain('Kích hoạt tài khoản');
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
});
