import { supabase } from './supabase'

const TABLES = {
  events: 'events',
  items: 'shopping_items',
  purchaseHistory: 'purchase_history',
  tasks: 'tasks',
  countdown: 'countdowns',
}

const TABLE_TO_COLLECTION = Object.fromEntries(
  Object.entries(TABLES).map(([collection, table]) => [table, collection])
)

function getTable(table) {
  if (!Object.values(TABLES).includes(table)) {
    throw new Error(`Ismeretlen közös adattábla: ${table}`)
  }
  return table
}

export async function loadCoupleData(coupleId, userId = null, partnerId = null) {
  const entries = await Promise.all(
    Object.entries(TABLES).map(async ([collection, table]) => {
      const { data, error } = await supabase
        .from(table)
        .select('id, data, created_by')
        .eq('couple_id', coupleId)

      if (error) throw error
      return [collection, data || []]
    })
  )

  const rows = Object.fromEntries(entries)

  return {
    events: rows.events.map(row => row.data),
    items: rows.items.map(row => row.data),
    purchaseHistory: rows.purchaseHistory.map(row => row.data),
    tasks: rows.tasks.map(row => {
      const task = row.data || {}
      if (task.assigneeId || !row.created_by || !userId || !partnerId) return task
      const otherMemberId = row.created_by === userId ? partnerId : userId
      return {
        ...task,
        assigneeId: task.assignee === 'You' ? row.created_by : otherMemberId,
      }
    }),
    countdown: rows.countdown[0]?.data || null,
  }
}

export async function saveRecord(table, record, coupleId, userId) {
  const safeTable = getTable(table)
  if (!record?.id) throw new Error('A mentendő rekordnak szüksége van azonosítóra.')

  const { error } = await supabase
    .from(safeTable)
    .upsert({
      id: String(record.id),
      couple_id: coupleId,
      data: record,
      created_by: userId,
      updated_at: new Date().toISOString(),
    })

  if (error) throw error
}

export async function deleteRecord(table, id, coupleId) {
  const safeTable = getTable(table)
  const { error } = await supabase
    .from(safeTable)
    .delete()
    .eq('id', String(id))
    .eq('couple_id', coupleId)

  if (error) throw error
}

export function subscribeToCouple(coupleId, onChange) {
  const channel = supabase.channel(`together-couple-${coupleId}`)

  Object.entries(TABLES).forEach(([collection, table]) => {
    channel.on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table,
        filter: `couple_id=eq.${coupleId}`,
      },
      payload => {
        const row = payload.new || null
        onChange({
          collection,
          event: payload.eventType,
          record: row?.data || null,
          oldId: payload.old?.id || null,
        })
      }
    )
  })

  channel.subscribe(status => {
    if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
      console.error('Supabase Realtime kapcsolat hiba:', status)
    }
  })

  return () => {
    supabase.removeChannel(channel)
  }
}
