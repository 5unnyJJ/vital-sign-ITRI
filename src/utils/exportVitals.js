import { p2, toLocalDate } from './format.js'

/* 生理數據匯出（詳情頁的匯出視窗使用）
   匯出的是原始逐筆資料，不套暖機過濾或整分鐘合併 —— 這是給人拿去自行分析的原始紀錄。 */

export const VITAL_COLUMNS = ['時間', '膚溫(°C)', '心跳(bpm)', '呼吸(rpm)', '收縮壓(mmHg)', '舒張壓(mmHg)', '脈搏(bpm)', '血氧(%)', '額溫(°C)', '動作']

const SELECT_COLS = 'date_minute,member_id,temp,heartbeat,breath,sbp,dbp,pulse,spo2,body_temp,action'
const PAGE_SIZE = 1000   // PostgREST max_rows

const ACTION_MAP = { 0: '靜止', 1: '走路', 2: '走路', 3: '慢跑', 4: '慢跑', 5: '快跑', 6: '躺姿', 7: '姿勢異常' }
const actionLabel = v => v === null || v === undefined || v === '' ? '' : (ACTION_MAP[parseInt(v)] ?? String(v))
const val = v => v === null || v === undefined ? '' : v
const fixed1 = v => { const n = parseFloat(v); return isNaN(n) ? '' : n.toFixed(1) }

/* Excel 認得「YYYY-MM-DD HH:mm:ss」是日期時間；ISO 的 T…+08:00 會被當成文字 */
export function fmtExportTime(v) {
  const d = toLocalDate(v)
  if (!d) return v || ''
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`
}

export function rowToCells(r) {
  return [
    fmtExportTime(r.date_minute), fixed1(r.temp), val(r.heartbeat), val(r.breath),
    val(r.sbp), val(r.dbp), val(r.pulse), val(r.spo2), fixed1(r.body_temp), actionLabel(r.action),
  ]
}

/** withMemberId：檔案裡混了多位會員時才加，放第一欄 */
export function buildCsv(rows, { withMemberId = false } = {}) {
  const head = withMemberId ? ['會員ID', ...VITAL_COLUMNS] : VITAL_COLUMNS
  const q = v => `"${String(v).replace(/"/g, '""')}"`
  const lines = [head.map(q).join(',')]
  for (const r of rows) {
    const cells = rowToCells(r)
    lines.push((withMemberId ? [r.member_id ?? '', ...cells] : cells).map(q).join(','))
  }
  // 加 BOM，Excel 開中文才不會變亂碼
  return '﻿' + lines.join('\r\n') + '\r\n'
}

export function periodLabel(start, end) { return start === end ? start : `${start}~${end}` }

export const fileNames = {
  single: (memberId, start, end) => `生理數據_${memberId}_${periodLabel(start, end)}.csv`,
  merged: (orgLabel, count, start, end) => `生理數據_${orgLabel}_${count}位_${periodLabel(start, end)}.csv`,
  zip: (orgLabel, start, end) => `生理數據_${orgLabel}_個別_${periodLabel(start, end)}.zip`,
}

/** 抓一位會員在期間內的全部原始列。出錯就拋出，不要悄悄匯出不完整的檔 */
export async function fetchMemberRows(client, table, memberId, startDate, endDate, { signal, onPage } = {}) {
  const start = startDate + 'T00:00:00', end = endDate + 'T23:59:59.999'
  const all = []
  // 下一頁從「實際拿到的筆數」接著抓：伺服器單頁上限若小於 PAGE_SIZE 也不會跳過資料
  while (true) {
    if (signal?.aborted) throw new DOMException('已取消', 'AbortError')
    let q = client.from(table).select(SELECT_COLS)
      .eq('member_id', memberId)
      .gte('date_minute', start).lte('date_minute', end)
      .order('date_minute', { ascending: true })
      .range(all.length, all.length + PAGE_SIZE - 1)
    if (signal) q = q.abortSignal(signal)
    const { data, error } = await q
    if (error) throw error
    if (!data || !data.length) break
    for (const r of data) all.push(r)
    onPage?.(all.length)
  }
  return all
}

export function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url; a.download = name
  document.body.appendChild(a); a.click(); document.body.removeChild(a)
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
