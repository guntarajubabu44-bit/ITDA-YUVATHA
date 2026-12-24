import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';

const UPLOAD_ROOT = path.resolve(process.cwd(), 'uploads');

function sanitizeFilename(originalName = 'document.pdf') {
  const base = path.basename(originalName, path.extname(originalName));
  const cleaned = base.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 60) || 'document';
  const suffix = crypto.randomBytes(6).toString('hex');
  return `${Date.now()}-${suffix}-${cleaned}.pdf`;
}

/**
 * Uploads a PDF buffer using the configured storage provider.
 * Uses safe local disk storage when running locally or when cloud credentials are absent.
 */
export async function uploadPdf(file, folder = 'opportunities') {
  const provider = env.storage.provider;
  const filename = sanitizeFilename(file.originalname);

  const hasCloudinaryConfig =
    provider === 'cloudinary' &&
    env.storage.cloudinaryCloudName &&
    env.storage.cloudinaryApiKey &&
    env.storage.cloudinaryApiSecret;

  const hasS3Config =
    provider === 's3' &&
    env.storage.awsAccessKeyId &&
    env.storage.awsSecretAccessKey &&
    env.storage.awsS3Bucket;

  // Placeholder hook for Cloudinary / S3 SDKs when credentials are provided in production
  if (hasCloudinaryConfig || hasS3Config) {
    logger.info(
      `Storage provider "${provider}" configured; writing local mirror until SDK adapter is wired`,
      {
        folder,
        filename,
      }
    );
  }

  const targetDir = path.join(UPLOAD_ROOT, folder);
  await fs.mkdir(targetDir, { recursive: true });
  const targetPath = path.join(targetDir, filename);
  await fs.writeFile(targetPath, file.buffer);

  return {
    filename,
    originalName: file.originalname,
    url: `/uploads/${folder}/${filename}`,
    publicId: `${folder}/${filename}`,
    mimeType: file.mimetype || 'application/pdf',
    size: file.size,
    sha256: crypto.createHash('sha256').update(file.buffer).digest('hex'),
    provider: 'local',
    uploadedAt: new Date(),
  };
}

/**
 * Deletes a stored PDF attachment if present on disk.
 */
export async function deletePdf(attachment) {
  if (!attachment?.publicId) return;

  if (attachment.provider === 'local') {
    const filePath = path.resolve(UPLOAD_ROOT, attachment.publicId);
    if (!filePath.startsWith(UPLOAD_ROOT)) return;

    try {
      await fs.unlink(filePath);
    } catch (error) {
      if (error.code !== 'ENOENT') {
        logger.warn('Failed to remove local PDF file', {
          filePath,
          error: error.message,
        });
      }
    }
  }
}
