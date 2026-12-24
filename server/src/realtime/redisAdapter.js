import { logger } from '../utils/logger.js'

// Lets several API instances share Socket.IO rooms, so an event emitted by one instance
// reaches sockets connected to another. Loaded only when SOCKET_REDIS_ADAPTER=true.
export async function attachRedisAdapter(io, { url }) {
  const [{ createAdapter }, { createClient }] = await Promise.all([
    import('@socket.io/redis-adapter'),
    import('redis'),
  ])
  const publisher = createClient({ url })
  const subscriber = publisher.duplicate()
  for (const [name, client] of [
    ['publisher', publisher],
    ['subscriber', subscriber],
  ]) {
    // Never log the URL: it may hold a password.
    client.on('error', (error) => logger.error(`Redis ${name} error.`, { message: error.message }))
  }
  await Promise.all([publisher.connect(), subscriber.connect()])
  io.adapter(createAdapter(publisher, subscriber))
  logger.info('Socket.IO is using the Redis adapter.')
  return async () => {
    await Promise.allSettled([publisher.quit(), subscriber.quit()])
  }
}
