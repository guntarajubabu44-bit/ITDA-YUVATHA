import http from 'k6/http';
import { check } from 'k6';

// Run only against staging with a one-time unpublished opportunity and a seeded
// audience of 100,000 matching users. Seed accounts should have no external
// channel grants so the exercise measures matching, in-app writes, and queue
// admission without sending real messages.
export const options = {
  vus: 1,
  iterations: 1,
  thresholds: {
    http_req_failed: ['rate<0.01'],
  },
};

export default function () {
  const baseUrl = __ENV.BASE_URL;
  const token = __ENV.ADMIN_TOKEN;
  const opportunityId = __ENV.OPPORTUNITY_ID;
  if (!baseUrl || !token || !opportunityId) {
    throw new Error('Set BASE_URL, ADMIN_TOKEN, and OPPORTUNITY_ID');
  }

  const response = http.patch(
    `${baseUrl}/api/v1/opportunities/${opportunityId}/status`,
    JSON.stringify({ status: 'published' }),
    {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      tags: { scenario: 'notification-fanout-100k' },
      timeout: '10m',
    }
  );

  check(response, {
    'staging publish request succeeded': (res) => res.status >= 200 && res.status < 300,
  });
  console.log(`fanout response status=${response.status} elapsed_ms=${response.timings.duration}`);
}
