/**
 * Escapes special RegExp characters in user-supplied search strings.
 */
export function escapeRegex(value = '') {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Parses standard pagination, sorting, and filter options from Express req.query.
 */
export function parseListQuery(
  query = {},
  {
    allowedSortFields = ['name', 'createdAt', 'updatedAt'],
    defaultSortField = 'name',
    defaultSortOrder = 'asc',
    defaultLimit = 20,
    maxLimit = 100,
  } = {}
) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const rawLimit = Number.parseInt(query.limit, 10) || defaultLimit;
  const limit = Math.min(Math.max(1, rawLimit), maxLimit);
  const skip = (page - 1) * limit;

  let sortField = defaultSortField;
  let sortDirection = defaultSortOrder === 'desc' ? -1 : 1;

  if (typeof query.sort === 'string' && query.sort.trim()) {
    const trimmed = query.sort.trim();
    const isDesc = trimmed.startsWith('-');
    const candidate = isDesc ? trimmed.slice(1) : trimmed;
    if (allowedSortFields.includes(candidate)) {
      sortField = candidate;
      sortDirection = isDesc ? -1 : 1;
    }
  } else if (typeof query.sortBy === 'string' && allowedSortFields.includes(query.sortBy.trim())) {
    sortField = query.sortBy.trim();
    if (typeof query.sortOrder === 'string') {
      sortDirection = query.sortOrder.toLowerCase() === 'desc' ? -1 : 1;
    }
  }

  return {
    page,
    limit,
    skip,
    sort: { [sortField]: sortDirection },
  };
}

/**
 * Wraps list items with standardized pagination metadata.
 */
export function buildPaginatedResult({ items, total, page, limit }) {
  const totalPages = Math.max(1, Math.ceil(total / limit));
  return {
    items,
    pagination: {
      total,
      page,
      limit,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    },
  };
}
