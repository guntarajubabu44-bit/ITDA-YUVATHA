export class IntegrationUnavailableError extends Error {
  constructor(message, code = 'INTEGRATION_UNAVAILABLE') {
    super(message);
    this.name = 'IntegrationUnavailableError';
    this.code = code;
  }
}

/**
 * Isolated partner transport with timeout, bounded retries, and a small
 * closed/open/half-open breaker. The transport is injected for test doubles.
 */
export class IntegrationAdapter {
  constructor({ name, enabled = false, timeoutMs = 2500, retries = 1, failureThreshold = 3, cooldownMs = 15000, transport = null }) {
    this.name = name;
    this.enabled = enabled;
    this.timeoutMs = timeoutMs;
    this.retries = retries;
    this.failureThreshold = failureThreshold;
    this.cooldownMs = cooldownMs;
    this.transport = transport;
    this.failures = 0;
    this.openedAt = null;
    this.probeInFlight = false;
  }

  get state() {
    if (this.openedAt === null) return 'closed';
    return Date.now() - this.openedAt >= this.cooldownMs ? 'half_open' : 'open';
  }

  async execute(operation, payload = {}) {
    if (!this.enabled) return { available: false, reason: 'disabled', data: null };
    if (typeof this.transport !== 'function') return { available: false, reason: 'unconfigured', data: null };
    if (this.state === 'open') return { available: false, reason: 'circuit_open', data: null };
    if (this.state === 'half_open' && this.probeInFlight) return { available: false, reason: 'circuit_half_open', data: null };

    const probe = this.state === 'half_open';
    if (probe) this.probeInFlight = true;
    try {
      let lastError;
      for (let attempt = 0; attempt <= this.retries; attempt += 1) {
        let timeout;
        try {
          const result = await Promise.race([
            Promise.resolve().then(() => this.transport(operation, payload)),
            new Promise((_, reject) => { timeout = setTimeout(() => reject(new IntegrationUnavailableError(`${this.name} timed out`, 'INTEGRATION_TIMEOUT')), this.timeoutMs); }),
          ]);
          this.failures = 0;
          this.openedAt = null;
          return { available: true, reason: null, data: result };
        } catch (error) {
          lastError = error;
          if (attempt < this.retries) continue;
        } finally {
          clearTimeout(timeout);
        }
      }
      this.failures += 1;
      if (probe || this.failures >= this.failureThreshold) this.openedAt = Date.now();
      return { available: false, reason: lastError?.code || 'partner_error', data: null };
    } finally {
      if (probe) this.probeInFlight = false;
    }
  }
}

export function makeStubAdapter(name, options = {}) {
  return new IntegrationAdapter({ name, ...options });
}
