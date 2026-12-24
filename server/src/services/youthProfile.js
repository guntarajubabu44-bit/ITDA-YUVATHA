export function isYouthProfileComplete(user, profile) {
  const saved = profile?.profileData || {}
  return Boolean(
    (saved.dateOfBirth || profile?.dob || user.dateOfBirth) &&
    (saved.gender || profile?.gender || user.gender) &&
    (saved.district || profile?.district || user.district) &&
    (saved.itdaId || profile?.itdaId || user.itdaId) &&
    (saved.mandalId || saved.mandal || profile?.mandal || user.mandalId || user.mandal) &&
    (saved.villageId || saved.village || profile?.village || user.villageId || user.village) &&
    (saved.qualification || saved.education || profile?.education || user.qualification) &&
    (saved.category || profile?.category) &&
    (saved.address || profile?.address) &&
    (saved.interests?.length || profile?.interests?.length || user.interests?.length),
  )
}
