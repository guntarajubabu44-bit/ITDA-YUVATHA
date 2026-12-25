import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bookmark, Trash2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Button, Card, EmptyState, ErrorState, Skeleton } from '../../components/ui'
import { fetchSavedOpportunities, removeSavedOpportunity } from './api'

export default function SavedOpportunitiesPage() {
  const { t } = useTranslation()
  const client = useQueryClient()
  const query = useQuery({ queryKey: ['youth', 'saved'], queryFn: fetchSavedOpportunities })
  const remove = useMutation({ mutationFn: removeSavedOpportunity, onSuccess: () => client.invalidateQueries({ queryKey: ['youth', 'saved'] }) })
  if (query.isLoading) return <div className="container-page space-y-4 py-10" role="status" aria-label={t('styleguide.skeleton')}>{[1,2].map((id) => <Skeleton key={id} className="h-32 rounded-3xl" />)}</div>
  if (query.isError) return <div className="container-page py-10"><ErrorState title={t('errors.genericTitle')} onRetry={() => query.refetch()}>{query.error?.userMessage || t('errors.network')}</ErrorState></div>
  const items = query.data.items || []
  return <div className="container-page space-y-5 py-8 sm:py-12"><header><h1 className="text-3xl font-extrabold text-ink">Saved opportunities</h1><p className="mt-2 text-muted">These saved items contain opportunity details only.</p></header>{items.length ? <div className="grid gap-3">{items.map((item) => <Card key={item.id} className="flex flex-wrap items-center justify-between gap-4"><div><Link to={`/opportunities/${item.id}`} className="font-bold text-forest-800 hover:underline">{item.title}</Link><p className="mt-1 text-sm text-muted">{item.type} · {item.category}</p></div><Button variant="outline" disabled={remove.isPending} onClick={() => remove.mutate(item.id)}><Trash2 className="h-4 w-4"/>Remove</Button></Card>)}</div> : <EmptyState title="No saved opportunities"><Bookmark className="mx-auto mb-3 h-8 w-8 text-forest-700"/>Save an opportunity to find it here later.</EmptyState>}{remove.isError && <p role="alert" className="text-sm text-red-700">{remove.error?.userMessage || t('errors.network')}</p>}</div>
}
