import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts'
import { getCouplePartnerId } from './couplePartner.ts'

const links = [
  { couple_id: 'couple-a', inviter_id: 'user-a', accepted_by: 'user-b' },
  { couple_id: 'couple-b', inviter_id: 'user-c', accepted_by: 'user-d' },
]

Deno.test('resolves the partner only within the requested couple', () => {
  assertEquals(getCouplePartnerId(links, 'couple-a', 'user-a'), 'user-b')
  assertEquals(getCouplePartnerId(links, 'couple-a', 'user-b'), 'user-a')
  assertEquals(getCouplePartnerId(links, 'couple-b', 'user-a'), null)
  assertEquals(getCouplePartnerId(links, 'missing-couple', 'user-a'), null)
})
