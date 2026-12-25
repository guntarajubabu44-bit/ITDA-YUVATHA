const deliveries = [];

export async function testNotificationProvider(channel, payload) {
  const result = { provider: 'test', messageId: `test-${deliveries.length + 1}`, channel };
  deliveries.push({ channel, payload: structuredClone(payload), result });
  return result;
}

export function getTestDeliveries() {
  return deliveries.map((item) => structuredClone(item));
}

export function clearTestDeliveries() {
  deliveries.length = 0;
}
