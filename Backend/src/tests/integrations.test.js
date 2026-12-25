import { jest } from '@jest/globals';
import { IntegrationAdapter, makeStubAdapter } from '../integrations/integrationAdapter.js';
import { getCuratedPartnerLinks } from '../integrations/partners.js';

describe('integration adapters', () => {
  test('disabled integrations never invoke a transport', async () => {
    const transport = jest.fn();
    const adapter = makeStubAdapter('disabled', { transport });
    await expect(adapter.execute('lookup')).resolves.toMatchObject({ available: false, reason: 'disabled' });
    expect(transport).not.toHaveBeenCalled();
  });

  test('retries bounded failures then opens breaker; core local listing read still works', async () => {
    const transport = jest.fn().mockRejectedValue(new Error('partner down'));
    const adapter = new IntegrationAdapter({ name: 'outage', enabled: true, retries: 1, failureThreshold: 1, transport });
    await expect(adapter.execute('lookup')).resolves.toMatchObject({ available: false });
    expect(transport).toHaveBeenCalledTimes(2);
    expect(adapter.state).toBe('open');
    await expect(adapter.execute('lookup')).resolves.toMatchObject({ reason: 'circuit_open' });
    expect(transport).toHaveBeenCalledTimes(2);
    await expect(getCuratedPartnerLinks({ partnerListings: [{ partner: 'ncs', label: 'Job', url: 'https://example.gov/job', enabled: true }] })).resolves.toHaveLength(1);
  });

  test('successful half-open probe closes the breaker', async () => {
    jest.useFakeTimers();
    try {
      const transport = jest.fn().mockRejectedValueOnce(new Error('down')).mockResolvedValue({ ok: true });
      const adapter = new IntegrationAdapter({ name: 'probe', enabled: true, retries: 0, failureThreshold: 1, cooldownMs: 100, transport });
      await adapter.execute('lookup');
      jest.advanceTimersByTime(101);
      await expect(adapter.execute('lookup')).resolves.toMatchObject({ available: true, data: { ok: true } });
      expect(adapter.state).toBe('closed');
    } finally {
      jest.useRealTimers();
    }
  });
});
