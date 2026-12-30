import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import type { ResultSetHeader } from 'mysql2/promise';
import { pool } from '../config/db';
import { sendPasswordResetEmail } from '../config/mailer';
import { signAuthToken, toPublicUser } from '../middlewares/auth.middleware';
import type { PublicUser, UserRow } from '../types/models';
import { AppError } from '../utils/response';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const BCRYPT_SALT_ROUNDS = 10;
const RESET_TOKEN_TTL_MINUTES = 30;

export interface RegisterInput {
  name?: unknown;
  email?: unknown;
  password?: unknown;
  institution?: unknown;
}

export interface LoginInput {
  email?: unknown;
  password?: unknown;
}

export interface ResetPasswordInput {
  token?: unknown;
  newPassword?: unknown;
  password?: unknown;
}

function hashResetToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export async function registerUser(
  input: RegisterInput
): Promise<{ user: PublicUser; token: string }> {
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
  const password = typeof input.password === 'string' ? input.password : '';
  const institution = typeof input.institution === 'string' ? input.institution.trim() : '';

  if (name.length < 3 || name.length > 150) {
    throw new AppError('Nama lengkap minimal 3 karakter dan maksimal 150 karakter.', 400);
  }
  if (!EMAIL_REGEX.test(email) || email.length > 191) {
    throw new AppError('Format alamat email tidak valid.', 400);
  }
  if (password.length < 8 || password.length > 128) {
    throw new AppError('Password minimal 8 karakter sesuai standar keamanan.', 400);
  }
  if (institution.length < 2 || institution.length > 150) {
    throw new AppError('Asal instansi atau kampus minimal 2 karakter.', 400);
  }

  const [existingRows] = await pool.execute<UserRow[]>(
    'SELECT id FROM users WHERE email = ? LIMIT 1',
    [email]
  );

  if (existingRows.length > 0) {
    throw new AppError('Email sudah terdaftar. Silakan gunakan email lain atau masuk.', 409);
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);

  const [insertResult] = await pool.execute<ResultSetHeader>(
    'INSERT INTO users (name, email, password_hash, role, institution) VALUES (?, ?, ?, ?, ?)',
    [name, email, passwordHash, 'participant', institution]
  );

  const [createdRows] = await pool.execute<UserRow[]>(
    'SELECT id, name, email, role, institution, avatar_url, created_at FROM users WHERE id = ? LIMIT 1',
    [insertResult.insertId]
  );

  if (createdRows.length === 0) {
    throw new AppError('Gagal memuat data akun yang baru dibuat.', 500);
  }

  const user = toPublicUser(createdRows[0]);
  const token = signAuthToken({ userId: user.id, role: user.role });

  return { user, token };
}

export async function loginUser(
  input: LoginInput
): Promise<{ user: PublicUser; token: string }> {
  const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
  const password = typeof input.password === 'string' ? input.password : '';

  if (!email || !password) {
    throw new AppError('Email dan password wajib diisi.', 400);
  }

  const [rows] = await pool.execute<UserRow[]>(
    'SELECT id, name, email, password_hash, role, institution, avatar_url, created_at FROM users WHERE email = ? LIMIT 1',
    [email]
  );

  if (rows.length === 0) {
    throw new AppError('Email atau password tidak sesuai. Silakan periksa kembali.', 401);
  }

  const matchedUser = rows[0];
  const isPasswordValid = await bcrypt.compare(password, matchedUser.password_hash);

  if (!isPasswordValid) {
    throw new AppError('Email atau password tidak sesuai. Silakan periksa kembali.', 401);
  }

  const user = toPublicUser(matchedUser);
  const token = signAuthToken({ userId: user.id, role: user.role });

  return { user, token };
}

export async function requestPasswordReset(emailInput: unknown): Promise<{
  expires_in_minutes: number;
}> {
  const email = typeof emailInput === 'string' ? emailInput.trim().toLowerCase() : '';

  if (!EMAIL_REGEX.test(email)) {
    throw new AppError('Masukkan alamat email yang valid.', 400);
  }

  const [rows] = await pool.execute<UserRow[]>(
    'SELECT id, name, email FROM users WHERE email = ? LIMIT 1',
    [email]
  );

  if (rows.length > 0) {
    const user = rows[0];
    const rawToken = crypto.randomBytes(32).toString('hex');
    const hashedToken = hashResetToken(rawToken);
    const expiresAtIso = new Date(
      Date.now() + RESET_TOKEN_TTL_MINUTES * 60 * 1000
    ).toISOString();

    await pool.execute<ResultSetHeader>(
      'UPDATE users SET reset_token = ?, reset_token_expires = DATE_ADD(NOW(), INTERVAL ? MINUTE) WHERE id = ?',
      [hashedToken, RESET_TOKEN_TTL_MINUTES, user.id]
    );

    await sendPasswordResetEmail({
      to: user.email,
      name: user.name,
      token: rawToken,
      expiresAtIso,
    });
  }

  return { expires_in_minutes: RESET_TOKEN_TTL_MINUTES };
}

export async function resetPassword(input: ResetPasswordInput): Promise<void> {
  const rawToken = typeof input.token === 'string' ? input.token.trim() : '';
  const newPasswordCandidate =
    typeof input.newPassword === 'string'
      ? input.newPassword
      : typeof input.password === 'string'
        ? input.password
        : '';

  if (!rawToken) {
    throw new AppError('Token reset password wajib diisi.', 400);
  }
  if (newPasswordCandidate.length < 8 || newPasswordCandidate.length > 128) {
    throw new AppError('Password baru minimal 8 karakter.', 400);
  }

  const hashedToken = hashResetToken(rawToken);

  const [rows] = await pool.execute<UserRow[]>(
    'SELECT id, reset_token_expires, (reset_token_expires > NOW()) AS is_valid FROM users WHERE reset_token = ? LIMIT 1',
    [hashedToken]
  );

  if (rows.length === 0) {
    throw new AppError('Token reset password tidak valid atau sudah digunakan.', 400);
  }

  const matched = rows[0] as UserRow & { is_valid: number | boolean | null };
  if (!matched.is_valid) {
    await pool.execute<ResultSetHeader>(
      'UPDATE users SET reset_token = NULL, reset_token_expires = NULL WHERE id = ?',
      [matched.id]
    );
    throw new AppError('Token reset password telah kedaluwarsa. Silakan minta token baru.', 400);
  }

  const newPasswordHash = await bcrypt.hash(newPasswordCandidate, BCRYPT_SALT_ROUNDS);

  const [updateResult] = await pool.execute<ResultSetHeader>(
    'UPDATE users SET password_hash = ?, reset_token = NULL, reset_token_expires = NULL WHERE id = ? AND reset_token = ? AND reset_token_expires > NOW()',
    [newPasswordHash, matched.id, hashedToken]
  );

  if (updateResult.affectedRows === 0) {
    throw new AppError('Token reset password tidak valid, kedaluwarsa, atau sudah digunakan.', 400);
  }
}
