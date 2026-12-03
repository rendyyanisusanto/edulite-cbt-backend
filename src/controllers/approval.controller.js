import { approvalRepository } from '../repositories/approval.repository.js'
import { response } from '../utils/response.js'

function parsePositiveInt(value) {
  const num = Number(value)
  if (!Number.isInteger(num) || num <= 0) return null
  return num
}

export const approvalController = {
  async getSchedules(req, res, next) {
    try {
      const { search = '', status = '' } = req.query
      const schedules = await approvalRepository.findAllSchedules({
        search: String(search).trim(),
        status: String(status).trim(),
      })
      return response.success(res, {
        data: { schedules },
      })
    } catch (error) {
      next(error)
    }
  },

  async getScheduleParticipants(req, res, next) {
    try {
      const scheduleId = parsePositiveInt(req.params.scheduleId)
      if (!scheduleId) {
        return response.error(res, { statusCode: 400, message: 'ID jadwal ujian tidak valid.' })
      }

      const schedule = await approvalRepository.findScheduleById(scheduleId)
      if (!schedule) {
        return response.error(res, { statusCode: 404, message: 'Jadwal ujian tidak ditemukan.' })
      }

      const { search = '', status = 'all' } = req.query
      const participants = await approvalRepository.findParticipantsByScheduleId(scheduleId, {
        search: String(search).trim(),
        status: String(status).trim(),
      })

      return response.success(res, {
        data: { schedule, participants },
      })
    } catch (error) {
      next(error)
    }
  },

  async updateParticipantApproval(req, res, next) {
    try {
      const participantId = parsePositiveInt(req.params.participantId)
      if (!participantId) {
        return response.error(res, { statusCode: 400, message: 'ID peserta tidak valid.' })
      }

      const existing = await approvalRepository.findParticipantById(participantId)
      if (!existing) {
        return response.error(res, { statusCode: 404, message: 'Peserta ujian tidak ditemukan.' })
      }

      const adminUserId = req.user.sub || req.user.id
      const { isApproved } = req.body

      const updated = await approvalRepository.updateParticipantApproval(
        participantId,
        Boolean(isApproved),
        adminUserId
      )

      return response.success(res, {
        message: isApproved
          ? 'Peserta berhasil disetujui.'
          : 'Approval peserta berhasil dibatalkan.',
        data: { participant: updated },
      })
    } catch (error) {
      next(error)
    }
  },

  async bulkUpdateScheduleApproval(req, res, next) {
    try {
      const scheduleId = parsePositiveInt(req.params.scheduleId)
      if (!scheduleId) {
        return response.error(res, { statusCode: 400, message: 'ID jadwal ujian tidak valid.' })
      }

      const adminUserId = req.user.sub || req.user.id
      const { participantIds, isApproved } = req.body

      const result = await approvalRepository.bulkUpdateScheduleApproval(
        scheduleId,
        participantIds,
        Boolean(isApproved),
        adminUserId
      )

      return response.success(res, {
        message: isApproved
          ? `${result.updatedCount} peserta berhasil disetujui.`
          : `Approval ${result.updatedCount} peserta berhasil dibatalkan.`,
        data: result,
      })
    } catch (error) {
      next(error)
    }
  },

  async getStudents(req, res, next) {
    try {
      const { search = '', status = 'all' } = req.query
      const students = await approvalRepository.findAllStudents({
        search: String(search).trim(),
        status: String(status).trim(),
      })

      return response.success(res, {
        data: { students },
      })
    } catch (error) {
      next(error)
    }
  },

  async getStudentDetail(req, res, next) {
    try {
      const studentId = parsePositiveInt(req.params.studentId)
      if (!studentId) {
        return response.error(res, { statusCode: 400, message: 'ID siswa tidak valid.' })
      }

      const student = await approvalRepository.findStudentById(studentId)
      if (!student) {
        return response.error(res, { statusCode: 404, message: 'Siswa tidak ditemukan.' })
      }

      const { search = '', status = 'all' } = req.query
      const participations = await approvalRepository.findSchedulesByStudentId(studentId, {
        search: String(search).trim(),
        status: String(status).trim(),
      })

      return response.success(res, {
        data: { student, participations },
      })
    } catch (error) {
      next(error)
    }
  },
}
