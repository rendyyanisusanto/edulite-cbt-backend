-- Migration 021: Add approval fields to cbt_exam_participants
ALTER TABLE cbt_exam_participants
  ADD COLUMN is_approved TINYINT(1) NOT NULL DEFAULT 0 AFTER is_eligible,
  ADD COLUMN approved_by INT NULL DEFAULT NULL AFTER is_approved,
  ADD COLUMN approved_at DATETIME NULL DEFAULT NULL AFTER approved_by,
  ADD INDEX idx_cbt_exam_participants_approved (schedule_id, is_approved),
  ADD CONSTRAINT fk_cbt_exam_participants_approved_by
    FOREIGN KEY (approved_by) REFERENCES users(id) ON DELETE SET NULL;
