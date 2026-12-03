export type CoupleMembershipLink = {
  couple_id: string
  inviter_id: string
  accepted_by: string
}

/** Resolve a partner only from the accepted link for the requested couple. */
export function getCouplePartnerId(
  links: CoupleMembershipLink[],
  coupleId: string,
  userId: string,
): string | null {
  const link = links.find((candidate) =>
    candidate.couple_id === coupleId &&
    (candidate.inviter_id === userId || candidate.accepted_by === userId),
  )
  if (!link) return null
  return link.inviter_id === userId ? link.accepted_by : link.inviter_id
}
