export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'YUVATHA AP – Tribal Youth Opportunity Portal API',
    version: '1.0.0',
    description:
      'REST & Real-time API for matching Andhra Pradesh ITDA tribal youth (aged 18–30) with trainings, coaching, jobs, and exams.',
  },
  servers: [
    { url: 'http://localhost:5000/api/v1', description: 'Local Development' },
    { url: 'https://api.yuvatha.ap.gov.in/api/v1', description: 'Production' },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
      },
    },
    parameters: {
      AcceptLanguage: {
        name: 'Accept-Language',
        in: 'header',
        required: false,
        schema: { type: 'string', enum: ['en', 'te'], default: 'en' },
        description: 'Response message localization (English or Telugu)',
      },
    },
    schemas: {
      ErrorResponse: {
        type: 'object',
        required: ['success', 'message', 'data', 'errors'],
        properties: {
          success: { type: 'boolean', enum: [false] },
          message: { type: 'string' },
          data: { nullable: true },
          errors: { nullable: true },
          code: {
            type: 'string',
            enum: [
              'VALIDATION_ERROR',
              'UNAUTHORIZED',
              'FORBIDDEN',
              'NOT_FOUND',
              'CONFLICT',
              'RATE_LIMITED',
              'SERVER_ERROR',
            ],
          },
        },
      },
      ApiResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean' },
          message: { type: 'string' },
          data: { nullable: true },
          errors: { nullable: true },
        },
      },
      OpportunityEligibility: {
        type: 'object',
        required: ['verdict', 'checks'],
        properties: {
          verdict: { type: 'string', enum: ['eligible', 'partial', 'not_eligible'] },
          checks: {
            type: 'array',
            items: {
              type: 'object',
              required: ['key', 'passed', 'userValue', 'requiredValue', 'messageKey'],
              properties: {
                key: { type: 'string' }, passed: { type: 'boolean' }, userValue: {},
                requiredValue: {}, messageKey: { type: 'string' },
              },
            },
          },
        },
      },
      OpportunityTrustMetadata: {
        type: 'object',
        properties: {
          verifiedBy: { type: 'string', nullable: true },
          publishedAt: { type: 'string', format: 'date-time', nullable: true },
          sourceDocument: { type: 'object', nullable: true, properties: { name: { type: 'string' }, url: { type: 'string' } } },
        },
      },
      OpportunityFeedReason: {
        type: 'object',
        required: ['messageKey'],
        properties: {
          messageKey: { type: 'string', example: 'feed.matchesInterest' },
          value: { type: 'string' },
        },
      },
      OpportunityFeedPage: {
        type: 'object',
        required: ['items', 'pagination'],
        properties: {
          items: {
            type: 'array',
            items: {
              allOf: [
                { $ref: '#/components/schemas/OpportunityTrustMetadata' },
                { type: 'object', properties: {
                  _id: { type: 'string' }, title: {},
                  reasons: { type: 'array', items: { $ref: '#/components/schemas/OpportunityFeedReason' } },
                } },
              ],
            },
          },
          pagination: {
            type: 'object',
            required: ['total', 'page', 'limit', 'totalPages'],
            properties: {
              total: { type: 'integer' }, page: { type: 'integer' },
              limit: { type: 'integer' }, totalPages: { type: 'integer' },
            },
          },
        },
      },
    },
  },
  tags: [
    { name: 'Auth', description: 'Registration, OTP, sessions and profile' },
    { name: 'Health', description: 'Service & DB health checks' },
    { name: 'Locations', description: 'District, ITDA, Mandal, Village master data & dropdowns' },
    {
      name: 'Opportunities',
      description: 'Trainings, coaching, jobs, exams & eligibility preview',
    },
    { name: 'Notifications', description: 'Youth inbox, FCM tokens & admin delivery reports' },
    { name: 'Applications', description: 'Youth applications, tracking, status updates & exports' },
    { name: 'Analytics', description: 'Admin dashboard metrics & CSV/Excel/PDF reports' },
    { name: 'Admin', description: 'ITDA staff management, youth directory, exports & audit logs' },
    { name: 'Support', description: 'Help & Support tickets' },
  ],
  paths: {
    '/me/feed': {
      get: {
        tags: ['Opportunities'],
        summary: 'Get the authenticated youth personalized opportunity feed',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1 } },
          { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100 } },
        ],
        responses: {
          200: {
            description: 'Paginated feed with match reasons',
            content: { 'application/json': { schema: {
              allOf: [
                { $ref: '#/components/schemas/ApiResponse' },
                { type: 'object', properties: { data: { $ref: '#/components/schemas/OpportunityFeedPage' } } },
              ],
            } } },
          },
          401: { description: 'Authentication required' },
        },
      },
    },
    '/opportunities/eligibility-count': {
      get: {
        tags: ['Opportunities'],
        summary: 'Public count of open opportunities matching quiz answers',
        parameters: [
          { name: 'itda', in: 'query', required: true, schema: { type: 'string' } },
          { name: 'age', in: 'query', required: true, schema: { type: 'integer', minimum: 18, maximum: 30 } },
          { name: 'qualification', in: 'query', required: true, schema: { type: 'string' } },
        ],
        responses: {
          200: {
            description: 'Matching open opportunity count',
            content: { 'application/json': { schema: {
              allOf: [
                { $ref: '#/components/schemas/ApiResponse' },
                { type: 'object', properties: { data: {
                  type: 'object', required: ['count'],
                  properties: { count: { type: 'integer', minimum: 0 } },
                } } },
              ],
            } } },
          },
        },
      },
    },
    '/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Register youth after OTP verification',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: [
                  'fullName',
                  'dob',
                  'gender',
                  'mobile',
                  'password',
                  'itda',
                  'educationQualification',
                  'otp',
                ],
                properties: {
                  fullName: { type: 'string' },
                  dob: { type: 'string', format: 'date' },
                  gender: { type: 'string' },
                  mobile: { type: 'string' },
                  email: { type: 'string' },
                  password: { type: 'string' },
                  itda: { type: 'string' },
                  educationQualification: { type: 'string' },
                  otp: { type: 'string' },
                  language: { type: 'string', enum: ['en', 'te'] },
                },
              },
            },
          },
        },
        responses: {
          201: { description: 'Account created' },
          400: { description: 'Invalid registration or OTP' },
        },
      },
    },
    '/auth/otp/send': {
      post: {
        tags: ['Auth'],
        summary: 'Send a one-time password',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['mobile', 'purpose'],
                properties: {
                  mobile: { type: 'string' },
                  purpose: { type: 'string', enum: ['register', 'login', 'reset_password'] },
                },
              },
            },
          },
        },
        responses: {
          200: { description: 'OTP queued with resend cooldown' },
          429: { description: 'Resend cooldown active' },
        },
      },
    },
    '/auth/otp/verify': {
      post: {
        tags: ['Auth'],
        summary: 'Verify a one-time password',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['mobile', 'otp', 'purpose'],
                properties: {
                  mobile: { type: 'string' },
                  otp: { type: 'string' },
                  purpose: { type: 'string' },
                },
              },
            },
          },
        },
        responses: { 200: { description: 'OTP verified' } },
      },
    },
    '/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Login with mobile and password',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['identifier', 'password'],
                properties: { identifier: { type: 'string' }, password: { type: 'string' } },
              },
            },
          },
        },
        responses: { 200: { description: 'Authenticated session' } },
      },
    },
    '/auth/login/otp': {
      post: {
        tags: ['Auth'],
        summary: 'Login with mobile and OTP',
        responses: { 200: { description: 'Authenticated session' } },
      },
    },
    '/auth/refresh-token': {
      post: {
        tags: ['Auth'],
        summary: 'Rotate refresh token',
        responses: { 200: { description: 'Refreshed session' } },
      },
    },
    '/auth/logout': {
      post: {
        tags: ['Auth'],
        summary: 'Revoke session',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Logged out' } },
      },
    },
    '/auth/forgot-password': {
      post: {
        tags: ['Auth'],
        summary: 'Start password reset',
        responses: { 200: { description: 'Reset OTP sent' } },
      },
    },
    '/auth/reset-password': {
      post: {
        tags: ['Auth'],
        summary: 'Reset password using OTP',
        responses: { 200: { description: 'Password reset' } },
      },
    },
    '/users/me': {
      get: {
        tags: ['Auth'],
        summary: 'Get current user profile',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Current profile' } },
      },
      put: {
        tags: ['Auth'],
        summary: 'Update current user profile',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Updated profile' } },
      },
      patch: {
        tags: ['Auth'],
        summary: 'Update current user profile',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Updated profile' } },
      },
    },
    '/users/me/notification-preferences': {
      patch: {
        tags: ['Notifications'],
        summary: 'Update notification preferences',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Updated preferences' } },
      },
    },
    '/users/me/device-tokens': {
      post: {
        tags: ['Notifications'],
        summary: 'Register own device token',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Token registered' } },
      },
      delete: {
        tags: ['Notifications'],
        summary: 'Remove own device token',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Token removed' } },
      },
    },
    '/stats': {
      get: {
        tags: ['Analytics'],
        summary: 'Get public dashboard statistics',
        responses: { 200: { description: 'Public counters' } },
      },
    },
    '/itdas/search': {
      get: {
        tags: ['Locations'],
        summary: 'Search ITDAs',
        responses: { 200: { description: 'Matching ITDAs' } },
      },
    },
    '/itdas/{id}': {
      get: {
        tags: ['Locations'],
        summary: 'Get ITDA details',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'ITDA detail' } },
      },
      put: {
        tags: ['Locations'],
        summary: 'Update ITDA',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Updated ITDA' } },
      },
      patch: {
        tags: ['Locations'],
        summary: 'Update ITDA',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Updated ITDA' } },
      },
      delete: {
        tags: ['Locations'],
        summary: 'Delete ITDA',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Deleted ITDA' } },
      },
    },
    '/mandals': {
      get: {
        tags: ['Locations'],
        summary: 'List mandals',
        responses: { 200: { description: 'Paginated mandals' } },
      },
      post: {
        tags: ['Locations'],
        summary: 'Create mandal',
        security: [{ bearerAuth: [] }],
        responses: { 201: { description: 'Created mandal' } },
      },
    },
    '/villages': {
      get: {
        tags: ['Locations'],
        summary: 'List villages',
        responses: { 200: { description: 'Paginated villages' } },
      },
      post: {
        tags: ['Locations'],
        summary: 'Create village',
        security: [{ bearerAuth: [] }],
        responses: { 201: { description: 'Created village' } },
      },
    },
    '/applications/me/{id}': {
      get: {
        tags: ['Applications'],
        summary: 'Get one of my applications',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Application detail' } },
      },
    },
    '/notifications/{id}/unread': {
      patch: {
        tags: ['Notifications'],
        summary: 'Mark notification unread',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Notification marked unread' } },
      },
    },
    '/notifications/{id}': {
      delete: {
        tags: ['Notifications'],
        summary: 'Delete own notification',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Notification deleted' } },
      },
    },
    '/admin/youth/{id}': {
      get: {
        tags: ['Admin'],
        summary: 'Get youth profile within admin scope',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          200: { description: 'Youth detail' },
          403: { description: 'Outside ITDA scope' },
        },
      },
    },
    '/health': {
      get: {
        tags: ['Health'],
        summary: 'Service health check',
        responses: { 200: { description: 'Healthy response' } },
      },
    },
    '/districts': {
      get: {
        tags: ['Locations'],
        summary: 'List districts (public dropdown)',
        responses: { 200: { description: 'Paginated districts' } },
      },
      post: {
        tags: ['Locations'],
        summary: 'Create district (state_admin / super_admin)',
        security: [{ bearerAuth: [] }],
        responses: { 201: { description: 'District created' } },
      },
    },
    '/itdas': {
      get: {
        tags: ['Locations'],
        summary: 'List ITDAs (public dropdown)',
        responses: { 200: { description: 'Paginated ITDAs' } },
      },
    },
    '/itdas/{id}/mandals': {
      get: {
        tags: ['Locations'],
        summary: 'List mandals under an ITDA',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Paginated mandals' } },
      },
    },
    '/mandals/{id}/villages': {
      get: {
        tags: ['Locations'],
        summary: 'List villages under a mandal',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Paginated villages' } },
      },
    },
    '/opportunities': {
      get: {
        tags: ['Opportunities'],
        summary: 'List published opportunities with search & filters',
        responses: { 200: { description: 'Paginated opportunities' } },
      },
      post: {
        tags: ['Opportunities'],
        summary: 'Create opportunity (ITDA-scoped admin)',
        security: [{ bearerAuth: [] }],
        responses: { 201: { description: 'Opportunity created' } },
      },
    },
    '/opportunities/recommended': {
      get: {
        tags: ['Opportunities'],
        summary: 'Recommended opportunities for authenticated youth',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Ranked matching opportunities' } },
      },
    },
    '/opportunities/{id}/eligibility': {
      get: {
        tags: ['Opportunities'],
        summary: 'Check eligibility using the authenticated youth profile',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          200: {
            description: 'Server-computed eligibility verdict and checks',
            content: { 'application/json': { schema: {
              allOf: [
                { $ref: '#/components/schemas/ApiResponse' },
                { type: 'object', properties: { data: { $ref: '#/components/schemas/OpportunityEligibility' } } },
              ],
            } } },
          },
          401: { description: 'Authentication required' },
          404: { description: 'Opportunity or profile not found' },
        },
      },
    },
    '/opportunities/{id}/report': {
      post: {
        tags: ['Support'],
        summary: 'Report a scam, incorrect, or misleading opportunity notice',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', required: ['reason', 'details'], properties: { reason: { type: 'string', enum: ['scam', 'incorrect_notice', 'misleading', 'other'] }, details: { type: 'string', minLength: 10, maxLength: 2000 } } } } } },
        responses: {
          201: {
            description: 'Support ticket created',
            content: { 'application/json': { schema: {
              allOf: [
                { $ref: '#/components/schemas/ApiResponse' },
                { type: 'object', properties: { data: {
                  type: 'object', required: ['ticketNumber', 'received'],
                  properties: { ticketNumber: { type: 'string' }, received: { type: 'boolean', enum: [true] } },
                } } },
              ],
            } } },
          },
          404: { description: 'Opportunity not found' },
        },
      },
    },
    '/opportunities/preview-eligibility': {
      post: {
        tags: ['Opportunities'],
        summary: 'Preview eligible youth count before publishing',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Eligible count & demographic breakdown' } },
      },
    },
    '/opportunities/{id}/attachments': {
      post: {
        tags: ['Opportunities'],
        summary: 'Upload PDF attachments for an opportunity',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 201: { description: 'PDF attachments uploaded' } },
      },
    },
    '/notifications': {
      get: {
        tags: ['Notifications'],
        summary: 'List youth in-app notifications',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Paginated notifications & unreadCount' } },
      },
    },
    '/notifications/unread-count': {
      get: {
        tags: ['Notifications'],
        summary: 'Get unread notification count',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Unread count' } },
      },
    },
    '/notifications/{id}/read': {
      patch: {
        tags: ['Notifications'],
        summary: 'Mark notification read',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Notification marked read' } },
      },
    },
    '/notifications/read-all': {
      patch: {
        tags: ['Notifications'],
        summary: 'Mark all notifications read',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'All notifications marked read' } },
      },
    },
    '/notifications/device-tokens': {
      post: {
        tags: ['Notifications'],
        summary: 'Register FCM device token',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Device token registered' } },
      },
      delete: {
        tags: ['Notifications'],
        summary: 'Remove FCM device token',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Device token removed' } },
      },
    },
    '/notifications/admin/opportunities/{id}/report': {
      get: {
        tags: ['Notifications'],
        summary: 'Admin notification delivery report per opportunity',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Channel delivery & read counts' } },
      },
    },
    '/notifications/admin/opportunities/{id}/resend-failed': {
      post: {
        tags: ['Notifications'],
        summary: 'Re-queue failed notification deliveries',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Failed notifications re-queued' } },
      },
    },
    '/applications/opportunities/{opportunityId}': {
      post: {
        tags: ['Applications'],
        summary: 'Youth apply to opportunity (eligibility re-check + dedupe)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'opportunityId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: { 201: { description: 'Application submitted' } },
      },
      get: {
        tags: ['Applications'],
        summary: 'Admin list applicants for opportunity (ITDA-scoped)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'opportunityId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: { 200: { description: 'Paginated applicants' } },
      },
    },
    '/applications/me': {
      get: {
        tags: ['Applications'],
        summary: 'View my applications',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Paginated youth applications' } },
      },
    },
    '/applications/me/{id}/withdraw': {
      patch: {
        tags: ['Applications'],
        summary: 'Withdraw my application',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Application withdrawn' } },
      },
    },
    '/applications/opportunities/{opportunityId}/bulk-status': {
      patch: {
        tags: ['Applications'],
        summary: 'Admin bulk update application statuses & notify youth',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'opportunityId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: { 200: { description: 'Bulk status updated' } },
      },
    },
    '/applications/opportunities/{opportunityId}/export': {
      get: {
        tags: ['Applications'],
        summary: 'Export opportunity applicants CSV',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'opportunityId', in: 'path', required: true, schema: { type: 'string' } },
        ],
        responses: { 200: { description: 'CSV download' } },
      },
    },
    '/analytics/dashboard': {
      get: {
        tags: ['Analytics'],
        summary: 'Admin analytics dashboard overview (Redis cached)',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Aggregated dashboard metrics' } },
      },
    },
    '/analytics/placements': {
      get: {
        tags: ['Analytics'],
        summary: 'ITDA-wise employment & placement statistics',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Placement statistics' } },
      },
    },
    '/analytics/reports/export': {
      get: {
        tags: ['Analytics'],
        summary: 'Download analytics report as CSV, XLSX, or PDF',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'format', in: 'query', schema: { type: 'string', enum: ['csv', 'xlsx', 'pdf'] } },
          {
            name: 'type',
            in: 'query',
            schema: { type: 'string', enum: ['overview', 'placement', 'demographics', 'funnel'] },
          },
        ],
        responses: { 200: { description: 'Report file download' } },
      },
    },
    '/admin/staff': {
      post: {
        tags: ['Admin'],
        summary: 'Create ITDA admin or officer (state_admin / super_admin)',
        security: [{ bearerAuth: [] }],
        responses: { 201: { description: 'Staff created' } },
      },
      get: {
        tags: ['Admin'],
        summary: 'List ITDA admins & officers',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Paginated staff list' } },
      },
    },
    '/admin/staff/{id}/status': {
      patch: {
        tags: ['Admin'],
        summary: 'Enable or disable ITDA admin/officer',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Staff status updated' } },
      },
    },
    '/admin/youth': {
      get: {
        tags: ['Admin'],
        summary: 'List youth with ITDA, mandal, age, qualification & gender filters',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Paginated youth list' } },
      },
    },
    '/admin/youth/counts-by-itda': {
      get: {
        tags: ['Admin'],
        summary: 'Registered youth count per ITDA',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'ITDA youth counts' } },
      },
    },
    '/admin/youth/export': {
      get: {
        tags: ['Admin'],
        summary: 'Export youth list as CSV or Excel (.xlsx)',
        security: [{ bearerAuth: [] }],
        parameters: [
          { name: 'format', in: 'query', schema: { type: 'string', enum: ['csv', 'xlsx'] } },
        ],
        responses: { 200: { description: 'CSV/XLSX file download' } },
      },
    },
    '/admin/audit-logs': {
      get: {
        tags: ['Admin'],
        summary: 'Query admin audit logs (ITDA-scoped)',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Paginated audit logs' } },
      },
    },
    '/support/tickets': {
      post: {
        tags: ['Support'],
        summary: 'Youth create Help & Support ticket',
        security: [{ bearerAuth: [] }],
        responses: { 201: { description: 'Support ticket created' } },
      },
    },
    '/support/tickets/me': {
      get: {
        tags: ['Support'],
        summary: 'Youth list own support tickets',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Paginated tickets' } },
      },
    },
    '/support/tickets/admin': {
      get: {
        tags: ['Support'],
        summary: 'Admin list ITDA-scoped support tickets',
        security: [{ bearerAuth: [] }],
        responses: { 200: { description: 'Paginated admin tickets' } },
      },
    },
    '/support/tickets/admin/{id}/respond': {
      post: {
        tags: ['Support'],
        summary: 'Admin respond to support ticket',
        security: [{ bearerAuth: [] }],
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'Response added' } },
      },
    },
  },
};
