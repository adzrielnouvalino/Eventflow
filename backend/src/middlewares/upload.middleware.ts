import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { AppError } from '../utils/response';

export const UPLOAD_ROOT_DIR = process.env.UPLOAD_DIR?.trim()
  ? path.resolve(process.env.UPLOAD_DIR.trim())
  : path.resolve(__dirname, '../../uploads');

export const BANNERS_UPLOAD_DIR = path.join(UPLOAD_ROOT_DIR, 'banners');
export const BANNER_PUBLIC_PREFIX = '/uploads/banners/';
const MAX_BANNER_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB

export const AVATARS_UPLOAD_DIR = path.join(UPLOAD_ROOT_DIR, 'avatars');
export const AVATAR_PUBLIC_PREFIX = '/uploads/avatars/';
const MAX_AVATAR_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB

export const PROOFS_UPLOAD_DIR = path.join(UPLOAD_ROOT_DIR, 'proofs');
export const PROOF_STORAGE_PREFIX = '/private/payment-proofs/';
const MAX_PROOF_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB

const ALLOWED_BANNER_MIME_TO_EXT: Record<string, string[]> = {
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp'],
};

const CANONICAL_BANNER_EXT_BY_MIME: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const ALLOWED_AVATAR_MIME_TO_EXT: Record<string, string[]> = {
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
};

const CANONICAL_AVATAR_EXT_BY_MIME: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
};

const ALLOWED_PROOF_MIME_TO_EXT: Record<string, string[]> = {
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'application/pdf': ['.pdf'],
};

const CANONICAL_PROOF_EXT_BY_MIME: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'application/pdf': '.pdf',
};

export function ensureUploadDirectories(): void {
  fs.mkdirSync(BANNERS_UPLOAD_DIR, { recursive: true });
  fs.mkdirSync(AVATARS_UPLOAD_DIR, { recursive: true });
  fs.mkdirSync(PROOFS_UPLOAD_DIR, { recursive: true });
}

ensureUploadDirectories();

const bannerStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    fs.mkdirSync(BANNERS_UPLOAD_DIR, { recursive: true });
    cb(null, BANNERS_UPLOAD_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = CANONICAL_BANNER_EXT_BY_MIME[file.mimetype];
    if (!ext) {
      cb(new AppError('Format banner tidak didukung. Gunakan JPG, PNG, atau WEBP.', 400), '');
      return;
    }
    cb(null, `${crypto.randomUUID()}${ext}`);
  },
});

export const uploadBanner = multer({
  storage: bannerStorage,
  limits: {
    fileSize: MAX_BANNER_SIZE_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const allowedExts = ALLOWED_BANNER_MIME_TO_EXT[file.mimetype];

    if (!allowedExts || !allowedExts.includes(ext)) {
      cb(
        new AppError(
          'Format banner tidak valid. Hanya file JPG, PNG, atau WEBP dengan ekstensi yang sesuai yang diperbolehkan.',
          400
        )
      );
      return;
    }

    cb(null, true);
  },
});

const avatarStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    fs.mkdirSync(AVATARS_UPLOAD_DIR, { recursive: true });
    cb(null, AVATARS_UPLOAD_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = CANONICAL_AVATAR_EXT_BY_MIME[file.mimetype];
    if (!ext) {
      cb(new AppError('Format foto profil tidak didukung. Gunakan JPG atau PNG.', 400), '');
      return;
    }
    cb(null, `${crypto.randomUUID()}${ext}`);
  },
});

export const uploadAvatar = multer({
  storage: avatarStorage,
  limits: {
    fileSize: MAX_AVATAR_SIZE_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const allowedExts = ALLOWED_AVATAR_MIME_TO_EXT[file.mimetype];

    if (!allowedExts || !allowedExts.includes(ext)) {
      cb(
        new AppError(
          'Format foto profil tidak valid. Hanya file JPG atau PNG dengan ekstensi yang sesuai yang diperbolehkan.',
          400
        )
      );
      return;
    }

    cb(null, true);
  },
});

const proofStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    fs.mkdirSync(PROOFS_UPLOAD_DIR, { recursive: true });
    cb(null, PROOFS_UPLOAD_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = CANONICAL_PROOF_EXT_BY_MIME[file.mimetype];
    if (!ext) {
      cb(new AppError('Format bukti transfer harus berupa JPG, PNG, atau PDF.', 400), '');
      return;
    }
    cb(null, `${crypto.randomUUID()}${ext}`);
  },
});

export const uploadProof = multer({
  storage: proofStorage,
  limits: {
    fileSize: MAX_PROOF_SIZE_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const allowedExts = ALLOWED_PROOF_MIME_TO_EXT[file.mimetype];

    if (!allowedExts || !allowedExts.includes(ext)) {
      cb(
        new AppError(
          'Format bukti pembayaran tidak valid. Hanya file JPG, PNG, atau PDF dengan ekstensi yang sesuai yang diperbolehkan.',
          400
        )
      );
      return;
    }

    cb(null, true);
  },
});

export function removeFileSafe(filePath: string | null | undefined): void {
  if (!filePath) return;
  try {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch {
    // Abaikan kegagalan hapus file agar tidak menimpa error utama
  }
}

export function removeLocalBannerByUrl(bannerUrl: string | null | undefined): void {
  if (!bannerUrl || !bannerUrl.startsWith(BANNER_PUBLIC_PREFIX)) return;
  const filename = path.basename(bannerUrl);
  if (!filename || filename === '.gitkeep') return;

  const fullPath = path.resolve(BANNERS_UPLOAD_DIR, filename);
  if (!fullPath.startsWith(BANNERS_UPLOAD_DIR + path.sep)) return;

  removeFileSafe(fullPath);
}

export function removeLocalAvatarByUrl(avatarUrl: string | null | undefined): void {
  if (!avatarUrl || !avatarUrl.startsWith(AVATAR_PUBLIC_PREFIX)) return;
  const filename = path.basename(avatarUrl);
  if (!filename || filename === '.gitkeep') return;

  const fullPath = path.resolve(AVATARS_UPLOAD_DIR, filename);
  if (!fullPath.startsWith(AVATARS_UPLOAD_DIR + path.sep)) return;

  removeFileSafe(fullPath);
}

export function resolveProofFilePath(proofPath: string | null | undefined): string | null {
  if (!proofPath) return null;
  const filename = path.basename(proofPath);
  if (!filename || filename === '.gitkeep' || filename.includes('..')) {
    return null;
  }

  const fullPath = path.resolve(PROOFS_UPLOAD_DIR, filename);
  if (!fullPath.startsWith(PROOFS_UPLOAD_DIR + path.sep)) {
    return null;
  }

  return fullPath;
}

export function removeLocalProofFile(proofPath: string | null | undefined): void {
  const fullPath = resolveProofFilePath(proofPath);
  if (!fullPath) return;
  removeFileSafe(fullPath);
}
