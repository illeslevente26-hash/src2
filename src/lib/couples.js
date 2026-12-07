import { supabase } from './supabase'

export async function getMyCouple(userId) {
  const { data, error } = await supabase
    .from('couple_members')
    .select('couple_id, user_id, display_name')
    .eq('user_id', userId)
    .maybeSingle()

  if (error) throw error
  if (!data) return null

  const { data: couple, error: coupleError } = await supabase
    .from('couples')
    .select('invite_code')
    .eq('id', data.couple_id)
    .single()

  if (coupleError) throw coupleError

  const { data: members, error: membersError } = await supabase
    .from('couple_members')
    .select('user_id, display_name')
    .eq('couple_id', data.couple_id)

  if (membersError) throw membersError

  const partner = members?.find(member => member.user_id !== userId)

  return {
    coupleId: data.couple_id,
    displayName: data.display_name,
    inviteCode: couple.invite_code,
    partnerId: partner?.user_id || null,
    partnerName: partner?.display_name || '',
  }
}

export async function createCouple(displayName) {
  const { data, error } = await supabase.rpc('create_couple', {
    p_display_name: displayName,
  })

  if (error) throw error
  return data?.[0] || data
}

export async function joinCouple(inviteCode, displayName) {
  const { data, error } = await supabase.rpc('join_couple', {
    p_invite_code: inviteCode.trim().toUpperCase(),
    p_display_name: displayName,
  })

  if (error) throw error
  return data
}
