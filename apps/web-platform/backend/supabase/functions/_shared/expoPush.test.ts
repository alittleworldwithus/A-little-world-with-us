import { assertEquals } from 'https://deno.land/std@0.224.0/assert/mod.ts'
import { expoTicketsDelivered } from './expoPush.ts'

Deno.test('accepts successful Expo tickets only when every message has a ticket', () => {
  assertEquals(expoTicketsDelivered({ data: [{ status: 'ok' }, { status: 'ok' }] }, 2), true)
  assertEquals(expoTicketsDelivered({ data: [{ status: 'ok' }] }, 2), false)
  assertEquals(expoTicketsDelivered({ data: [{ status: 'ok' }, { status: 'error' }] }, 2), false)
  assertEquals(expoTicketsDelivered({ data: [{ status: 'ok' }] }, 1), true)
  assertEquals(expoTicketsDelivered({ data: { status: 'ok' } }, 1), true)
  assertEquals(expoTicketsDelivered({ data: [] }, 1), false)
})
