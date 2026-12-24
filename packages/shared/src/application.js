export const userRoles = ['student', 'itda_admin', 'state_admin', 'super_admin']

export const applicationStatuses = [
  'submitted',
  'under_itda_review',
  'itda_verified',
  'itda_rejected',
  'state_approved',
  'state_rejected',
  'more_info_needed',
  'withdrawn',
]

export const applicationTransitions = Object.freeze({
  submitted: ['under_itda_review', 'withdrawn'],
  under_itda_review: ['itda_verified', 'itda_rejected', 'more_info_needed'],
  itda_verified: ['state_approved', 'state_rejected'],
  more_info_needed: ['submitted', 'withdrawn'],
})

export function isValidApplicationTransition(fromStatus, toStatus) {
  return applicationTransitions[fromStatus]?.includes(toStatus) || false
}

export function assertValidApplicationTransition(fromStatus, toStatus) {
  if (!isValidApplicationTransition(fromStatus, toStatus)) {
    const error = new Error(`Application status cannot change from ${fromStatus} to ${toStatus}.`)
    error.status = 409
    throw error
  }
}

// ---------------------------------------------------------------------------------------------
// Workflow extension (additive). The lists and map above are frozen by characterization tests
// and keep driving every existing route. The values below add states and transitions used only
// by the new routes; every legacy transition is still allowed, with the same 409 error.

export const workflowExtensionStatuses = [
  'draft',
  'returned_to_itda',
  'appealed',
  'sanctioned',
  'payment_initiated',
  'paid',
  'payment_failed',
]

export const allApplicationStatuses = Object.freeze([
  ...applicationStatuses,
  ...workflowExtensionStatuses,
])

// Transitions that did not exist before the extension. None of them starts from a status and
// ends in a status that a legacy route already moves between.
export const newApplicationTransitions = Object.freeze({
  draft: ['submitted', 'withdrawn'],
  under_itda_review: ['withdrawn'],
  itda_verified: ['returned_to_itda', 'withdrawn'],
  returned_to_itda: ['under_itda_review', 'withdrawn'],
  itda_rejected: ['appealed'],
  state_rejected: ['appealed'],
  appealed: ['returned_to_itda', 'state_approved', 'state_rejected'],
  state_approved: ['sanctioned'],
  sanctioned: ['payment_initiated'],
  payment_initiated: ['paid', 'payment_failed'],
  payment_failed: ['payment_initiated'],
})

export const extendedApplicationTransitions = Object.freeze(
  Object.fromEntries(
    allApplicationStatuses
      .map((status) => [
        status,
        [
          ...new Set([
            ...(applicationTransitions[status] || []),
            ...(newApplicationTransitions[status] || []),
          ]),
        ],
      ])
      .filter(([, destinations]) => destinations.length),
  ),
)

export function isValidExtendedTransition(fromStatus, toStatus) {
  return extendedApplicationTransitions[fromStatus]?.includes(toStatus) || false
}

export function assertValidExtendedTransition(fromStatus, toStatus) {
  if (!isValidExtendedTransition(fromStatus, toStatus)) {
    const error = new Error(`Application status cannot change from ${fromStatus} to ${toStatus}.`)
    error.status = 409
    throw error
  }
}
