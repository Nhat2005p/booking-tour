import { Injectable } from '@nestjs/common';
import * as ExcelJS from 'exceljs';
import * as PDFDocument from 'pdfkit';
import {
  BookingStatus,
  PassengerType,
  PaymentStatus,
  PaymentType,
} from '../../common/constants/enums';
import { Booking } from '../../database/entities';

export interface RevenueReportExportData {
  summary: {
    grossPaid: number;
    totalRefunded: number;
    netRevenue: number;
    paidTransactionsCount: number;
    refundedTransactionsCount: number;
  };
  byMonth: Array<{
    month: string;
    grossPaid: number;
    totalRefunded: number;
    netRevenue: number;
  }>;
  byCategory: Array<{
    categoryId: number;
    categoryName: string;
    grossPaid: number;
    totalRefunded: number;
    netRevenue: number;
  }>;
}

export interface PassengerManifestExportData {
  schedule: {
    id: number;
    tourId: number;
    tour?: { title?: string; destination?: string; departureLocation?: string };
    startDate: Date | string;
    endDate: Date | string;
    maxParticipants: number;
    bookedCount: number;
  };
  totalPassengers: number;
  passengers: Array<{
    passengerId: number;
    bookingId: number;
    bookingCode: string;
    bookingStatus: BookingStatus;
    bookedBy?: {
      id: number;
      fullName: string;
      email?: string | null;
      phone?: string | null;
    } | null;
    fullName: string;
    dateOfBirth: string | null;
    idNumber: string | null;
    passengerType: PassengerType;
    unitPrice: string | number;
    specialNote: string | null;
  }>;
}

const PASSENGER_TYPE_VI: Record<PassengerType, string> = {
  [PassengerType.ADULT]: 'Người lớn',
  [PassengerType.CHILD]: 'Trẻ em',
  [PassengerType.INFANT]: 'Em bé',
};

const BOOKING_STATUS_VI: Record<BookingStatus, string> = {
  [BookingStatus.PENDING_PAYMENT]: 'Chờ thanh toán',
  [BookingStatus.DEPOSITED]: 'Đã cọc 30%',
  [BookingStatus.PAID]: 'Đã thanh toán đủ',
  [BookingStatus.COMPLETED]: 'Hoàn thành',
  [BookingStatus.CANCELLED]: 'Đã hủy',
  [BookingStatus.EXPIRED]: 'Hết hạn giữ chỗ',
};

const PAYMENT_TYPE_VI: Record<PaymentType, string> = {
  [PaymentType.DEPOSIT]: 'Đặt cọc 30%',
  [PaymentType.FINAL_PAYMENT]: 'Thanh toán 70% còn lại',
  [PaymentType.FULL_PAYMENT]: 'Thanh toán 100%',
  [PaymentType.REFUND]: 'Hoàn tiền',
};

const PAYMENT_STATUS_VI: Record<PaymentStatus, string> = {
  [PaymentStatus.PENDING]: 'Chờ xác nhận',
  [PaymentStatus.PAID]: 'Đã xác nhận',
  [PaymentStatus.FAILED]: 'Từ chối / Thất bại',
  [PaymentStatus.REFUNDED]: 'Đã hoàn tiền',
};

