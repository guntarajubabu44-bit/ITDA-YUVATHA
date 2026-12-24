import { env } from '../config/env.js';
import { makeStubAdapter } from './integrationAdapter.js';

// No official partner endpoint, credentials, protocol, or approval is recorded
// in docs/OPEN_QUESTIONS.md. These adapters intentionally have no transport.
const adapterDefaults = { timeoutMs: env.integrations.timeoutMs, retries: env.integrations.retries };
export const naipunyam = makeStubAdapter('naipunyam', { ...adapterDefaults, enabled: env.integrations.naipunyam.enabled });
export const nationalCareerService = makeStubAdapter('national-career-service', { ...adapterDefaults, enabled: env.integrations.ncs.enabled });
export const skillIndiaDigital = makeStubAdapter('skill-india-digital', { ...adapterDefaults, enabled: env.integrations.skillIndia.enabled });
export const digiLocker = makeStubAdapter('digilocker', { ...adapterDefaults, enabled: env.integrations.digilocker.enabled });

export const partnerIntegrations = Object.freeze({
  naipunyam: {
    adapter: naipunyam,
    matchingCourses: (criteria) => naipunyam.execute('matching-courses', criteria),
    matchingJobs: (criteria) => naipunyam.execute('matching-jobs', criteria),
    syncProfile: (profile) => naipunyam.execute('profile-sync', profile),
  },
  nationalCareerService: {
    adapter: nationalCareerService,
    matchingJobs: (criteria) => nationalCareerService.execute('matching-jobs', criteria),
  },
  skillIndiaDigital: {
    adapter: skillIndiaDigital,
    courses: (criteria) => skillIndiaDigital.execute('matching-courses', criteria),
    credentials: (consent, documentTypes = []) => consent === true
      ? skillIndiaDigital.execute('verified-credentials', { documentTypes })
      : Promise.resolve({ available: false, reason: 'consent_required', data: null }),
  },
  digiLocker: {
    adapter: digiLocker,
    startDocumentImport: (consent, documentTypes = []) => consent === true
      ? digiLocker.execute('start-document-import', { documentTypes })
      : Promise.resolve({ available: false, reason: 'consent_required', data: null }),
  },
});

export async function getCuratedPartnerLinks(opportunity) {
  // Links are attached to an opportunity by an authorized publisher only after
  // verification. Partner outages cannot affect this local metadata read.
  return (opportunity?.partnerListings || []).filter((item) => item.enabled && item.url).map(({ partner, label, url }) => ({ partner, label, url }));
}
