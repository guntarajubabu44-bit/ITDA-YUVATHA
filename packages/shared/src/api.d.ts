export type UserRole = 'student' | 'itda_admin' | 'state_admin' | 'super_admin'

export type ApplicationStatus =
  | 'submitted'
  | 'under_itda_review'
  | 'itda_verified'
  | 'itda_rejected'
  | 'state_approved'
  | 'state_rejected'
  | 'more_info_needed'
  | 'withdrawn'

export interface ApplicationDecisionRequest {
  decision: 'approve' | 'reject'
  remark?: string
}

export interface ApiErrorResponse {
  message: string
}
