export interface TourNowEmailLayoutOptions {
  title: string;
  badge?: string;
  badgeColor?: string;
  badgeBg?: string;
  bodyHtml: string;
  footerNote?: string;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function renderInfoRow(label: string, value: string, highlightColor?: string): string {
  const colorStyle = highlightColor
    ? `color: ${highlightColor}; font-weight: 700;`
    : 'color: #0B1F3A; font-weight: 600;';
  return `
    <tr>
      <td style="padding: 8px 0; font-size: 14px; color: #4A5568; border-bottom: 1px solid #E6DFD0;">${escapeHtml(label)}</td>
      <td align="right" style="padding: 8px 0; font-size: 14px; ${colorStyle} border-bottom: 1px solid #E6DFD0;">${value}</td>
    </tr>
  `;
}

export function renderTourNowEmailLayout(options: TourNowEmailLayoutOptions): string {
  const {
    title,
    badge,
    badgeColor = '#0B1F3A',
    badgeBg = '#FBF3E4',
    bodyHtml,
    footerNote = 'Email được gửi tự động từ hệ thống đặt tour trực tuyến TourNow.',
  } = options;

  const badgeHtml = badge
    ? `<span style="display: inline-block; padding: 4px 12px; border-radius: 999px; background-color: ${badgeBg}; color: ${badgeColor}; font-size: 12px; font-weight: 700; letter-spacing: 0.4px; margin-bottom: 12px;">${escapeHtml(badge)}</span>`
    : '';

  return `
<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #F8F5EF; font-family: 'Segoe UI', Arial, Helvetica, sans-serif; color: #4A5568; -webkit-font-smoothing: antialiased;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #F8F5EF; padding: 24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width: 600px; background-color: #FFFFFF; border: 1px solid #E6DFD0; border-radius: 12px; overflow: hidden;">
          <!-- Header -->
          <tr>
            <td style="background-color: #0B1F3A; padding: 22px 28px;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td>
                    <span style="font-size: 22px; font-weight: 800; color: #FFFFFF; letter-spacing: -0.3px;">TourNow</span><span style="font-size: 24px; font-weight: 800; color: #D4B483;">.</span>
                  </td>
                  <td align="right" style="font-size: 12px; color: #D4B483; font-weight: 600; letter-spacing: 0.5px;">
                    HÀNH TRÌNH TRỌN VẸN
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <!-- Accent Bar -->
          <tr>
            <td style="height: 4px; background-color: #D4B483; font-size: 0; line-height: 0;">&nbsp;</td>
          </tr>
          <!-- Body -->
          <tr>
            <td style="padding: 28px;">
              ${badgeHtml}
              <h1 style="margin: 0 0 16px 0; font-size: 20px; line-height: 1.35; color: #0B1F3A; font-weight: 700;">
                ${escapeHtml(title)}
              </h1>
              <div style="font-size: 15px; line-height: 1.65; color: #4A5568;">
                ${bodyHtml}
              </div>
            </td>
          </tr>
          <!-- Footer -->
          <tr>
            <td style="background-color: #F8F5EF; border-top: 1px solid #E6DFD0; padding: 18px 28px; font-size: 12px; line-height: 1.55; color: #8A93A3;">
              <p style="margin: 0 0 4px 0; color: #4A5568; font-weight: 600;">TourNow — Hệ thống Đặt Tour, Đặt Cọc &amp; Thanh Toán Minh Bạch</p>
              <p style="margin: 0;">${escapeHtml(footerNote)}</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `.trim();
}
