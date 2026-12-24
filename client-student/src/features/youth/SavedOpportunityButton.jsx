import { Bookmark, BookmarkCheck } from 'lucide-react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Button } from '../../components/ui'
import { useAuthStore } from '../../app/store'
import { fetchSavedOpportunities, removeSavedOpportunity, saveOpportunity } from './api'

export default function SavedOpportunityButton({
  opportunityId,
  compact = false,
  isClosed = false,
}) {
  const { t } = useTranslation()
  const user = useAuthStore((state) => state.user)
  const queryClient = useQueryClient()
  const savedQuery = useQuery({
    queryKey: ['youth', 'saved'],
    queryFn: fetchSavedOpportunities,
    enabled: Boolean(user),
  })
  const saved = savedQuery.data?.items?.some((item) => item.id === opportunityId) || false
  const mutation = useMutation({
    mutationFn: () =>
      saved ? removeSavedOpportunity(opportunityId) : saveOpportunity(opportunityId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['youth', 'saved'] })
      queryClient.invalidateQueries({ queryKey: ['youth', 'dashboard'] })
    },
  })

  if (isClosed && (!user || !saved)) return null

  if (!user) {
    return (
      <Link
        to="/login"
        state={{ from: { pathname: window.location.pathname } }}
        className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-forest-200 px-3 text-sm font-semibold text-forest-800 hover:bg-forest-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
      >
        <Bookmark className="h-4 w-4" aria-hidden="true" />
        {!compact && t('youth.saveOpportunity')}
      </Link>
    )
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      loading={mutation.isPending || savedQuery.isLoading}
      disabled={savedQuery.isError}
      onClick={() => mutation.mutate()}
      aria-pressed={saved}
      aria-label={t(saved ? 'youth.removeSaved' : 'youth.saveOpportunity')}
      title={t(saved ? 'youth.removeSaved' : 'youth.saveOpportunity')}
    >
      {saved ? (
        <BookmarkCheck className="h-4 w-4" aria-hidden="true" />
      ) : (
        <Bookmark className="h-4 w-4" aria-hidden="true" />
      )}
      {!compact && t(saved ? 'youth.saved' : 'youth.saveOpportunity')}
    </Button>
  )
}
