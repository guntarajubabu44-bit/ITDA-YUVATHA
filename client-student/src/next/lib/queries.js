// Query hooks for the redesigned UI. Every call goes to an existing endpoint through the
// existing API modules; nothing here adds a route.
import { useQuery } from '@tanstack/react-query'
import { useAuthStore } from '../../app/store'
import {
  fetchScheme,
  fetchSchemes,
  fetchStudentApplication,
  fetchStudentApplications,
  fetchStudentProfile,
} from '../../features/schemes/api'
import { draftKey, listDrafts } from './drafts'

export const keys = {
  profile: ['student', 'profile'],
  applications: ['student', 'applications'],
  application: (id) => ['student', 'applications', id],
  schemes: ['schemes', 'public'],
  scheme: (id) => ['schemes', id],
  drafts: (userId) => ['drafts', 'apply', userId],
}

export function useProfile() {
  return useQuery({ queryKey: keys.profile, queryFn: fetchStudentProfile })
}

export function useApplications() {
  return useQuery({ queryKey: keys.applications, queryFn: fetchStudentApplications })
}

export function useApplication(id) {
  return useQuery({ queryKey: keys.application(id), queryFn: () => fetchStudentApplication(id) })
}

export function useSchemes() {
  return useQuery({ queryKey: keys.schemes, queryFn: () => fetchSchemes() })
}

export function useScheme(id) {
  return useQuery({ queryKey: keys.scheme(id), queryFn: () => fetchScheme(id) })
}

export function useApplyDrafts() {
  const userId = useAuthStore((state) => state.user?.id)
  return useQuery({
    queryKey: keys.drafts(userId),
    queryFn: async () =>
      (await listDrafts(`${draftKey('apply', userId)}:`)).map(({ value, savedAt }) => ({
        ...value,
        savedAt,
      })),
    staleTime: 0,
  })
}
