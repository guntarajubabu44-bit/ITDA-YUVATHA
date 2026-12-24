import { Router } from 'express'
import Scheme from '../models/Scheme.js'
import Training from '../models/Training.js'
import User from '../models/User.js'
import { itdas } from '../data/itdas.js'

const router = Router()

function positiveInteger(value, fallback, maximum) {
  const parsed = Number(value)
  return Number.isInteger(parsed) && parsed > 0 ? Math.min(parsed, maximum) : fallback
}

function publicOpportunity(scheme) {
  const endDate = new Date(scheme.endDate)
  const daysUntilDeadline = (endDate.getTime() - Date.now()) / 86_400_000
  const eligibleItdas = scheme.eligibility?.itdas || []

  return {
    id: String(scheme._id),
    title: scheme.title,
    summary: scheme.description,
    description: scheme.description,
    type: 'scheme',
    status: daysUntilDeadline <= 7 ? 'closing' : 'open',
    deadline: scheme.endDate,
    startDate: scheme.startDate,
    endDate: scheme.endDate,
    itdaName: eligibleItdas[0]?.name || '',
    itdaId: eligibleItdas[0]?.code || '',
    itdaIds: eligibleItdas.map((itda) => itda.code || String(itda._id)),
    category: scheme.eligibility?.categories?.[0]?.toLowerCase() || '',
    ageMin: scheme.eligibility?.ageRange?.min,
    ageMax: scheme.eligibility?.ageRange?.max,
    qualification: scheme.eligibility?.education?.[0] || 'any',
    qualifications: scheme.eligibility?.education || [],
    requiredDocuments: scheme.requiredDocuments || [],
    isDemo: false,
  }
}

router.get('/stats', async (_request, response) => {
  const [registeredYouth, activeTrainings] = await Promise.all([
    User.countDocuments({
      role: { $in: ['student', 'youth'] },
      isVerified: true,
      isActive: true,
    }),
    Training.countDocuments({}),
  ])

  return response.json({
    registeredYouth,
    activeTrainings,
    itdasCovered: itdas.filter((itda) => itda.isActive !== false).length,
    isDemo: false,
  })
})

router.get('/opportunities', async (request, response) => {
  const page = positiveInteger(request.query.page, 1, 10_000)
  const limit = positiveInteger(request.query.limit, 6, 100)
  const filter = {
    status: 'active',
    startDate: { $lte: new Date() },
    endDate: { $gte: new Date() },
  }

  if (typeof request.query.q === 'string' && request.query.q.trim()) {
    const expression = new RegExp(
      request.query.q
        .trim()
        .slice(0, 100)
        .replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
      'i',
    )
    filter.$or = [{ title: expression }, { description: expression }, { department: expression }]
  }

  const sort = request.query.sort === 'deadline' ? { endDate: 1, title: 1 } : { createdAt: -1 }
  const [total, schemes] = await Promise.all([
    Scheme.countDocuments(filter),
    Scheme.find(filter)
      .populate('eligibility.itdas', 'name code')
      .sort(sort)
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
  ])

  return response.json({
    items: schemes.map(publicOpportunity),
    pagination: { page, pageSize: limit, total, totalPages: Math.ceil(total / limit) },
    isDemo: false,
  })
})

export default router
