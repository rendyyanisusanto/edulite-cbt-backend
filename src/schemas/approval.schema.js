import { z } from 'zod'

export const updateApprovalSchema = z.object({
  isApproved: z.boolean({
    required_error: 'Status approval wajib diisi',
    invalid_type_error: 'Status approval harus berupa boolean',
  }),
})

export const bulkUpdateApprovalSchema = z.object({
  participantIds: z
    .array(z.number().int().positive('ID peserta tidak valid'))
    .min(1, 'Minimal satu peserta harus dipilih'),
  isApproved: z.boolean({
    required_error: 'Status approval wajib diisi',
    invalid_type_error: 'Status approval harus berupa boolean',
  }),
})
