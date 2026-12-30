import nodemailer from 'nodemailer';

export interface PasswordResetMailParams {
  to: string;
  name: string;
  token: string;
  expiresAtIso: string;
}

export interface RegistrationConfirmationMailParams {
  to: string;
  participantName: string;
  eventTitle: string;
  eventDateIso: string;
  eventLocation: string;
  price: number;
  paymentStatus: 'free' | 'pending';
  ticketCode: string | null;
  paymentDeadlineIso: string | null;
}

export interface PaymentVerifiedMailParams {
  to: string;
  participantName: string;
  eventTitle: string;
  eventDateIso: string;
  eventLocation: string;
  ticketCode: string;
}

export interface PaymentRejectedMailParams {
  to: string;
  participantName: string;
  eventTitle: string;
  rejectionReason: string | null;
}

interface DispatchMailOptions {
  to: string;
  subject: string;
  text: string;
  html: string;
  consoleTag: string;
  consoleDetails: string[];
}

function isSmtpConfigured(): boolean {
  return Boolean(
    process.env.SMTP_HOST?.trim() &&
      process.env.SMTP_USER?.trim() &&
      process.env.SMTP_PASS?.trim()
  );
}

function formatRupiah(amount: number): string {
  if (amount <= 0) return 'Gratis';
  return `Rp ${amount.toLocaleString('id-ID')}`;
}

async function dispatchMail(
  options: DispatchMailOptions
): Promise<{ deliveredVia: 'smtp' | 'console' }> {
  if (!isSmtpConfigured()) {
    console.info(
      [
        '============================================================',
        `[EventFlow Mailer - Console Fallback: ${options.consoleTag}]`,
        `To         : ${options.to}`,
        `Subject    : ${options.subject}`,
        ...options.consoleDetails,
        '============================================================',
      ].join('\n')
    );
    return { deliveredVia: 'console' };
  }

  const smtpPort = Number(process.env.SMTP_PORT ?? 587);
  const smtpSecure = process.env.SMTP_SECURE === 'true' || smtpPort === 465;

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number.isFinite(smtpPort) ? smtpPort : 587,
    secure: smtpSecure,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });

  const fromAddress = process.env.SMTP_FROM ?? 'EventFlow <no-reply@eventflow.id>';

  await transporter.sendMail({
    from: fromAddress,
    to: options.to,
    subject: options.subject,
    text: options.text,
    html: options.html,
  });

  return { deliveredVia: 'smtp' };
}

export async function sendPasswordResetEmail(
  params: PasswordResetMailParams
): Promise<{ deliveredVia: 'smtp' | 'console' }> {
  const frontendUrl = (process.env.FRONTEND_URL ?? 'http://localhost:5173').replace(/\/+$/, '');
  const resetLink = `${frontendUrl}/forgot-password?token=${encodeURIComponent(params.token)}`;

  return dispatchMail({
    to: params.to,
    subject: 'Permintaan Reset Password — EventFlow',
    consoleTag: 'Password Reset',
    consoleDetails: [
      `Recipient  : ${params.name}`,
      `Reset Token: ${params.token}`,
      `Reset Link : ${resetLink}`,
      `Expires At : ${params.expiresAtIso}`,
    ],
    text: [
      `Halo ${params.name},`,
      '',
      'Kami menerima permintaan reset password untuk akun EventFlow Anda.',
      `Gunakan token berikut (berlaku 30 menit hingga ${params.expiresAtIso}):`,
      params.token,
      '',
      `Atau buka tautan berikut: ${resetLink}`,
      '',
      'Jika Anda tidak meminta reset password, abaikan email ini.',
    ].join('\n'),
    html: `
      <div style="font-family: sans-serif; color: #1e293b; line-height: 1.6;">
        <h2 style="color: #0d9488;">Reset Password EventFlow</h2>
        <p>Halo <strong>${params.name}</strong>,</p>
        <p>Kami menerima permintaan reset password untuk akun Anda. Token ini hanya dapat digunakan <strong>1 kali</strong> dan berlaku selama <strong>30 menit</strong>.</p>
        <p style="background: #f1f5f9; padding: 12px 16px; border-radius: 8px; font-family: monospace; font-size: 14px; word-break: break-all;">
          ${params.token}
        </p>
        <p>
          <a href="${resetLink}" style="display: inline-block; background: #0d9488; color: #ffffff; padding: 10px 18px; border-radius: 8px; text-decoration: none; font-weight: 600;">
            Atur Ulang Password
          </a>
        </p>
        <p style="font-size: 12px; color: #64748b;">Jika Anda tidak mengajukan permintaan ini, silakan abaikan email ini.</p>
      </div>
    `,
  });
}

