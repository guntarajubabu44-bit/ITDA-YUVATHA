import { connectDB, disconnectDB } from '../config/db.js';
import { logger } from '../config/logger.js';
import { seedLocations } from './location.seeder.js';
import { seedSuperAdmin } from './superAdmin.seeder.js';

/**
 * Entry point for database seeders (Locations + Super Admin).
 */
async function runSeeders() {
  try {
    await connectDB();
    await seedLocations();
    await seedSuperAdmin();
    logger.info('All seeders completed successfully');
  } catch (error) {
    logger.error('Seeder failed', { error: error.message });
    process.exitCode = 1;
  } finally {
    await disconnectDB();
  }
}

runSeeders();