function formatDateVi(value?: Date | string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function formatDateTimeVi(value?: Date | string | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatVnd(value?: string | number | null): string {
  const num = Number(value ?? 0);
  return `${Math.round(num).toLocaleString('vi-VN')} đ`;
}

function resolveFonts(): { regular: string; bold: string } {
  return {
    regular: require.resolve('dejavu-fonts-ttf/ttf/DejaVuSans.ttf'),
    bold: require.resolve('dejavu-fonts-ttf/ttf/DejaVuSans-Bold.ttf'),
  };
}

@Injectable()
export class ExportsService {
  async generatePassengerManifestExcel(data: PassengerManifestExportData): Promise<Buffer> {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'TourNow';
    workbook.created = new Date();

    const sheet = workbook.addWorksheet('Danh sach doan', {
      pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true },
    });

    const tourTitle = data.schedule.tour?.title || `Đợt khởi hành #${data.schedule.id}`;

    // Title block
    sheet.mergeCells('A1:J1');
    const titleCell = sheet.getCell('A1');
    titleCell.value = 'DANH SÁCH ĐOÀN HÀNH KHÁCH & BẢO HIỂM DU LỊCH';
    titleCell.font = { name: 'Arial', size: 15, bold: true, color: { argb: 'FFFFFFFF' } };
    titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F2942' } };
    titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
    sheet.getRow(1).height = 30;

    sheet.mergeCells('A2:J2');
    sheet.getCell('A2').value = `Tour: ${tourTitle}`;
    sheet.getCell('A2').font = { name: 'Arial', size: 11, bold: true };

    sheet.mergeCells('A3:J3');
    sheet.getCell('A3').value =
      `Ngày khởi hành: ${formatDateVi(data.schedule.startDate)} → ${formatDateVi(data.schedule.endDate)}   |   ` +
      `Số chỗ đã đặt: ${data.schedule.bookedCount}/${data.schedule.maxParticipants}   |   ` +
      `Tổng hành khách khai báo: ${data.totalPassengers}`;
    sheet.getCell('A3').font = { name: 'Arial', size: 10, italic: true };

    sheet.addRow([]);

    // Table header
    const headerRow = sheet.addRow([
      'STT',
      'Họ và tên',
      'Loại khách',
      'Ngày sinh',
      'CCCD / Passport',
      'Mã đơn',
      'Trạng thái đơn',
      'Người đặt (Email / SĐT)',
      'Đơn giá (VNĐ)',
      'Ghi chú ăn uống / Dị ứng',
    ]);

    headerRow.height = 24;
    headerRow.eachCell((cell) => {
      cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A5F' } };
      cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
      cell.border = {
        top: { style: 'thin' },
        left: { style: 'thin' },
        bottom: { style: 'thin' },
        right: { style: 'thin' },
      };
    });

    // Data rows
    let totalAmount = 0;
    data.passengers.forEach((p, idx) => {
      const priceNum = Number(p.unitPrice || 0);
      totalAmount += priceNum;
      const bookedByLabel = p.bookedBy
        ? `${p.bookedBy.fullName} (${p.bookedBy.phone || p.bookedBy.email})`
        : '—';

      const row = sheet.addRow([
        idx + 1,
        p.fullName,
        PASSENGER_TYPE_VI[p.passengerType] || p.passengerType,
        formatDateVi(p.dateOfBirth),
        p.idNumber || '—',
        p.bookingCode,
        BOOKING_STATUS_VI[p.bookingStatus] || p.bookingStatus,
        bookedByLabel,
        priceNum,
        p.specialNote || '—',
      ]);

      row.eachCell((cell, colNumber) => {
        cell.font = { name: 'Arial', size: 10 };
        cell.border = {
          top: { style: 'thin', color: { argb: 'FFD9D9D9' } },
          left: { style: 'thin', color: { argb: 'FFD9D9D9' } },
          bottom: { style: 'thin', color: { argb: 'FFD9D9D9' } },
          right: { style: 'thin', color: { argb: 'FFD9D9D9' } },
        };
        if (colNumber === 1 || colNumber === 3 || colNumber === 4 || colNumber === 6) {
          cell.alignment = { horizontal: 'center', vertical: 'middle' };
        } else if (colNumber === 9) {
          cell.numFmt = '#,##0';
          cell.alignment = { horizontal: 'right', vertical: 'middle' };
        } else {
          cell.alignment = { vertical: 'middle', wrapText: true };
        }
      });
    });

    // Summary row
    const summaryRow = sheet.addRow([
      '',
      `Tổng cộng: ${data.passengers.length} hành khách`,
      '',
      '',
      '',
      '',
      '',
      '',
      totalAmount,
      '',
    ]);
    summaryRow.font = { name: 'Arial', size: 10, bold: true };
    summaryRow.getCell(9).numFmt = '#,##0';
    summaryRow.getCell(9).alignment = { horizontal: 'right' };

    sheet.columns = [
      { width: 6 },
      { width: 24 },
      { width: 13 },
      { width: 13 },
      { width: 18 },
      { width: 18 },
      { width: 18 },
      { width: 30 },
      { width: 16 },
      { width: 28 },
    ];

    const arrayBuffer = await workbook.xlsx.writeBuffer();
    return Buffer.from(arrayBuffer);
  }

  async generatePassengerManifestPdf(data: PassengerManifestExportData): Promise<Buffer> {
    const fonts = resolveFonts();

    return new Promise<Buffer>((resolve, reject) => {
      const doc = new PDFDocument({
        size: 'A4',
        layout: 'landscape',
        margin: 36,
      });
      const chunks: Buffer[] = [];
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      doc.registerFont('Regular', fonts.regular);
      doc.registerFont('Bold', fonts.bold);

      const tourTitle = data.schedule.tour?.title || `Đợt khởi hành #${data.schedule.id}`;

      // Header
      doc.fillColor('#0F2942').font('Bold').fontSize(16).text('DANH SÁCH ĐOÀN HÀNH KHÁCH', {
        align: 'center',
      });
      doc.moveDown(0.3);
      doc.fillColor('#334155').font('Bold').fontSize(11).text(tourTitle, { align: 'center' });
      doc.moveDown(0.2);
      doc
        .font('Regular')
        .fontSize(9.5)
        .text(
          `Khởi hành: ${formatDateVi(data.schedule.startDate)} → ${formatDateVi(data.schedule.endDate)}   |   ` +
            `Đã đặt: ${data.schedule.bookedCount}/${data.schedule.maxParticipants} chỗ   |   ` +
            `Tổng hành khách: ${data.totalPassengers}   |   Xuất lúc: ${formatDateTimeVi(new Date())}`,
          { align: 'center' },
        );
      doc.moveDown(1);

      // Table columns (total usable width on A4 landscape with 36 margin = 841.89 - 72 = 769)
      const cols = [
        { label: '#', x: 36, w: 28 },
        { label: 'Họ và tên', x: 64, w: 145 },
        { label: 'Loại', x: 209, w: 68 },
        { label: 'Ngày sinh', x: 277, w: 72 },
        { label: 'CCCD / Passport', x: 349, w: 100 },
        { label: 'Mã đơn', x: 449, w: 105 },
        { label: 'Trạng thái', x: 554, w: 92 },
        { label: 'Ghi chú', x: 646, w: 159 },
      ];

      const drawHeader = (y: number) => {
        doc.rect(36, y, 769, 22).fill('#0F2942');
        doc.fillColor('#FFFFFF').font('Bold').fontSize(8.5);
        for (const c of cols) {
          doc.text(c.label, c.x + 4, y + 6, { width: c.w - 8, ellipsis: true });
        }
        return y + 24;
      };

      let y = drawHeader(doc.y);

      if (data.passengers.length === 0) {
        doc
          .fillColor('#475569')
          .font('Regular')
          .fontSize(10)
          .text('Chưa có hành khách nào được khai báo chi tiết cho đợt khởi hành này.', 40, y + 8);
      } else {
        data.passengers.forEach((p, idx) => {
          if (y > 530) {
            doc.addPage({ size: 'A4', layout: 'landscape', margin: 36 });
            y = drawHeader(36);
          }
          if (idx % 2 === 1) {
            doc.rect(36, y - 2, 769, 20).fill('#F8FAFC');
          }
          doc.fillColor('#0F172A').font('Regular').fontSize(8.5);
          const rowValues = [
            String(idx + 1),
            p.fullName,
            PASSENGER_TYPE_VI[p.passengerType] || p.passengerType,
            formatDateVi(p.dateOfBirth),
            p.idNumber || '—',
            p.bookingCode,
            BOOKING_STATUS_VI[p.bookingStatus] || p.bookingStatus,
            p.specialNote || '—',
          ];
          cols.forEach((c, cIdx) => {
            doc.text(rowValues[cIdx], c.x + 4, y + 3, {
              width: c.w - 8,
              height: 16,
              ellipsis: true,
            });
          });
          doc
            .moveTo(36, y + 18)
            .lineTo(805, y + 18)
            .strokeColor('#E2E8F0')
            .lineWidth(0.5)
            .stroke();
          y += 20;
        });
      }

      doc.end();
    });
  }

  async generateBookingInvoicePdf(booking: Booking): Promise<Buffer> {
    const fonts = resolveFonts();

    return new Promise<Buffer>((resolve, reject) => {
      const doc = new PDFDocument({ size: 'A4', margin: 44 });
      const chunks: Buffer[] = [];
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      doc.registerFont('Regular', fonts.regular);
      doc.registerFont('Bold', fonts.bold);

      // Header Banner
      doc.rect(44, 40, 507, 64).fill('#0F2942');
      doc.fillColor('#FFFFFF').font('Bold').fontSize(17).text('HÓA ĐƠN ĐẶT TOUR DU LỊCH', 60, 54);
      doc
        .font('Regular')
        .fontSize(9.5)
        .text('TourNow — Xác nhận đặt chỗ & thanh toán điện tử', 60, 78);

      doc
        .font('Bold')
        .fontSize(10)
        .text(`Mã đơn: ${booking.bookingCode}`, 360, 56, { width: 175, align: 'right' });
      doc
        .font('Regular')
        .fontSize(9)
        .text(`Ngày tạo: ${formatDateTimeVi(booking.createdAt)}`, 360, 74, {
          width: 175,
          align: 'right',
        });

      doc.y = 122;

      // Customer & Tour Info
      doc
        .fillColor('#0F2942')
        .font('Bold')
        .fontSize(11)
        .text('1. THÔNG TIN KHÁCH HÀNG & CHUYẾN ĐI');
      doc.moveDown(0.4);

      const tourTitle = booking.tourSchedule?.tour?.title || `Đợt #${booking.tourScheduleId}`;
      const infoLines = [
        ['Khách hàng:', `${booking.user?.fullName || '—'} (${booking.user?.email || '—'})`],
        ['Số điện thoại:', booking.user?.phone || '—'],
        ['Tour du lịch:', tourTitle],
        [
          'Thời gian đi:',
          `${formatDateVi(booking.tourSchedule?.startDate)} → ${formatDateVi(booking.tourSchedule?.endDate)}`,
        ],
        ['Số lượng khách:', `${booking.numPeople} hành khách`],
        ['Trạng thái đơn:', BOOKING_STATUS_VI[booking.status] || booking.status],
      ];

      infoLines.forEach(([label, val]) => {
        const curY = doc.y;
        doc.fillColor('#475569').font('Bold').fontSize(9.5).text(label, 44, curY, { width: 120 });
        doc.fillColor('#0F172A').font('Regular').fontSize(9.5).text(val, 168, curY, { width: 380 });
        doc.moveDown(0.35);
      });

      doc.moveDown(0.5);

      // Passenger list if available
      if (booking.passengers && booking.passengers.length > 0) {
        doc
          .fillColor('#0F2942')
          .font('Bold')
          .fontSize(11)
          .text(`2. DANH SÁCH HÀNH KHÁCH ĐI CÙNG (${booking.passengers.length})`);
        doc.moveDown(0.4);

        const pCols = [
          { label: '#', x: 44, w: 26 },
          { label: 'Họ tên', x: 70, w: 145 },
          { label: 'Loại', x: 215, w: 70 },
          { label: 'Ngày sinh', x: 285, w: 72 },
          { label: 'CCCD/Passport', x: 357, w: 96 },
          { label: 'Đơn giá', x: 453, w: 98 },
        ];

        const headerY = doc.y;
        doc.rect(44, headerY, 507, 20).fill('#E2E8F0');
        doc.fillColor('#0F2942').font('Bold').fontSize(8.5);
        pCols.forEach((c) => {
          doc.text(c.label, c.x + 3, headerY + 5, { width: c.w - 6 });
        });

        let py = headerY + 23;
        booking.passengers.forEach((p, i) => {
          if (py > 730) {
            doc.addPage();
            py = 44;
          }
          doc.fillColor('#0F172A').font('Regular').fontSize(8.5);
          const vals = [
            String(i + 1),
            p.fullName,
            PASSENGER_TYPE_VI[p.passengerType] || p.passengerType,
            formatDateVi(p.dateOfBirth),
            p.idNumber || '—',
            formatVnd(p.unitPrice),
          ];
          pCols.forEach((c, idx) => {
            doc.text(vals[idx], c.x + 3, py, { width: c.w - 6, ellipsis: true });
          });
          py += 18;
        });

        doc.y = py + 8;
      }

      // Financial Summary
      const sectionNum = booking.passengers && booking.passengers.length > 0 ? '3' : '2';
      doc.fillColor('#0F2942').font('Bold').fontSize(11).text(`${sectionNum}. CHI TIẾT THANH TOÁN`);
      doc.moveDown(0.4);

      const remaining = Math.max(0, Number(booking.totalAmount) - Number(booking.paidAmount));
      const summaryItems: Array<[string, string, boolean?]> = [
        ['Giảm giá Voucher:', `- ${formatVnd(booking.discountAmount)}`],
        ['Tổng giá trị đơn hàng:', formatVnd(booking.totalAmount), true],
        ['Số tiền đặt cọc (30%):', formatVnd(booking.depositAmount)],
        ['Đã thanh toán:', formatVnd(booking.paidAmount), true],
        ['Còn phải thanh toán:', formatVnd(remaining), true],
      ];

      summaryItems.forEach(([label, val, bold]) => {
        const curY = doc.y;
        doc
          .fillColor('#334155')
          .font(bold ? 'Bold' : 'Regular')
          .fontSize(9.5)
          .text(label, 44, curY, { width: 260 });
        doc
          .fillColor(bold ? '#0F2942' : '#0F172A')
          .font(bold ? 'Bold' : 'Regular')
          .fontSize(9.5)
          .text(val, 310, curY, { width: 241, align: 'right' });
        doc.moveDown(0.35);
      });

      // Payment history
      if (booking.payments && booking.payments.length > 0) {
        doc.moveDown(0.6);
        doc
          .fillColor('#0F2942')
          .font('Bold')
          .fontSize(10.5)
          .text(`Lịch sử giao dịch (${booking.payments.length})`);
        doc.moveDown(0.3);

        booking.payments.forEach((pay) => {
          if (doc.y > 740) doc.addPage();
          doc
            .fillColor('#0F172A')
            .font('Regular')
            .fontSize(8.5)
            .text(
              `• ${pay.paymentCode} | ${PAYMENT_TYPE_VI[pay.paymentType] || pay.paymentType} | ` +
                `${formatVnd(pay.amount)} | ${PAYMENT_STATUS_VI[pay.status] || pay.status} | ` +
                `${formatDateTimeVi(pay.paidAt || pay.createdAt)}`,
            );
          doc.moveDown(0.2);
        });
      }

      // Footer
      doc.moveDown(1.2);
      doc
        .fillColor('#64748B')
        .font('Regular')
        .fontSize(8.5)
        .text(
          'Hóa đơn điện tử được tạo tự động từ hệ thống TourNow. ' +
            'Quý khách vui lòng mang theo CCCD/Passport bản gốc khi tham gia chuyến đi.',
          { align: 'center' },
        );

      doc.end();
    });
  }

  async generateRevenueReportExcel(
    data: RevenueReportExportData,
    filters?: { year?: number; fromDate?: string; toDate?: string },
  ): Promise<Buffer> {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'TourNow';
    workbook.created = new Date();

    const filterParts: string[] = [];
    if (filters?.year) filterParts.push(`Năm: ${filters.year}`);
    if (filters?.fromDate) filterParts.push(`Từ ngày: ${filters.fromDate}`);
    if (filters?.toDate) filterParts.push(`Đến ngày: ${filters.toDate}`);
    const filterLabel = filterParts.length > 0 ? filterParts.join(' | ') : 'Toàn thời gian';

    // Sheet 1: Summary + Monthly breakdown
    const monthSheet = workbook.addWorksheet('Doanh thu theo thang', {
      pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true },
    });

    monthSheet.mergeCells('A1:D1');
    const titleCell = monthSheet.getCell('A1');
    titleCell.value = 'BÁO CÁO DOANH THU THỰC THU (TOURNOW)';
    titleCell.font = { name: 'Arial', size: 15, bold: true, color: { argb: 'FFFFFFFF' } };
    titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F2942' } };
    titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
    monthSheet.getRow(1).height = 30;

    monthSheet.mergeCells('A2:D2');
    monthSheet.getCell('A2').value =
      `Phạm vi lọc: ${filterLabel}   |   Xuất lúc: ${formatDateTimeVi(new Date())}`;
    monthSheet.getCell('A2').font = { name: 'Arial', size: 10, italic: true };

    monthSheet.addRow([]);

    const summaryRows: Array<[string, number]> = [
      ['Tổng thu (PAID)', data.summary.grossPaid],
      ['Tổng hoàn tiền (REFUNDED)', data.summary.totalRefunded],
      ['Doanh thu thực thu (NET)', data.summary.netRevenue],
      ['Số giao dịch đã thu (PAID)', data.summary.paidTransactionsCount],
      ['Số giao dịch hoàn tiền (REFUNDED)', data.summary.refundedTransactionsCount],
    ];
    summaryRows.forEach(([label, value], idx) => {
      const row = monthSheet.addRow([label, value]);
      row.getCell(1).font = { name: 'Arial', size: 10, bold: idx === 2 };
      row.getCell(2).font = { name: 'Arial', size: 10, bold: idx === 2 };
      row.getCell(2).numFmt = '#,##0';
      row.getCell(2).alignment = { horizontal: 'right' };
    });

    monthSheet.addRow([]);

    const monthHeader = monthSheet.addRow([
      'Tháng (YYYY-MM)',
      'Tổng thu PAID (VNĐ)',
      'Tổng hoàn REFUNDED (VNĐ)',
      'Doanh thu thực thu (VNĐ)',
    ]);
    monthHeader.height = 24;
    monthHeader.eachCell((cell) => {
      cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A5F' } };
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
    });

    data.byMonth.forEach((m) => {
      const row = monthSheet.addRow([m.month, m.grossPaid, m.totalRefunded, m.netRevenue]);
      row.getCell(1).alignment = { horizontal: 'center' };
      [2, 3, 4].forEach((col) => {
        row.getCell(col).numFmt = '#,##0';
        row.getCell(col).alignment = { horizontal: 'right' };
      });
    });

    monthSheet.columns = [{ width: 32 }, { width: 24 }, { width: 26 }, { width: 26 }];

    // Sheet 2: Category breakdown
    const catSheet = workbook.addWorksheet('Doanh thu theo danh muc', {
      pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true },
    });

    catSheet.mergeCells('A1:E1');
    const catTitle = catSheet.getCell('A1');
    catTitle.value = 'DOANH THU THỰC THU THEO DANH MỤC TOUR';
    catTitle.font = { name: 'Arial', size: 14, bold: true, color: { argb: 'FFFFFFFF' } };
    catTitle.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F2942' } };
    catTitle.alignment = { horizontal: 'center', vertical: 'middle' };
    catSheet.getRow(1).height = 28;

    catSheet.addRow([]);

    const catHeader = catSheet.addRow([
      'STT',
      'Danh mục Tour',
      'Tổng thu PAID (VNĐ)',
      'Tổng hoàn REFUNDED (VNĐ)',
      'Doanh thu thực thu (VNĐ)',
    ]);
    catHeader.height = 24;
    catHeader.eachCell((cell) => {
      cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A5F' } };
      cell.alignment = { horizontal: 'center', vertical: 'middle' };
    });

    data.byCategory.forEach((c, idx) => {
      const row = catSheet.addRow([
        idx + 1,
        c.categoryName,
        c.grossPaid,
        c.totalRefunded,
        c.netRevenue,
      ]);
      row.getCell(1).alignment = { horizontal: 'center' };
      [3, 4, 5].forEach((col) => {
        row.getCell(col).numFmt = '#,##0';
        row.getCell(col).alignment = { horizontal: 'right' };
      });
    });

    catSheet.columns = [{ width: 8 }, { width: 32 }, { width: 24 }, { width: 26 }, { width: 26 }];

    const arrayBuffer = await workbook.xlsx.writeBuffer();
    return Buffer.from(arrayBuffer);
  }
}