export async function sendRegistrationConfirmationEmail(
  params: RegistrationConfirmationMailParams
): Promise<{ deliveredVia: 'smtp' | 'console' }> {
  const isFree = params.paymentStatus === 'free';
  const subject = isFree
    ? `E-Ticket Aktif: ${params.eventTitle} — EventFlow`
    : `Konfirmasi Pendaftaran & Instruksi Pembayaran: ${params.eventTitle} — EventFlow`;

  const consoleDetails = [
    `Participant: ${params.participantName}`,
    `Event      : ${params.eventTitle}`,
    `Schedule   : ${params.eventDateIso} @ ${params.eventLocation}`,
    `Status     : ${params.paymentStatus}`,
    `Price      : ${formatRupiah(params.price)}`,
    ...(params.ticketCode ? [`Ticket Code: ${params.ticketCode}`] : []),
    ...(params.paymentDeadlineIso ? [`Deadline   : ${params.paymentDeadlineIso}`] : []),
  ];

  const text = isFree
    ? [
        `Halo ${params.participantName},`,
        '',
        `Pendaftaran Anda untuk event "${params.eventTitle}" telah dikonfirmasi.`,
        `Jadwal     : ${params.eventDateIso}`,
        `Lokasi     : ${params.eventLocation}`,
        `Kode Tiket : ${params.ticketCode ?? '-'}`,
        '',
        'Tunjukkan E-Ticket QR Code Anda pada halaman Tiket Saya saat check-in di lokasi.',
      ].join('\n')
    : [
        `Halo ${params.participantName},`,
        '',
        `Pendaftaran Anda untuk event "${params.eventTitle}" berhasil dicatat dengan status Menunggu Pembayaran (Pending).`,
        `Biaya Pendaftaran : ${formatRupiah(params.price)}`,
        `Batas Pembayaran  : ${params.paymentDeadlineIso ?? '24 jam sejak pendaftaran'}`,
        '',
        'Segera unggah bukti pembayaran (JPG/PNG/PDF maks. 2 MB) di halaman Tiket Saya sebelum batas waktu berakhir agar kursi Anda tidak hangus otomatis.',
      ].join('\n');

  const html = isFree
    ? `
      <div style="font-family: sans-serif; color: #1e293b; line-height: 1.6;">
        <h2 style="color: #0d9488;">E-Ticket EventFlow Anda Aktif</h2>
        <p>Halo <strong>${params.participantName}</strong>,</p>
        <p>Pendaftaran Anda pada <strong>${params.eventTitle}</strong> telah berhasil dikonfirmasi.</p>
        <p><strong>Jadwal:</strong> ${params.eventDateIso}<br/><strong>Lokasi:</strong> ${params.eventLocation}</p>
        <p style="background: #f0fdfa; border: 1px solid #99f6e4; padding: 12px 16px; border-radius: 8px; font-family: monospace; font-size: 16px;">
          Kode Tiket: <strong>${params.ticketCode ?? '-'}</strong>
        </p>
        <p>Tunjukkan QR Code E-Ticket dari halaman <em>Tiket Saya</em> saat presensi di lokasi acara.</p>
      </div>
    `
    : `
      <div style="font-family: sans-serif; color: #1e293b; line-height: 1.6;">
        <h2 style="color: #0d9488;">Konfirmasi Pendaftaran EventFlow</h2>
        <p>Halo <strong>${params.participantName}</strong>,</p>
        <p>Kursi Anda untuk <strong>${params.eventTitle}</strong> telah ditahan sementara.</p>
        <p><strong>Biaya:</strong> ${formatRupiah(params.price)}<br/><strong>Batas Waktu Pembayaran:</strong> ${params.paymentDeadlineIso ?? '24 jam'}</p>
        <p>Silakan unggah bukti transfer melalui halaman <em>Tiket Saya</em> sebelum batas waktu berakhir. E-Ticket QR Code akan aktif setelah diverifikasi panitia.</p>
      </div>
    `;

  return dispatchMail({
    to: params.to,
    subject,
    text,
    html,
    consoleTag: isFree ? 'Registration Free + E-Ticket' : 'Registration Paid (Pending)',
    consoleDetails,
  });
}

