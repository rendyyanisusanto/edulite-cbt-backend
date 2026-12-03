import { pool } from '../config/database.js'

/**
 * Repository for Admin Exam Participant Approval.
 */
export const approvalRepository = {
  /**
   * List all exam schedules with participant approval summary counts.
   */
  async findAllSchedules({ search = '', status = '' } = {}) {
    const conditions = []
    const params = []

    if (search) {
      const like = `%${search}%`
      conditions.push('(ce.title LIKE ? OR sub.name LIKE ? OR c.name LIKE ? OR ces.name LIKE ? OR COALESCE(t.full_name, ut.name) LIKE ?)')
      params.push(like, like, like, like, like)
    }

    if (status) {
      conditions.push('ces.status = ?')
      params.push(status)
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''

    const query = `
      SELECT
        ces.id,
        ces.name,
        ces.start_at,
        ces.end_at,
        ces.duration_minutes,
        ces.status,
        cea.id AS assignmentId,
        ce.id AS examId,
        ce.title AS examTitle,
        sub.id AS subjectId,
        sub.name AS subjectName,
        c.id AS classId,
        c.name AS className,
        COALESCE(t.full_name, ut.name, '-') AS teacherName,
        COUNT(cep.id) AS participantCount,
        COALESCE(SUM(CASE WHEN cep.is_approved = 1 THEN 1 ELSE 0 END), 0) AS approvedCount,
        COALESCE(SUM(CASE WHEN cep.is_approved = 0 THEN 1 ELSE 0 END), 0) AS unapprovedCount
      FROM cbt_exam_schedules ces
      JOIN cbt_exam_assignments cea ON ces.exam_assignment_id = cea.id
      JOIN cbt_exams ce ON cea.exam_id = ce.id
      JOIN subjects sub ON cea.subject_id = sub.id
      JOIN classes c ON cea.class_id = c.id
      LEFT JOIN teachers t ON cea.teacher_id = t.id
      LEFT JOIN users ut ON t.user_id = ut.id
      LEFT JOIN cbt_exam_participants cep ON cep.schedule_id = ces.id
      ${whereClause}
      GROUP BY ces.id, ces.name, ces.start_at, ces.end_at, ces.duration_minutes, ces.status,
               cea.id, ce.id, ce.title, sub.id, sub.name, c.id, c.name, t.full_name, ut.name
      ORDER BY ces.start_at DESC, ces.created_at DESC
    `
    const [rows] = await pool.query(query, params)
    return rows.map((r) => ({
      ...r,
      participantCount: Number(r.participantCount || 0),
      approvedCount: Number(r.approvedCount || 0),
      unapprovedCount: Number(r.unapprovedCount || 0),
    }))
  },

  /**
   * Get schedule header with summary counts.
   */
  async findScheduleById(scheduleId) {
    const query = `
      SELECT
        ces.id,
        ces.name,
        ces.start_at,
        ces.end_at,
        ces.duration_minutes,
        ces.status,
        cea.id AS assignmentId,
        ce.id AS examId,
        ce.title AS examTitle,
        sub.id AS subjectId,
        sub.name AS subjectName,
        c.id AS classId,
        c.name AS className,
        COALESCE(t.full_name, ut.name, '-') AS teacherName,
        COUNT(cep.id) AS participantCount,
        COALESCE(SUM(CASE WHEN cep.is_approved = 1 THEN 1 ELSE 0 END), 0) AS approvedCount,
        COALESCE(SUM(CASE WHEN cep.is_approved = 0 THEN 1 ELSE 0 END), 0) AS unapprovedCount
      FROM cbt_exam_schedules ces
      JOIN cbt_exam_assignments cea ON ces.exam_assignment_id = cea.id
      JOIN cbt_exams ce ON cea.exam_id = ce.id
      JOIN subjects sub ON cea.subject_id = sub.id
      JOIN classes c ON cea.class_id = c.id
      LEFT JOIN teachers t ON cea.teacher_id = t.id
      LEFT JOIN users ut ON t.user_id = ut.id
      LEFT JOIN cbt_exam_participants cep ON cep.schedule_id = ces.id
      WHERE ces.id = ?
      GROUP BY ces.id, ces.name, ces.start_at, ces.end_at, ces.duration_minutes, ces.status,
               cea.id, ce.id, ce.title, sub.id, sub.name, c.id, c.name, t.full_name, ut.name
    `
    const [rows] = await pool.query(query, [scheduleId])
    if (rows.length === 0) return null
    const r = rows[0]
    return {
      ...r,
      participantCount: Number(r.participantCount || 0),
      approvedCount: Number(r.approvedCount || 0),
      unapprovedCount: Number(r.unapprovedCount || 0),
    }
  },

  /**
   * Get participants of a schedule with approval metadata, supporting search and approval status filter.
   */
  async findParticipantsByScheduleId(scheduleId, { search = '', status = 'all' } = {}) {
    const conditions = ['cep.schedule_id = ?']
    const params = [scheduleId]

    if (search) {
      const like = `%${search}%`
      conditions.push('(s.full_name LIKE ? OR s.nis LIKE ? OR s.nisn LIKE ?)')
      params.push(like, like, like)
    }

    if (status === 'approved') {
      conditions.push('cep.is_approved = 1')
    } else if (status === 'unapproved') {
      conditions.push('cep.is_approved = 0')
    }

    const query = `
      SELECT
        cep.id AS participantId,
        cep.schedule_id AS scheduleId,
        cep.student_id AS studentId,
        s.full_name AS studentName,
        s.nis,
        s.nisn,
        COALESCE(c_hist.name, c_part.name, '-') AS className,
        cep.participant_status,
        cep.is_eligible,
        cep.is_approved,
        cep.approved_by,
        cep.approved_at,
        u_app.name AS approvedByName
      FROM cbt_exam_participants cep
      JOIN students s ON cep.student_id = s.id
      LEFT JOIN classes c_part ON cep.class_id = c_part.id
      LEFT JOIN academic_years ay ON ay.is_active = 1
      LEFT JOIN student_class_history sch ON s.id = sch.student_id AND sch.academic_year_id = ay.id
      LEFT JOIN classes c_hist ON sch.class_id = c_hist.id
      LEFT JOIN users u_app ON cep.approved_by = u_app.id
      WHERE ${conditions.join(' AND ')}
      ORDER BY s.full_name ASC
    `
    const [rows] = await pool.query(query, params)
    return rows
  },

  /**
   * Find a single participant by ID.
   */
  async findParticipantById(participantId) {
    const [rows] = await pool.query(
      `
      SELECT
        cep.id AS participantId,
        cep.schedule_id AS scheduleId,
        cep.student_id AS studentId,
        cep.is_approved,
        cep.approved_by,
        cep.approved_at,
        u_app.name AS approvedByName
      FROM cbt_exam_participants cep
      LEFT JOIN users u_app ON cep.approved_by = u_app.id
      WHERE cep.id = ?
      `,
      [participantId]
    )
    return rows[0] || null
  },

  /**
   * Update approval status for a single participant.
   */
  async updateParticipantApproval(participantId, isApproved, adminUserId) {
    if (isApproved) {
      await pool.query(
        `UPDATE cbt_exam_participants
         SET is_approved = 1, approved_by = ?, approved_at = NOW()
         WHERE id = ?`,
        [adminUserId, participantId]
      )
    } else {
      await pool.query(
        `UPDATE cbt_exam_participants
         SET is_approved = 0, approved_by = NULL, approved_at = NULL
         WHERE id = ?`,
        [participantId]
      )
    }
    return this.findParticipantById(participantId)
  },

  /**
   * Bulk update approval status for participants in a schedule using a transaction.
   * Validates that all participantIds belong to the given scheduleId.
   */
  async bulkUpdateScheduleApproval(scheduleId, participantIds, isApproved, adminUserId) {
    const uniqueIds = [...new Set(participantIds)]
    const connection = await pool.getConnection()
    try {
      await connection.beginTransaction()

      const [schedules] = await connection.query(
        'SELECT id FROM cbt_exam_schedules WHERE id = ?',
        [scheduleId]
      )
      if (schedules.length === 0) {
        const err = new Error('Jadwal ujian tidak ditemukan.')
        err.status = 404
        throw err
      }

      const [validRows] = await connection.query(
        'SELECT id FROM cbt_exam_participants WHERE schedule_id = ? AND id IN (?)',
        [scheduleId, uniqueIds]
      )

      if (validRows.length !== uniqueIds.length) {
        const err = new Error('Sebagian peserta tidak terdaftar pada jadwal ujian ini.')
        err.status = 400
        throw err
      }

      if (isApproved) {
        await connection.query(
          `UPDATE cbt_exam_participants
           SET is_approved = 1, approved_by = ?, approved_at = NOW()
           WHERE schedule_id = ? AND id IN (?)`,
          [adminUserId, scheduleId, uniqueIds]
        )
      } else {
        await connection.query(
          `UPDATE cbt_exam_participants
           SET is_approved = 0, approved_by = NULL, approved_at = NULL
           WHERE schedule_id = ? AND id IN (?)`,
          [scheduleId, uniqueIds]
        )
      }

      await connection.commit()
      return {
        updatedCount: uniqueIds.length,
        isApproved: isApproved ? 1 : 0,
      }
    } catch (error) {
      await connection.rollback()
      throw error
    } finally {
      connection.release()
    }
  },

  /**
   * List all students who are registered in cbt_exam_participants with approval summary.
   */
  async findAllStudents({ search = '', status = 'all' } = {}) {
    const conditions = []
    const params = []

    if (search) {
      const like = `%${search}%`
      conditions.push('(s.full_name LIKE ? OR s.nis LIKE ? OR s.nisn LIKE ? OR COALESCE(c_hist.name, c_part.name) LIKE ?)')
      params.push(like, like, like, like)
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''

    let havingClause = ''
    if (status === 'approved') {
      havingClause = 'HAVING unapprovedCount = 0 AND totalSchedules > 0'
    } else if (status === 'unapproved') {
      havingClause = 'HAVING approvedCount = 0 AND totalSchedules > 0'
    } else if (status === 'partial') {
      havingClause = 'HAVING approvedCount > 0 AND unapprovedCount > 0'
    }

    const query = `
      SELECT
        s.id AS studentId,
        s.full_name AS studentName,
        s.nis,
        s.nisn,
        COALESCE(MAX(c_hist.name), MAX(c_part.name), '-') AS className,
        COUNT(cep.id) AS totalSchedules,
        COALESCE(SUM(CASE WHEN cep.is_approved = 1 THEN 1 ELSE 0 END), 0) AS approvedCount,
        COALESCE(SUM(CASE WHEN cep.is_approved = 0 THEN 1 ELSE 0 END), 0) AS unapprovedCount
      FROM students s
      INNER JOIN cbt_exam_participants cep ON cep.student_id = s.id
      LEFT JOIN classes c_part ON cep.class_id = c_part.id
      LEFT JOIN academic_years ay ON ay.is_active = 1
      LEFT JOIN student_class_history sch ON s.id = sch.student_id AND sch.academic_year_id = ay.id
      LEFT JOIN classes c_hist ON sch.class_id = c_hist.id
      ${whereClause}
      GROUP BY s.id, s.full_name, s.nis, s.nisn
      ${havingClause}
      ORDER BY s.full_name ASC
    `
    const [rows] = await pool.query(query, params)
    return rows.map((r) => ({
      ...r,
      totalSchedules: Number(r.totalSchedules || 0),
      approvedCount: Number(r.approvedCount || 0),
      unapprovedCount: Number(r.unapprovedCount || 0),
    }))
  },

  /**
   * Get student detail and summary of their exam participations.
   */
  async findStudentById(studentId) {
    const query = `
      SELECT
        s.id AS studentId,
        s.full_name AS studentName,
        s.nis,
        s.nisn,
        COALESCE(MAX(c_hist.name), MAX(c_part.name), '-') AS className,
        COUNT(cep.id) AS totalSchedules,
        COALESCE(SUM(CASE WHEN cep.is_approved = 1 THEN 1 ELSE 0 END), 0) AS approvedCount,
        COALESCE(SUM(CASE WHEN cep.is_approved = 0 THEN 1 ELSE 0 END), 0) AS unapprovedCount
      FROM students s
      LEFT JOIN cbt_exam_participants cep ON cep.student_id = s.id
      LEFT JOIN classes c_part ON cep.class_id = c_part.id
      LEFT JOIN academic_years ay ON ay.is_active = 1
      LEFT JOIN student_class_history sch ON s.id = sch.student_id AND sch.academic_year_id = ay.id
      LEFT JOIN classes c_hist ON sch.class_id = c_hist.id
      WHERE s.id = ?
      GROUP BY s.id, s.full_name, s.nis, s.nisn
    `
    const [rows] = await pool.query(query, [studentId])
    if (rows.length === 0) return null
    const r = rows[0]
    return {
      ...r,
      totalSchedules: Number(r.totalSchedules || 0),
      approvedCount: Number(r.approvedCount || 0),
      unapprovedCount: Number(r.unapprovedCount || 0),
    }
  },

  /**
   * Get all exam schedules participated by a student, with approval status.
   */
  async findSchedulesByStudentId(studentId, { search = '', status = 'all' } = {}) {
    const conditions = ['cep.student_id = ?']
    const params = [studentId]

    if (search) {
      const like = `%${search}%`
      conditions.push('(ce.title LIKE ? OR sub.name LIKE ? OR ces.name LIKE ? OR COALESCE(t.full_name, ut.name) LIKE ?)')
      params.push(like, like, like, like)
    }

    if (status === 'approved') {
      conditions.push('cep.is_approved = 1')
    } else if (status === 'unapproved') {
      conditions.push('cep.is_approved = 0')
    }

    const query = `
      SELECT
        cep.id AS participantId,
        cep.schedule_id AS scheduleId,
        cep.student_id AS studentId,
        cep.participant_status,
        cep.is_eligible,
        cep.is_approved,
        cep.approved_by,
        cep.approved_at,
        u_app.name AS approvedByName,
        ces.name AS scheduleName,
        ces.start_at,
        ces.end_at,
        ces.duration_minutes,
        ces.status AS scheduleStatus,
        ce.id AS examId,
        ce.title AS examTitle,
        sub.id AS subjectId,
        sub.name AS subjectName,
        c.name AS className,
        COALESCE(t.full_name, ut.name, '-') AS teacherName
      FROM cbt_exam_participants cep
      JOIN cbt_exam_schedules ces ON cep.schedule_id = ces.id
      JOIN cbt_exam_assignments cea ON ces.exam_assignment_id = cea.id
      JOIN cbt_exams ce ON cea.exam_id = ce.id
      JOIN subjects sub ON cea.subject_id = sub.id
      JOIN classes c ON cea.class_id = c.id
      LEFT JOIN teachers t ON cea.teacher_id = t.id
      LEFT JOIN users ut ON t.user_id = ut.id
      LEFT JOIN users u_app ON cep.approved_by = u_app.id
      WHERE ${conditions.join(' AND ')}
      ORDER BY ces.start_at ASC, sub.name ASC
    `
    const [rows] = await pool.query(query, params)
    return rows
  },
}
