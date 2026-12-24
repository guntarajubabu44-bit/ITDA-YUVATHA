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
      ApiResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean' },
          message: { type: 'string' },
          data: { nullable: true },
          errors: { nullable: true },
        },
      },
    },
  },
  tags: [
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
