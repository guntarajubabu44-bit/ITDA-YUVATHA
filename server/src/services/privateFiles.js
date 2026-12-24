import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises'
import { dirname, extname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { randomUUID } from 'node:crypto'
import { config } from '../config/env.js'
import { logger } from '../utils/logger.js'

const storageDirectory = resolve(dirname(fileURLToPath(import.meta.url)), '../../private-uploads')
const fileTypes = {
  'application/pdf': {
    extension: '.pdf',
    matches: (buffer) => buffer.subarray(0, 5).toString('ascii') === '%PDF-',
  },
  'image/jpeg': {
    extension: '.jpg',
    matches: (buffer) =>
      buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff,
  },
  'image/png': {
    extension: '.png',
    matches: (buffer) =>
      buffer.length >= 8 &&
      buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  },
}
let virusScanner = null

function badUpload(message) {
  const error = new Error(message)
  error.status = 400
  return error
}

export function configureVirusScanner(scanner) {
  if (typeof scanner !== 'function') throw new TypeError('Virus scanner must be a function.')
  virusScanner = scanner
}

export async function scanUploadedFile(file) {
  if (!virusScanner) {
    if (config.virusScanRequired) {
      const error = new Error('File uploads are unavailable until virus scanning is configured.')
      error.status = 503
      throw error
    }
    logger.warn('Virus scanning is not configured; an uploaded file was not scanned.')
    return { status: 'not_scanned' }
  }

  const result = await virusScanner(file.buffer, {
    mimetype: file.mimetype,
    size: file.size,
  })
  if (result?.clean === true) return { status: 'clean' }
  if (result?.clean === false) throw badUpload('The uploaded file failed the virus scan.')
  const error = new Error('The virus scanner returned an invalid result.')
  error.status = 503
  throw error
}

export async function savePrivateFile(file, allowedTypes, { maxBytes = 2 * 1024 * 1024 } = {}) {
  const type = fileTypes[file.mimetype]
  const extension = extname(file.originalname).toLowerCase()
  if (
    !file.buffer ||
    file.buffer.length > maxBytes ||
    !type ||
    !allowedTypes.includes(file.mimetype) ||
    !type.matches(file.buffer) ||
    (type.extension === '.jpg' && !['.jpg', '.jpeg'].includes(extension)) ||
    (type.extension !== '.jpg' && type.extension !== extension)
  ) {
    throw badUpload('The uploaded file type is invalid.')
  }

  await scanUploadedFile(file)
  const filename = `${randomUUID()}${type.extension}`
  await mkdir(storageDirectory, { recursive: true })
  await writeFile(join(storageDirectory, filename), file.buffer, { flag: 'wx' })
  return filename
}

export function validPrivateFilename(filename) {
  return /^[0-9a-f-]{36}\.(pdf|jpg|png)$/i.test(filename)
}

export function privateFilePath(filename) {
  if (!validPrivateFilename(filename)) throw badUpload('The requested file is invalid.')
  return join(storageDirectory, filename)
}

export function privateFileContentType(filename) {
  const extension = extname(filename).toLowerCase()
  if (extension === '.pdf') return 'application/pdf'
  if (extension === '.png') return 'image/png'
  return 'image/jpeg'
}

export async function readPrivateFile(filename) {
  try {
    return await readFile(privateFilePath(filename))
  } catch (error) {
    if (error.code === 'ENOENT') return null
    throw error
  }
}

export async function removePrivateFile(filename) {
  try {
    await unlink(privateFilePath(filename))
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
}

export const privateFileStorageDirectory = storageDirectory
