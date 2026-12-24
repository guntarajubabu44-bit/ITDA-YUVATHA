import bcrypt from 'bcrypt'
import mongoose from 'mongoose'
import { emitKeypressEvents } from 'node:readline'
import { createInterface } from 'node:readline/promises'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { config } from '../src/config/env.js'
import User from '../src/models/User.js'

const adminRoles = ['super_admin', 'state_admin', 'itda_admin']

export function selectedAdminRoles(args = process.argv.slice(2)) {
  const roleFlags = args.reduce((matches, value, index) => {
    if (value === '--role') matches.push(index)
    return matches
  }, [])
  if (!roleFlags.length) return adminRoles
  if (roleFlags.length !== 1) throw new Error('Specify at most one --role.')

  const role = args[roleFlags[0] + 1]
  if (!adminRoles.includes(role)) {
    throw new Error(`Choose one role: ${adminRoles.join(', ')}.`)
  }
  return [role]
}

function accountLabel(user, index) {
  const suffix = String(user.mobile || '').replace(/\D/g, '').slice(-4)
  return `${user.role} #${index + 1} (mobile ending ${suffix || 'unknown'})`
}

function readHidden(prompt) {
  if (!process.stdin.isTTY || !process.stdout.isTTY || typeof process.stdin.setRawMode !== 'function') {
    throw new Error('Run this command in an interactive terminal so passwords are not echoed.')
  }

  emitKeypressEvents(process.stdin)
  process.stdin.resume()
  process.stdin.setRawMode(true)
  process.stdout.write(prompt)

  return new Promise((resolveValue, reject) => {
    let value = ''
    const cleanup = () => {
      process.stdin.removeListener('keypress', onKeypress)
      process.stdin.setRawMode(false)
      process.stdout.write('\n')
    }
    const onKeypress = (character, key = {}) => {
      if (key.ctrl && key.name === 'c') {
        cleanup()
        reject(new Error('Password reset cancelled.'))
        return
      }
      if (key.name === 'return' || key.name === 'enter') {
        cleanup()
        resolveValue(value)
        return
      }
      if (key.name === 'backspace') {
        value = [...value].slice(0, -1).join('')
        return
      }
      if (character && !key.ctrl && !key.meta) value += character
    }
    process.stdin.on('keypress', onKeypress)
  })
}

export async function promptLine(question, input = process.stdin, output = process.stdout) {
  const readline = createInterface({ input, output })
  try {
    return await readline.question(question)
  } finally {
    readline.close()
  }
}

async function promptPassword(label, previouslyUsedPasswords) {
  while (true) {
    const password = await readHidden(`${label} — new password (hidden): `)
    if (password.length < 12 || Buffer.byteLength(password, 'utf8') > 72) {
      process.stdout.write('Use a password of at least 12 characters and no more than 72 UTF-8 bytes.\n')
      continue
    }
    if (previouslyUsedPasswords.has(password)) {
      process.stdout.write('Use a different password for each account.\n')
      continue
    }

    const confirmation = await readHidden('Confirm new password (hidden): ')
    if (password !== confirmation) {
      process.stdout.write('Passwords did not match; try again.\n')
      continue
    }
    return password
  }
}

async function main() {
  if (!config.mongoUri) throw new Error('MONGO_URI is required in server/.env.')
  const roles = selectedAdminRoles()
  await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 10000 })

  const users = await User.find({ role: { $in: roles } })
    .select('_id role mobile isActive status')
    .sort({ role: 1, mobile: 1 })
    .lean()
  if (!users.length) {
    process.stdout.write('No administrator accounts were found. No changes made.\n')
    return
  }

  process.stdout.write(
    `This command targets ${users.length} administrator account(s) in the database configured by server/.env.\n` +
    `Selected role(s): ${roles.join(', ')}.\n` +
    'It will reset passwords, clear failed-login locks, revoke existing sessions, and preserve account status and TOTP settings.\n',
  )

  if (process.argv.includes('--dry-run')) {
    const counts = Object.fromEntries(roles.map((role) => [
      role,
      users.filter((user) => user.role === role).length,
    ]))
    process.stdout.write(`Dry run only; no changes made. Account counts: ${JSON.stringify(counts)}\n`)
    return
  }

  users.forEach((user, index) => {
    process.stdout.write(`${index + 1}. ${accountLabel(user, index)}${user.isActive && user.status !== 'blocked' ? '' : ' [inactive; reset will not reactivate]'}\n`)
  })

  const passwords = new Map()
  const usedPasswords = new Set()
  for (const [index, user] of users.entries()) {
    const password = await promptPassword(accountLabel(user, index), usedPasswords)
    passwords.set(user._id.toString(), password)
    usedPasswords.add(password)
  }

  const confirmation = roles.length === adminRoles.length
    ? `RESET ALL ${users.length} ADMIN PASSWORDS`
    : `RESET ALL ${users.length} ${roles[0].toUpperCase()} PASSWORDS`
  const typedConfirmation = await promptLine(`\nType "${confirmation}" to continue: `)
  if (typedConfirmation !== confirmation) {
    process.stdout.write('Confirmation did not match. No changes made.\n')
    return
  }

  const operations = await Promise.all(users.map(async (user) => ({
    updateOne: {
      filter: { _id: user._id, role: user.role },
      update: {
        $set: {
          passwordHash: await bcrypt.hash(passwords.get(user._id.toString()), 12),
          failedLoginAttempts: 0,
          lockUntil: null,
          refreshTokenHash: null,
        },
        $inc: { tokenVersion: 1 },
      },
    },
  })))

  const result = await User.bulkWrite(operations, { ordered: true })
  passwords.clear()
  usedPasswords.clear()
  if (result.matchedCount !== users.length) {
    throw new Error(`Updated ${result.matchedCount} of ${users.length} accounts; verify the remaining accounts before retrying.`)
  }
  process.stdout.write(
    `Reset passwords for ${result.matchedCount} account(s). Existing sessions were revoked; TOTP settings were preserved.\n`,
  )
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    await main()
  } catch (error) {
    process.stderr.write(`Admin password reset failed: ${error.message}\n`)
    if (error.message !== 'Password reset cancelled.') process.exitCode = 1
  } finally {
    if (mongoose.connection.readyState === 1) await mongoose.disconnect()
  }
}
