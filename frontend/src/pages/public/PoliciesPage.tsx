import {
  ChevronDown,
  ChevronUp,
  Clock,
  CreditCard,
  FileText,
  Headphones,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';

const FAQ_ITEMS = [
  {
    q: 'Sau khi đặt tour, tôi có bao lâu để thanh toán?',
    a: 'Đơn đặt tour được giữ chỗ tự động trong vòng 24 giờ kể từ lúc tạo đơn. Bạn có thể thanh toán trực tuyến hoặc chuyển khoản ngân hàng trong thời gian này để xác nhận giữ chỗ chính thức.',
  },
  {
    q: 'Nếu chọn đặt cọc 30%, khi nào tôi cần đóng nốt 70% còn lại?',
    a: 'Phần 70% còn lại cần được hoàn tất trước ngày khởi hành tối thiểu 3 ngày. TourNow sẽ gửi email nhắc hạn trước thời điểm này để bạn chủ động sắp xếp.',
  },
  {
    q: 'Giá vé trẻ em và em bé được áp dụng như thế nào?',
    a: 'Người lớn (từ 12 tuổi) áp dụng 100% giá vé đợt khởi hành; trẻ em (2 – 11 tuổi) áp dụng mức giá ưu đãi riêng theo từng đợt (mặc định 70%); em bé dưới 2 tuổi thường được miễn phí hoặc phụ thu nhẹ tùy lịch khởi hành.',
  },
  {
    q: 'Tôi muốn hủy tour thì nhận tiền hoàn trong bao lâu?',
    a: 'Khi hủy đơn trực tiếp trong mục "Đơn đặt tour của tôi", hệ thống sẽ tính tự động số tiền hoàn theo mốc ngày trước khởi hành. Bộ phận kế toán TourNow sẽ chuyển khoản hoàn tiền trong vòng 3 – 5 ngày làm việc và gửi email kèm mã giao dịch xác nhận.',
  },
  {
    q: 'Thông tin CCCD/Hộ chiếu của hành khách được sử dụng vào mục đích gì?',
    a: 'Thông tin hành khách chỉ được dùng để xuất danh sách đoàn cho hướng dẫn viên, mua bảo hiểm du lịch trọn gói và làm thủ tục lưu trú/vé tham quan theo quy định.',
  },
];

export const PoliciesPage: React.FC = () => {
  const location = useLocation();
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    if (location.hash) {
      const targetId = location.hash.replace('#', '');
      const el = document.getElementById(targetId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [location.hash, location.pathname]);

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="mx-auto max-w-[1040px] px-6 py-10">
      {/* Header Card */}
      <div className="rounded-lg border border-border bg-white p-8">
        <p className="text-xs font-semibold uppercase tracking-wide text-teal-800">
          Trung tâm thông tin TourNow
        </p>
        <h1 className="mt-2 font-heading text-3xl font-bold text-navy-900">
          Chính sách & Hỗ trợ khách hàng
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-body">
          Mọi quy định về đặt chỗ, thanh toán, hoàn hủy và hỗ trợ hành khách đều được công khai rõ
          ràng để bạn yên tâm lên kế hoạch cho từng chuyến đi.
        </p>

        <div className="mt-6 flex flex-wrap gap-2.5">
          {[
            { id: 'deposit', label: 'Đặt cọc & Thanh toán' },
            { id: 'cancellation', label: 'Hủy tour & Hoàn tiền' },
            { id: 'support', label: 'Hỗ trợ & Liên hệ' },
            { id: 'terms', label: 'Điều khoản & Bảo mật' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => scrollToSection(item.id)}
              className="rounded-full border border-border bg-ivory px-4 py-2 text-sm font-medium text-navy-900 transition-colors hover:bg-navy-100"
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-8 space-y-8">
        {/* Section 1: Deposit & Payment */}
        <section id="deposit" className="card-base scroll-mt-24 p-6 md:p-8">
          <div className="flex items-center gap-2.5">
            <CreditCard className="h-5 w-5 text-teal-800" />
            <h2 className="font-heading text-xl font-semibold text-navy-900">
              1. Chính sách đặt cọc & Thanh toán
            </h2>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="rounded-md border border-border bg-ivory p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">Bước 1</p>
              <p className="mt-1 font-heading text-base font-semibold text-navy-900">
                Giữ chỗ trong 24 giờ
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-body">
                Ngay sau khi tạo đơn, số chỗ của bạn được giữ trong 24 giờ để thuận tiện thanh toán.
              </p>
            </div>
            <div className="rounded-md border border-border bg-ivory p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">Bước 2</p>
              <p className="mt-1 font-heading text-base font-semibold text-navy-900">
                Đặt cọc 30% hoặc trả đủ 100%
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-body">
                Linh hoạt chọn thanh toán trước 30% giá trị đơn hoặc hoàn tất toàn bộ 100% trong một
                lần.
              </p>
            </div>
            <div className="rounded-md border border-border bg-ivory p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">Bước 3</p>
              <p className="mt-1 font-heading text-base font-semibold text-navy-900">
                Hoàn tất trước 3 ngày khởi hành
              </p>
              <p className="mt-1.5 text-sm leading-relaxed text-body">
                Với đơn đặt cọc, phần 70% còn lại cần thanh toán trước ngày khởi hành ít nhất 3 ngày.
              </p>
            </div>
          </div>

          <div className="mt-5 rounded-md border border-border bg-white p-4 text-sm leading-relaxed text-body">
            <p className="font-semibold text-navy-900">Phương thức thanh toán hỗ trợ:</p>
            <ul className="mt-2 space-y-1.5">
              <li>• Chuyển khoản ngân hàng nhanh qua mã VietQR tự động điền số tiền và mã đơn.</li>
              <li>• Thanh toán trực tuyến qua VNPay / MoMo xác nhận tức thì.</li>
              <li>• Thanh toán tiền mặt trực tiếp tại văn phòng TourNow.</li>
            </ul>
          </div>
        </section>

        {/* Section 2: Cancellation & Refund */}
        <section id="cancellation" className="card-base scroll-mt-24 p-6 md:p-8">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-teal-800" />
            <h2 className="font-heading text-xl font-semibold text-navy-900">
              2. Chính sách hủy tour & Hoàn tiền
            </h2>
          </div>
          <p className="mt-2 text-sm text-body">
            Mức hoàn tiền được tính trên tổng số tiền quý khách đã thanh toán, căn cứ vào thời điểm
            gửi yêu cầu hủy so với ngày khởi hành:
          </p>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-md border border-border bg-teal-100 p-5">
              <p className="text-xs font-medium text-teal-800">Hủy trước ≥ 7 ngày</p>
              <p className="tabular mt-1 font-heading text-2xl font-bold text-teal-800">Hoàn 80%</p>
              <p className="mt-1.5 text-xs leading-relaxed text-teal-800">
                Áp dụng cho cả đơn đã cọc và đơn đã thanh toán đủ.
              </p>
            </div>
            <div className="rounded-md border border-border bg-gold-100 p-5">
              <p className="text-xs font-medium text-gold-700">Hủy trước 3 – 6 ngày</p>
              <p className="tabular mt-1 font-heading text-2xl font-bold text-gold-700">Hoàn 50%</p>
              <p className="mt-1.5 text-xs leading-relaxed text-gold-700">
                Phí giữ dịch vụ lưu trú, vận chuyển và vé tham quan đã đặt trước.
              </p>
            </div>
            <div className="rounded-md border border-border bg-stone-100 p-5">
              <p className="text-xs font-medium text-stone-800">Hủy dưới 3 ngày</p>
              <p className="tabular mt-1 font-heading text-2xl font-bold text-stone-800">Hoàn 0%</p>
              <p className="mt-1.5 text-xs leading-relaxed text-stone-800">
                Không hỗ trợ hoàn tiền sau thời hạn chốt đoàn hoặc khi tour đã khởi hành.
              </p>
            </div>
          </div>

          <p className="mt-4 text-xs leading-relaxed text-body">
            Lưu ý: Đơn ở trạng thái chờ thanh toán (chưa phát sinh giao dịch) có thể hủy miễn phí bất
            kỳ lúc nào trước giờ khởi hành.
          </p>
        </section>

        {/* Section 3: Support & FAQ */}
        <section id="support" className="card-base scroll-mt-24 p-6 md:p-8">
          <div className="flex items-center gap-2.5">
            <Headphones className="h-5 w-5 text-teal-800" />
            <h2 className="font-heading text-xl font-semibold text-navy-900">
              3. Hỗ trợ khách hàng & Câu hỏi thường gặp
            </h2>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-md border border-border bg-ivory p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-navy-900">
                <Phone className="h-4 w-4 text-teal-800" />
                Tổng đài tư vấn
              </div>
              <p className="tabular mt-2 font-heading text-lg font-bold text-navy-900">1900 6868</p>
              <p className="mt-1 flex items-center gap-1.5 text-xs text-body">
                <Clock className="h-3.5 w-3.5" />
                08:00 – 21:00 (Thứ 2 – Chủ Nhật)
              </p>
            </div>

            <div className="rounded-md border border-border bg-ivory p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-navy-900">
                <Mail className="h-4 w-4 text-teal-800" />
                Email hỗ trợ
              </div>
              <p className="mt-2 font-heading text-base font-semibold text-navy-900">
                hotro@tournow.vn
              </p>
              <p className="mt-1 text-xs text-body">Phản hồi trong vòng 2 giờ làm việc.</p>
            </div>

            <div className="rounded-md border border-border bg-ivory p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-navy-900">
                <MapPin className="h-4 w-4 text-teal-800" />
                Văn phòng giao dịch
              </div>
              <p className="mt-2 text-sm font-medium text-navy-900">
                128 Nguyễn Huệ, Quận 1, TP. Hồ Chí Minh
              </p>
              <p className="mt-1 text-xs text-body">Tiếp nhận tư vấn đoàn riêng & thanh toán trực tiếp.</p>
            </div>
          </div>

          <div className="mt-6 space-y-2.5">
            <h3 className="font-heading text-base font-semibold text-navy-900">
              Câu hỏi thường gặp
            </h3>
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={idx} className="overflow-hidden rounded-md border border-border bg-white">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 px-4 py-3.5 text-left text-sm font-semibold text-navy-900 hover:bg-ivory"
                  >
                    <span>{item.q}</span>
                    {isOpen ? (
                      <ChevronUp className="h-4 w-4 shrink-0 text-navy-900" />
                    ) : (
                      <ChevronDown className="h-4 w-4 shrink-0 text-navy-900" />
                    )}
                  </button>
                  {isOpen && (
                    <div className="border-t border-border bg-ivory px-4 py-3.5 text-sm leading-relaxed text-body">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Section 4: Terms & Privacy */}
        <section id="terms" className="card-base scroll-mt-24 p-6 md:p-8">
          <div className="flex items-center gap-2.5">
            <FileText className="h-5 w-5 text-teal-800" />
            <h2 className="font-heading text-xl font-semibold text-navy-900">
              4. Điều khoản sử dụng & Bảo mật thông tin
            </h2>
          </div>
          <div className="mt-4 space-y-3 text-sm leading-relaxed text-body">
            <p>
              • Hành khách vui lòng cung cấp chính xác họ tên, ngày sinh và số CCCD/Hộ chiếu để đảm
              bảo quyền lợi bảo hiểm du lịch và thủ tục lưu trú trong suốt hành trình.
            </p>
            <p>
              • Giá tour được cố định tại thời điểm tạo đơn thành công. Mã ưu đãi (voucher) áp dụng
              theo đúng điều kiện giá trị đơn tối thiểu và thời gian hiệu lực công bố.
            </p>
            <p>
              • TourNow cam kết bảo mật tuyệt đối dữ liệu cá nhân và lịch sử giao dịch của khách
              hàng, không chia sẻ cho bên thứ ba ngoài phạm vi thực hiện dịch vụ chuyến đi.
            </p>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-6">
            <p className="text-sm text-body">Sẵn sàng chọn chuyến đi tiếp theo cùng TourNow?</p>
            <Link to="/tours" className="btn-cta">
              Khám phá Tour ngay
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
};

