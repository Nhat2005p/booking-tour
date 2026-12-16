import {
  BookingStatus,
  PassengerType,
  PaymentOption,
  PaymentStatus,
  PaymentType,
} from '../../common/constants/enums';
import { Booking } from '../../database/entities';
import { ExportsService } from './exports.service';

describe('ExportsService', () => {
  let service: ExportsService;

  beforeEach(() => {
    service = new ExportsService();
  });

  it('should generate a valid XLSX buffer for passenger manifest', async () => {
    const buffer = await service.generatePassengerManifestExcel({
      schedule: {
        id: 1,
        tourId: 1,
        tour: { title: 'Khám phá Phú Quốc 3N2Đ' },
        startDate: '2026-12-25T07:00:00.000Z',
        endDate: '2026-12-28T18:00:00.000Z',
        maxParticipants: 20,
        bookedCount: 2,
      },
      totalPassengers: 2,
      passengers: [
        {
          passengerId: 1,
          bookingId: 10,
          bookingCode: 'BK-20261215-001',
          bookingStatus: BookingStatus.DEPOSITED,
          bookedBy: { id: 2, fullName: 'Nguyễn Văn A', email: 'a@test.com', phone: '0901234567' },
          fullName: 'Nguyễn Văn A',
          dateOfBirth: '1995-05-10',
          idNumber: '079095001234',
          passengerType: PassengerType.ADULT,
          unitPrice: '4500000.00',
          specialNote: 'Ăn chay',
        },
      ],
    });

    expect(Buffer.isBuffer(buffer)).toBe(true);
    expect(buffer.length).toBeGreaterThan(1000);
    // ZIP/XLSX magic header PK
    expect(buffer.subarray(0, 2).toString('utf8')).toBe('PK');
  });

  it('should generate a valid PDF buffer for passenger manifest with Vietnamese text', async () => {
    const buffer = await service.generatePassengerManifestPdf({
      schedule: {
        id: 1,
        tourId: 1,
        tour: { title: 'Chinh phục Sapa & Đỉnh Fansipan 3N2Đ' },
        startDate: '2026-12-25T07:00:00.000Z',
        endDate: '2026-12-28T18:00:00.000Z',
        maxParticipants: 20,
        bookedCount: 1,
      },
      totalPassengers: 1,
      passengers: [
        {
          passengerId: 1,
          bookingId: 10,
          bookingCode: 'BK-20261215-002',
          bookingStatus: BookingStatus.PAID,
          fullName: 'Trần Thị Bích Ngọc',
          dateOfBirth: '2016-08-20',
          idNumber: null,
          passengerType: PassengerType.CHILD,
          unitPrice: '3150000.00',
          specialNote: 'Dị ứng hải sản',
        },
      ],
    });

    expect(Buffer.isBuffer(buffer)).toBe(true);
    expect(buffer.subarray(0, 4).toString('utf8')).toBe('%PDF');
  });

  it('should generate a valid PDF invoice buffer for a booking', async () => {
    const booking = {
      id: 10,
      bookingCode: 'BK-20261215-003',
      tourScheduleId: 1,
      numPeople: 2,
      unitPrice: '4500000.00',
      discountAmount: '450000.00',
      totalAmount: '7200000.00',
      depositAmount: '2160000.00',
      paidAmount: '2160000.00',
      paymentOption: PaymentOption.DEPOSIT,
      status: BookingStatus.DEPOSITED,
      createdAt: new Date('2026-12-15T10:00:00.000Z'),
      user: { fullName: 'Phạm Minh Nhật', email: 'nhat@test.com', phone: '0909999888' },
      tourSchedule: {
        startDate: new Date('2026-12-25T07:00:00.000Z'),
        endDate: new Date('2026-12-28T18:00:00.000Z'),
        tour: { title: 'Khám phá Phú Quốc 3N2Đ' },
      },
      passengers: [
        {
          id: 1,
          fullName: 'Phạm Minh Nhật',
          passengerType: PassengerType.ADULT,
          dateOfBirth: '2005-11-24',
          idNumber: '048205001234',
          unitPrice: '4500000.00',
          specialNote: null,
        },
      ],
      payments: [
        {
          id: 1,
          paymentCode: 'PAY-001',
          paymentType: PaymentType.DEPOSIT,
          amount: '2160000.00',
          status: PaymentStatus.PAID,
          paidAt: new Date('2026-12-15T10:15:00.000Z'),
          createdAt: new Date('2026-12-15T10:05:00.000Z'),
        },
      ],
    } as unknown as Booking;

    const buffer = await service.generateBookingInvoicePdf(booking);
    expect(Buffer.isBuffer(buffer)).toBe(true);
    expect(buffer.subarray(0, 4).toString('utf8')).toBe('%PDF');
  });

  it('should generate a valid XLSX buffer for revenue analytics report', async () => {
    const buffer = await service.generateRevenueReportExcel(
      {
        summary: {
          grossPaid: 25000000,
          totalRefunded: 3000000,
          netRevenue: 22000000,
          paidTransactionsCount: 8,
          refundedTransactionsCount: 1,
        },
        byMonth: [
          { month: '2026-11', grossPaid: 10000000, totalRefunded: 0, netRevenue: 10000000 },
          { month: '2026-12', grossPaid: 15000000, totalRefunded: 3000000, netRevenue: 12000000 },
        ],
        byCategory: [
          {
            categoryId: 1,
            categoryName: 'Tour Biển Đảo',
            grossPaid: 15000000,
            totalRefunded: 3000000,
            netRevenue: 12000000,
          },
        ],
      },
      { year: 2026 },
    );

    expect(Buffer.isBuffer(buffer)).toBe(true);
    expect(buffer.length).toBeGreaterThan(1000);
    expect(buffer.subarray(0, 2).toString('utf8')).toBe('PK');
  });
});
