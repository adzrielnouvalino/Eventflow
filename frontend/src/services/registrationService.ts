import type { RegistrationWithDetails } from '../types';
import { ApiError, apiFetchBlob, apiRequest } from './api';

const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'application/pdf'];
const ALLOWED_EXTENSIONS = ['jpg', 'jpeg', 'png', 'pdf'];
const MAX_PROOF_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB

export class ProofUploadPartialError extends Error {
  public readonly registration: RegistrationWithDetails;

  constructor(message: string, registration: RegistrationWithDetails) {
    super(message);
    this.name = 'ProofUploadPartialError';
    this.registration = registration;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export function validatePaymentProofFile(file: File): { extension: string } {
  if (!file || file.size === 0) {
    throw new Error('File bukti transfer tidak boleh kosong.');
  }

  const parts = file.name.split('.');
  const extension = parts.length > 1 ? parts[parts.length - 1].toLowerCase() : '';

  const mimeValid = ALLOWED_MIME_TYPES.includes(file.type);
  const extValid = ALLOWED_EXTENSIONS.includes(extension);

  if (!mimeValid || !extValid) {
    throw new Error('Format file harus berupa JPG, PNG, atau PDF.');
  }

  if (file.size > MAX_PROOF_SIZE_BYTES) {
    throw new Error('Ukuran file bukti transfer maksimal 2 MB.');
  }

  return { extension: extension === 'jpeg' ? 'jpg' : extension };
}

export interface RegisterEventInput {
  eventId: number;
  paymentProofFile?: File | null;
}

export const registrationService = {
  async getUserRegistrations(): Promise<RegistrationWithDetails[]> {
    return apiRequest<RegistrationWithDetails[]>('/api/registrations/my');
  },

  async getUserRegistrationForEvent(eventId: number): Promise<RegistrationWithDetails | null> {
    try {
      const list = await registrationService.getUserRegistrations();
      return list.find((item) => item.event_id === eventId) ?? null;
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
        return null;
      }
      throw err;
    }
  },

  async registerForEvent(input: RegisterEventInput): Promise<RegistrationWithDetails> {
    if (input.paymentProofFile) {
      validatePaymentProofFile(input.paymentProofFile);
    }

    // Langkah 1: Catat pendaftaran & tahan kuota (SELECT ... FOR UPDATE di backend)
    const created = await apiRequest<RegistrationWithDetails>('/api/registrations', {
      method: 'POST',
      body: { event_id: input.eventId },
    });

    // Langkah 2 (khusus event berbayar): Unggah file bukti pembayaran jika disertakan
    if (input.paymentProofFile) {
      try {
        return await registrationService.uploadPaymentProof(created.id, input.paymentProofFile);
      } catch (uploadErr) {
        const reason =
          uploadErr instanceof Error
            ? uploadErr.message
            : 'Gagal mengunggah file bukti pembayaran.';
        throw new ProofUploadPartialError(
          `Pendaftaran Anda sudah tercatat (kuota diamankan selama 24 jam), namun unggah bukti transfer gagal: ${reason} Silakan unggah ulang bukti bayar sekarang atau melalui halaman Tiket Saya.`,
          created
        );
      }
    }

    return created;
  },

  async uploadPaymentProof(
    registrationId: number,
    file: File
  ): Promise<RegistrationWithDetails> {
    validatePaymentProofFile(file);

    const formData = new FormData();
    formData.append('payment_proof', file);

    return apiRequest<RegistrationWithDetails>(
      `/api/registrations/${registrationId}/payment-proof`,
      {
        method: 'POST',
        body: formData,
      }
    );
  },

  async reuploadPaymentProof(
    registrationId: number,
    file: File
  ): Promise<RegistrationWithDetails> {
    return registrationService.uploadPaymentProof(registrationId, file);
  },

  async cancelRegistration(registrationId: number): Promise<RegistrationWithDetails> {
    return apiRequest<RegistrationWithDetails>(`/api/registrations/${registrationId}/cancel`, {
      method: 'POST',
    });
  },

  async fetchPaymentProofBlob(
    registrationId: number,
    signal?: AbortSignal
  ): Promise<{ blob: Blob; contentType: string; filename: string | null }> {
    return apiFetchBlob(`/api/registrations/${registrationId}/payment-proof`, signal);
  },
};
