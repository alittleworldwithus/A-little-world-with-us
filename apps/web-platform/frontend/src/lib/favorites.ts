/**
 * Favorites / Gift Data Management
 */

import { getCoupleStatus } from './couples'
import { supabase } from './supabase'

export type FavoriteCategory = 'size' | 'wishlist' | 'gift_ideas' | 'favorites'

export interface FavoriteItem {
  id: string
  user_id: string
  couple_id: string | null
  category: FavoriteCategory
  item_name: string
  item_value: string | null
  item_url: string | null
  notes: string | null
  created_at: string
  updated_at: string
}

type FavoriteRow = {
  id: string
  couple_id: string | null
  user_id: string
  item_type: string
  item_id: string
  created_at: string
}

function encodeFavoritePayload(item: {
  item_name: string
  item_value?: string | null
  item_url?: string | null
  notes?: string | null
}): string {
  return JSON.stringify({
    item_name: item.item_name,
    item_value: item.item_value ?? null,
    item_url: item.item_url ?? null,
    notes: item.notes ?? null,
  })
}

function mapFavoriteRow(row: FavoriteRow): FavoriteItem {
  let item_name = row.item_id
  let item_value: string | null = null
  let item_url: string | null = null
  let notes: string | null = null

  if (row.item_id.startsWith('{')) {
    try {
      const parsed = JSON.parse(row.item_id) as {
        item_name?: string
        item_value?: string | null
        item_url?: string | null
        notes?: string | null
      }
      if (typeof parsed.item_name === 'string') item_name = parsed.item_name
      item_value = typeof parsed.item_value === 'string' ? parsed.item_value : null
      item_url = typeof parsed.item_url === 'string' ? parsed.item_url : null
      notes = typeof parsed.notes === 'string' ? parsed.notes : null
    } catch {
      // Fallback to raw item_id text
    }
  }

  return {
    id: row.id,
    user_id: row.user_id,
    couple_id: row.couple_id,
    category: row.item_type as FavoriteCategory,
    item_name,
    item_value,
    item_url,
    notes,
    created_at: row.created_at,
    updated_at: row.created_at,
  }
}

export async function getFavorites(category?: FavoriteCategory): Promise<FavoriteItem[]> {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return []

  let query = supabase
    .from('favorites')
    .select('id,couple_id,user_id,item_type,item_id,created_at')
    .eq('user_id', user.id)
    .order('created_at', { ascending: true })

  if (category) {
    query = query.eq('item_type', category)
  }

  const { data, error } = await query
  if (error) return []

  return ((data ?? []) as FavoriteRow[]).map(mapFavoriteRow)
}

export async function getPartnerFavorites(category?: FavoriteCategory): Promise<FavoriteItem[]> {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return []

  const coupleStatus = await getCoupleStatus()
  const coupleId = coupleStatus.status === 'accepted' ? coupleStatus.couple?.id ?? coupleStatus.invite?.couple_id ?? null : null
  if (!coupleId) return []

  let query = supabase
    .from('favorites')
    .select('id,couple_id,user_id,item_type,item_id,created_at')
    .eq('couple_id', coupleId)
    .neq('user_id', user.id)
    .order('created_at', { ascending: true })

  if (category) {
    query = query.eq('item_type', category)
  }

  const { data, error } = await query
  if (error) return []

  return ((data ?? []) as FavoriteRow[]).map(mapFavoriteRow)
}

export async function addFavorite(
  category: FavoriteCategory,
  item_name: string,
  item_value?: string,
  item_url?: string,
  notes?: string
): Promise<FavoriteItem> {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Not authenticated')

  const coupleStatus = await getCoupleStatus()
  const coupleId = coupleStatus.status === 'accepted' ? coupleStatus.couple?.id ?? coupleStatus.invite?.couple_id ?? null : null
  if (!coupleId) throw new Error('Please link with your partner first.')

  const { data, error } = await supabase
    .from('favorites')
    .insert({
      user_id: user.id,
      couple_id: coupleId,
      item_type: category,
      item_id: encodeFavoritePayload({ item_name, item_value, item_url, notes }),
    })
    .select('id,couple_id,user_id,item_type,item_id,created_at')
    .single()

  if (error) throw error
  return mapFavoriteRow(data as FavoriteRow)
}

export async function updateFavorite(
  id: string,
  updates: Partial<FavoriteItem>
): Promise<FavoriteItem> {
  const { data: existing, error: existingError } = await supabase
    .from('favorites')
    .select('id,couple_id,user_id,item_type,item_id,created_at')
    .eq('id', id)
    .single()
  if (existingError) throw existingError

  const current = mapFavoriteRow(existing as FavoriteRow)
  const { data, error } = await supabase
    .from('favorites')
    .update({
      item_type: updates.category ?? current.category,
      item_id: encodeFavoritePayload({
        item_name: updates.item_name ?? current.item_name,
        item_value: updates.item_value !== undefined ? updates.item_value : current.item_value,
        item_url: updates.item_url !== undefined ? updates.item_url : current.item_url,
        notes: updates.notes !== undefined ? updates.notes : current.notes,
      }),
    })
    .eq('id', id)
    .select('id,couple_id,user_id,item_type,item_id,created_at')
    .single()

  if (error) throw error
  return mapFavoriteRow(data as FavoriteRow)
}

export async function deleteFavorite(id: string): Promise<void> {
  const { error } = await supabase.from('favorites').delete().eq('id', id)
  if (error) throw error
}
