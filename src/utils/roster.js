import { useAuthStore } from '@/stores/auth.js'
import { useOverviewStore } from '@/stores/overview.js'
import { sb } from '@/lib/supabase.js'

/* 會員名冊：會員切換器與匯出視窗共用。
   清單沿用總覽已載入的資料；直接重新整理進來時才自己補抓名冊。 */

export const sortIds = ids => [...ids].sort((a, b) => String(a).localeCompare(String(b), 'zh-Hant', { numeric: true }))

/** 機構全部會員（已排序）。名冊還沒抓到時退回總覽資料，再不行就只有 fallback 這位 */
export function rosterIds(table, fallback = '') {
  const authStore = useAuthStore()
  const overviewStore = useOverviewStore()
  const ids = authStore.memberIdsByTable[table]?.length ? authStore.memberIdsByTable[table] : Object.keys(overviewStore.overviewAllData || {})
  return sortIds(ids.length ? ids : (fallback ? [fallback] : []))
}

/** 今日有資料的會員（已排序） */
export function todayRosterIds() {
  return sortIds(Object.keys(useOverviewStore().overviewTodayData || {}))
}

/** 名冊還沒載入時從 organizations → users 補抓一次；抓不到不擋畫面 */
export async function ensureRoster(table) {
  const authStore = useAuthStore()
  if (!table || authStore.memberIdsByTable[table]?.length) return
  try {
    let org = authStore.orgByTable[table]
    if (!org) {
      const { data } = await sb.from('organizations').select('id,org_code,org_name,table_name').eq('table_name', table).limit(1)
      org = data?.[0]
    }
    if (org) {
      const { data } = await sb.from('users').select('member_id').eq('org_id', org.id)
      const ids = [...new Set((data || []).map(r => String(r.member_id || '').trim()).filter(Boolean))]
      if (ids.length) authStore.memberIdsByTable[table] = ids
    }
  } catch { /* 名冊抓不到時仍可用目前會員 */ }
}
