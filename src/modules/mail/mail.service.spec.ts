import { getQueueToken } from '@nestjs/bull';
import { Test, TestingModule } from '@nestjs/testing';
import { MailService } from './mail.service';

describe('MailService (N02)', () => {
  let service: MailService;
  const mockQueue = { add: jest.fn().mockResolvedValue({ id: 'job-1' }) };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [MailService, { provide: getQueueToken('mail'), useValue: mockQueue }],
    }).compile();

    service = module.get<MailService>(MailService);
    jest.clearAllMocks();
  });

  it('should enqueue deposit confirmation email with retry options', async () => {
    await service.sendDepositConfirmedEmail('a@test.com', 'User A', 'BK-1', 300000, 700000);

    expect(mockQueue.add).toHaveBeenCalledWith(
      'send-email',
      expect.objectContaining({
        to: 'a@test.com',
        subject: expect.stringContaining('BK-1'),
      }),
      expect.objectContaining({ attempts: 3 }),
    );
  });

  it('should enqueue payment completed email', async () => {
    await service.sendPaymentCompletedEmail('a@test.com', 'User A', 'BK-1', 1000000);
    expect(mockQueue.add).toHaveBeenCalledTimes(1);
  });

  it('should enqueue refund confirmation email', async () => {
    await service.sendRefundConfirmedEmail('a@test.com', 'User A', 'BK-1', 240000, 'REF-123');
    expect(mockQueue.add).toHaveBeenCalledTimes(1);
  });
});