export async function sendPaymentVerifiedEmail(
  params: PaymentVerifiedMailParams
): Promise<{ deliveredVia: 'smtp' | 'console' }> {
  return dispatchMail({
    to: params.to,
    subject: `Pembayaran Terverifikasi & E-Ticket: ${params.eventTitle} — EventFlow`,
    consoleTag: 'Payment Verified + E-Ticket',
    consoleDetails: [
      `Participant: ${params.participantName}`,
      `Event      : ${params.eventTitle}`,
      `Schedule   : ${params.eventDateIso} @ ${params.eventLocation}`,
      `Ticket Code: ${params.ticketCode}`,
    ],
    text: [
      `Halo ${params.participantName},`,
      '',
      `Pembayaran Anda untuk event "${params.eventTitle}" telah diverifikasi oleh panitia.`,
      `Kode E-Ticket Anda: ${params.ticketCode}`,
      `Jadwal: ${params.eventDateIso}`,
      `Lokasi: ${params.eventLocation}`,
      '',
      'E-Ticket QR Code Anda kini aktif di halaman Tiket Saya.',
    ].join('\n'),
    html: `
      <div style="font-family: sans-serif; color: #1e293b; line-height: 1.6;">
        <h2 style="color: #059669;">Pembayaran Terverifikasi</h2>
        <p>Halo <strong>${params.participantName}</strong>,</p>
        <p>Bukti pembayaran Anda untuk <strong>${params.eventTitle}</strong> telah disetujui.</p>
        <p style="background: #ecfdf5; border: 1px solid #a7f3d0; padding: 12px 16px; border-radius: 8px; font-family: monospace; font-size: 16px;">
          Kode E-Ticket: <strong>${params.ticketCode}</strong>
        </p>
        <p><strong>Jadwal:</strong> ${params.eventDateIso}<br/><strong>Lokasi:</strong> ${params.eventLocation}</p>
        <p>Buka halaman <em>Tiket Saya</em> untuk menampilkan QR Code saat check-in.</p>
      </div>
    `,
  });
}

export async function sendPaymentRejectedEmail(
  params: PaymentRejectedMailParams
): Promise<{ deliveredVia: 'smtp' | 'console' }> {
  const reasonText = params.rejectionReason
    ? `Alasan penolakan: ${params.rejectionReason}`
    : 'Bukti pembayaran tidak dapat diverifikasi oleh panitia.';

  return dispatchMail({
    to: params.to,
    subject: `Pembayaran Ditolak: ${params.eventTitle} — EventFlow`,
    consoleTag: 'Payment Rejected',
    consoleDetails: [
      `Participant: ${params.participantName}`,
      `Event      : ${params.eventTitle}`,
      `Reason     : ${params.rejectionReason ?? '-'}`,
    ],
    text: [
      `Halo ${params.participantName},`,
      '',
      `Mohon maaf, bukti pembayaran Anda untuk event "${params.eventTitle}" ditolak.`,
      reasonText,
      '',
      'Kuota kursi telah dikembalikan. Anda dapat mengunggah ulang bukti transfer melalui halaman Tiket Saya selama kuota event masih tersedia.',
    ].join('\n'),
    html: `
      <div style="font-family: sans-serif; color: #1e293b; line-height: 1.6;">
        <h2 style="color: #e11d48;">Bukti Pembayaran Ditolak</h2>
        <p>Halo <strong>${params.participantName}</strong>,</p>
        <p>Bukti pembayaran Anda untuk <strong>${params.eventTitle}</strong> belum dapat kami verifikasi.</p>
        <p style="background: #fff1f2; border: 1px solid #fecdd3; padding: 12px 16px; border-radius: 8px;">
          ${reasonText}
        </p>
        <p>Anda dapat mengunggah ulang bukti pembayaran melalui halaman <em>Tiket Saya</em> selama kuota event masih tersedia.</p>
      </div>
    `,
  });
}
