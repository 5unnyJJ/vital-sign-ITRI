import { sb } from '@/lib/supabase.js'
import { p2 } from './format.js'
import { aggregateToMinutes, filterWarmupMinutes, dropInvalid } from './math.js'

/* 生理統計分析頁的資料處理。
   一律從逐分鐘資料（已過濾暖機）統計，不從平均值反推比例；
   沒有資料的小時保留為 null，畫面上才分得出「沒戴」和「數值低」。 */

export const HR_BINS = [
  { label: '＜70 bpm', test: v => v < 70 },
  { label: '70–89 bpm', test: v => v >= 70 && v < 90 },
  { label: '90–109 bpm', test: v => v >= 90 && v < 110 },
  { label: '≥110 bpm', test: v => v >= 110 },
]
export const RR_BINS = [
  { label: '＜12 次', test: v => v < 12 },
  { label: '12–16 次', test: v => v >= 12 && v <= 16 },
  { label: '17–20 次', test: v => v > 16 && v <= 20 },
  { label: '＞20 次', test: v => v > 20 },
]
// 沿用原「動作姿態統計」的代碼對照：1、2 都是走路，3、4 都是慢跑
export const POSTURES = [
  { name: '靜止', codes: [0] },
  { name: '走路', codes: [1, 2] },
  { name: '慢跑', codes: [3, 4] },
  { name: '快跑', codes: [5] },
  { name: '躺姿', codes: [6] },
  { name: '姿勢異常', codes: [7] },
]
export function postureIndex(code) {
  if (code === null || code === undefined || code === '') return -1
  const k = parseInt(code)
  return POSTURES.findIndex(p => p.codes.includes(k))
}

export function ymd(d) { return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}` }
export function addDays(ds, n) {
  const d = new Date(ds + 'T00:00:00')
  d.setDate(d.getDate() + n)
  return ymd(d)
}
export function mmdd(ds) { return `${ds.slice(5, 7)}/${ds.slice(8, 10)}` }

/* 單日逐分鐘資料 → 統計摘要。結果很小，可以整包快取。 */
export function summarizeDay(minuteRows) {
  const hours = Array(24).fill(null)
  const hr = HR_BINS.map(() => 0), rr = RR_BINS.map(() => 0), act = POSTURES.map(() => 0)
  let hrSum = 0, hrN = 0
  minuteRows.forEach(r => {
    const h = parseInt(r.time.slice(11, 13))
    if (!hours[h]) hours[h] = { min: 0, hrSum: 0, hrN: 0, rrSum: 0, rrN: 0, act: POSTURES.map(() => 0) }
    const c = hours[h]
    c.min++
    const hb = parseFloat(r.heartbeat), br = parseFloat(r.breath)
    if (!isNaN(hb)) {
      c.hrSum += hb; c.hrN++; hrSum += hb; hrN++
      hr[HR_BINS.findIndex(b => b.test(hb))]++
    }
    if (!isNaN(br)) {
      c.rrSum += br; c.rrN++
      rr[RR_BINS.findIndex(b => b.test(br))]++
    }
    const pi = postureIndex(r.action)
    if (pi >= 0) { c.act[pi]++; act[pi]++ }
  })
  return {
    minutes: minuteRows.length,
    hourCount: hours.filter(Boolean).length,
    avgHr: hrN ? Math.round(hrSum / hrN * 10) / 10 : null,
    hours: hours.map(c => c && {
      min: c.min,
      hr: c.hrN ? Math.round(c.hrSum / c.hrN) : null,
      rr: c.rrN ? Math.round(c.rrSum / c.rrN) : null,
      act: c.act,
    }),
    hr, rr, act,
  }
}

const EMPTY_DAY = summarizeDay([])

/* 每位會員每天只抓一次；今天的資料 90 秒後重抓，其他日期不會再變。 */
const dayCache = new Map()
const TODAY_TTL = 90 * 1000

async function fetchDayRows(table, memberId, ds) {
  let all = [], page = 0
  const size = 1000
  while (true) {
    const { data, error } = await sb.from(table)
      .select('date_minute,heartbeat,heartbeat_samples,breath,action')
      .eq('member_id', memberId)
      .gte('date_minute', ds + 'T00:00:00')
      .lte('date_minute', ds + 'T23:59:59.999')
      .order('date_minute', { ascending: true })
      .range(page * size, (page + 1) * size - 1)
    if (error) throw error
    if (!data || !data.length) break
    all = all.concat(data)
    if (data.length < size) break
    page++
  }
  return all
}

export async function loadDaySummary(table, memberId, ds, todayDs) {
  const key = `${table}|${memberId}|${ds}`
  const hit = dayCache.get(key)
  if (hit && (ds !== todayDs || Date.now() - hit.ts < TODAY_TTL)) return hit.summary
  const rows = await fetchDayRows(table, memberId, ds)
  // 統計的是胸帶監測時間。這裡沒有撈單次量測欄位，dropInvalid 等於只留有心跳的分鐘
  const minutes = dropInvalid(filterWarmupMinutes(aggregateToMinutes(rows)))
  const summary = minutes.length ? summarizeDay(minutes) : EMPTY_DAY
  dayCache.set(key, { ts: Date.now(), summary })
  return summary
}

/* 一次抓多天：同時最多 6 個請求，避免 30 天一起送出被限流。 */
export async function loadDays(table, memberId, dates, todayDs, onProgress) {
  const out = {}
  let done = 0
  const queue = [...dates]
  async function worker() {
    while (queue.length) {
      const ds = queue.shift()
      out[ds] = await loadDaySummary(table, memberId, ds, todayDs)
      done++
      onProgress && onProgress(done, dates.length)
    }
  }
  await Promise.all(Array.from({ length: Math.min(6, dates.length) }, worker))
  return out
}

/* 月曆用：某月每天有沒有資料。每天一個 HEAD 計數請求，避開 PostgREST 單次 1000 筆上限。 */
export async function loadMonthDays(table, memberId, year, month) {
  const n = new Date(year, month, 0).getDate()
  const results = await Promise.all(Array.from({ length: n }, (_, i) => {
    const ds = `${year}-${p2(month)}-${p2(i + 1)}`
    return sb.from(table)
      .select('date_minute', { count: 'exact', head: true })
      .eq('member_id', memberId)
      .gte('date_minute', ds + 'T00:00:00')
      .lte('date_minute', ds + 'T23:59:59.999')
      .then(({ count, error }) => ({ ds, has: !error && count > 0 }))
  }))
  return new Set(results.filter(r => r.has).map(r => r.ds))
}

export async function latestDataDate(table, memberId) {
  const { data } = await sb.from(table).select('date_minute')
    .eq('member_id', memberId).order('date_minute', { ascending: false }).limit(1)
  if (!data || !data.length) return null
  return ymd(new Date(data[0].date_minute))
}

/* 合併多天的摘要（區間占比用） */
export function mergeDays(list) {
  const sum = arr => arr.reduce((a, b) => a.map((v, i) => v + b[i]))
  const valid = list.filter(Boolean)
  if (!valid.length) return EMPTY_DAY
  return {
    minutes: valid.reduce((s, d) => s + d.minutes, 0),
    hr: sum(valid.map(d => d.hr)),
    rr: sum(valid.map(d => d.rr)),
    act: sum(valid.map(d => d.act)),
  }
}
