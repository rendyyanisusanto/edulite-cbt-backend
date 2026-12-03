import { Router } from 'express'
import { approvalController } from '../controllers/approval.controller.js'
import { authenticate } from '../middleware/auth.middleware.js'
import { allowRoles } from '../middleware/role.middleware.js'
import { validate } from '../middleware/validate.middleware.js'
import { updateApprovalSchema, bulkUpdateApprovalSchema } from '../schemas/approval.schema.js'

const router = Router()

// Strict ADMIN-only access for all approval endpoints
router.use(authenticate, allowRoles('ADMIN'))

// Feature 1: Approval Berdasarkan Ujian (Schedule)
router.get('/schedules', approvalController.getSchedules)
router.get('/schedules/:scheduleId', approvalController.getScheduleParticipants)
router.put('/schedules/:scheduleId/bulk', validate(bulkUpdateApprovalSchema), approvalController.bulkUpdateScheduleApproval)

// Feature 2: Approval Berdasarkan Siswa
router.get('/students', approvalController.getStudents)
router.get('/students/:studentId', approvalController.getStudentDetail)

// Shared single participant approval update
router.put('/participants/:participantId', validate(updateApprovalSchema), approvalController.updateParticipantApproval)

export default router
