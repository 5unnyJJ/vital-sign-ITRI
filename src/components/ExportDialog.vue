<template>
  <div class="ex-overlay" @click.self="close">
    <div class="ex-panel" role="dialog" aria-modal="true" aria-labelledby="ex-title">
      <div class="ex-head">
        <span id="ex-title" class="ex-title">匯出生理數據</span>
        <button type="button" class="ex-x" @click="close" :disabled="running" aria-label="關閉">✕</button>
      </div>

      <!-- 會員 -->
      <div class="ex-label">
        <span>會員</span>
        <small>已選 {{ selected.length }} / {{ allIds.length }} 位</small>
      </div>
      <div class="ex-member-tools">
        <input v-model="q" class="ex-q" placeholder="搜尋編號，例如 19" autocomplete="off" :disabled="running">
        <button type="button" class="ex-chip" @click="selectAll" :disabled="running || !filtered.length">{{ q ? '全選搜尋結果' : '全選' }}</button>
        <button v-if="todayIds.length" type="button" class="ex-chip" @click="selectToday" :disabled="running">今日有資料（{{ todayIds.length }}）</button>
        <button type="button" class="ex-chip" @click="selected = []" :disabled="running || !selected.length">清除</button>
      </div>
      <div class="ex-members">
        <label v-for="m in filtered" :key="m" class="ex-member" :class="{ on: selSet.has(m) }">
          <input type="checkbox" :checked="selSet.has(m)" @change="toggle(m)" :disabled="running">
          <span class="num">{{ m }}</span>
        </label>
        <div v-if="!filtered.length" class="ex-empty">{{ q ? `找不到「${q}」` : (loadingRoster ? '讀取會員清單…' : '沒有會員') }}</div>
      </div>

      <!-- 期間 -->
      <div class="ex-label"><span>期間</span><small v-if="dayCount > 0">共 {{ dayCount }} 天</small></div>
      <div class="ex-presets">
        <button v-for="p in presets" :key="p.key" type="button" class="ex-chip"
          :class="{ on: start === p.range[0] && end === p.range[1] }"
          @click="setRange(p.range)" :disabled="running">{{ p.label }}</button>
      </div>
      <div class="ex-dates">
        <input type="date" v-model="start" :max="end || undefined" :disabled="running" aria-label="起始日期">
        <span>至</span>
        <input type="date" v-model="end" :min="start || undefined" :disabled="running" aria-label="結束日期">
      </div>

      <!-- 輸出方式：勾兩位以上才需要選 -->
      <template v-if="selected.length > 1">
        <div class="ex-label"><span>輸出方式</span></div>
        <label class="ex-mode" :class="{ on: mode === 'merged' }">
          <input type="radio" value="merged" v-model="mode" :disabled="running">
          <span><b>合併成一個檔</b><small>{{ selected.length }} 位會員、整段期間放在同一個 CSV，第一欄加「會員ID」</small></span>
        </label>
        <label class="ex-mode" :class="{ on: mode === 'zip' }">
          <input type="radio" value="zip" v-model="mode" :disabled="running">
          <span><b>每位會員一個檔</b><small>{{ selected.length }} 個 CSV 打包成一個 ZIP 下載</small></span>
        </label>
      </template>

      <div class="ex-cols">欄位：{{ (selected.length > 1 && mode === 'merged' ? ['會員ID', ...VITAL_COLUMNS] : VITAL_COLUMNS).join('、') }}</div>

      <div v-if="running" class="ex-progress">
        <div class="ex-bar"><i :style="{ width: progressPct + '%' }"></i></div>
        <div>{{ progressText }}</div>
      </div>
      <div v-if="error" class="ex-msg err">{{ error }}</div>
      <div v-if="done" class="ex-msg ok">{{ done }}</div>

      <div class="ex-actions">
        <button v-if="running" type="button" class="ex-btn" @click="cancel">取消匯出</button>
        <template v-else>
          <button type="button" class="ex-btn" @click="close">{{ done ? '關閉' : '取消' }}</button>
          <button type="button" class="ex-btn primary" :disabled="!!invalid" :title="invalid" @click="run">
            {{ selected.length > 1 && mode === 'zip' ? '匯出 ZIP' : '匯出 CSV' }}
          </button>
        </template>
      </div>
      <div v-if="invalid && !running" class="ex-hint">{{ invalid }}</div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { zipSync, strToU8 } from 'fflate'
import { sb } from '@/lib/supabase.js'
import { p2, todayStr } from '@/utils/format.js'
import { rosterIds, todayRosterIds, ensureRoster } from '@/utils/roster.js'
import { VITAL_COLUMNS, buildCsv, fileNames, fetchMemberRows, downloadBlob } from '@/utils/exportVitals.js'

const props = defineProps({
  table: { type: String, required: true },
  tableLabel: { type: String, default: '' },
  currentMember: { type: String, default: '' },
  currentDate: { type: String, default: '' },
})
const emit = defineEmits(['close'])

// ── 會員 ──────────────────────────────────────────────
const allIds = computed(() => rosterIds(props.table, props.currentMember))
const todayIds = computed(() => todayRosterIds())
const q = ref('')
const filtered = computed(() => {
  const s = q.value.replace(/\s/g, '').toLowerCase()
  return allIds.value.filter(m => !s || String(m).toLowerCase().includes(s))
})
const selected = ref(props.currentMember ? [props.currentMember] : [])
const selSet = computed(() => new Set(selected.value))
const order = id => allIds.value.indexOf(id)
const setSelected = ids => { selected.value = [...new Set(ids)].sort((a, b) => order(a) - order(b)) }
function toggle(m) {
  if (selSet.value.has(m)) selected.value = selected.value.filter(x => x !== m)
  else setSelected([...selected.value, m])
}
function selectAll() { setSelected([...selected.value, ...filtered.value]) }
function selectToday() { setSelected(todayIds.value.filter(m => allIds.value.includes(m))) }

const loadingRoster = ref(false)
onMounted(async () => {
  loadingRoster.value = true
  try { await ensureRoster(props.table) } finally { loadingRoster.value = false }
})

// ── 期間 ──────────────────────────────────────────────
const ymd = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`
const addDays = (ds, n) => { const d = new Date(ds + 'T00:00:00'); d.setDate(d.getDate() + n); return ymd(d) }
const today = todayStr()
const viewDate = props.currentDate || today
const presets = (() => {
  const n = new Date()
  const list = [
    { key: 'view', label: viewDate === today ? '今天' : `檢視中的日期 ${viewDate.slice(5)}`, range: [viewDate, viewDate] },
    { key: '7', label: '近 7 天', range: [addDays(today, -6), today] },
    { key: '30', label: '近 30 天', range: [addDays(today, -29), today] },
    { key: 'm', label: '本月', range: [ymd(new Date(n.getFullYear(), n.getMonth(), 1)), today] },
    { key: 'pm', label: '上個月', range: [ymd(new Date(n.getFullYear(), n.getMonth() - 1, 1)), ymd(new Date(n.getFullYear(), n.getMonth(), 0))] },
  ]
  if (viewDate !== today) list.splice(1, 0, { key: 'today', label: '今天', range: [today, today] })
  return list
})()
const start = ref(viewDate)
const end = ref(viewDate)
function setRange([a, b]) { start.value = a; end.value = b }
const dayCount = computed(() => {
  if (!start.value || !end.value) return 0
  return Math.round((new Date(end.value + 'T00:00:00') - new Date(start.value + 'T00:00:00')) / 86400000) + 1
})

const mode = ref('merged')

const invalid = computed(() => {
  if (!props.table) return '尚未選擇機構'
  if (!selected.value.length) return '請至少勾選一位會員'
  if (!start.value || !end.value) return '請選擇起訖日期'
  if (start.value > end.value) return '起始日期不能晚於結束日期'
  return ''
})

// ── 匯出 ──────────────────────────────────────────────
const running = ref(false)
const progressText = ref('')
const progressPct = ref(0)
const error = ref('')
const done = ref('')
let controller = null

const fmtN = n => n.toLocaleString('zh-TW')

async function run() {
  if (invalid.value || running.value) return
  const ids = [...selected.value]
  const s = start.value, e = end.value
  const single = ids.length === 1
  const asZip = !single && mode.value === 'zip'
  const org = props.tableLabel || props.table

  running.value = true
  error.value = ''; done.value = ''
  controller = new AbortController()
  const parts = []        // 合併：每位會員一段 CSV 內容
  const zipFiles = {}     // ZIP：檔名 → 內容
  const empty = []
  let total = 0, withData = 0

  try {
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i]
      const label = `正在讀取 ${id}（${i + 1}/${ids.length}）`
      progressText.value = `${label}… 已取得 ${fmtN(total)} 筆`
      progressPct.value = Math.round(i / ids.length * 100)
      const rows = await fetchMemberRows(sb, props.table, id, s, e, {
        signal: controller.signal,
        onPage: c => { progressText.value = `${label}… 已取得 ${fmtN(total + c)} 筆` },
      })
      if (!rows.length) { empty.push(id); continue }
      total += rows.length; withData++
      // 每位會員抓完就轉成文字，不把整段期間的原始物件全留在記憶體
      if (asZip) zipFiles[fileNames.single(id, s, e)] = strToU8(buildCsv(rows))
      else if (single) parts.push(buildCsv(rows))
      else parts.push(buildCsv(rows, { withMemberId: true }).replace(/^﻿[^\n]*\n/, ''))
    }
    progressPct.value = 100

    if (!withData) {
      error.value = single ? `${ids[0]} 在 ${periodText(s, e)} 沒有資料` : `所選 ${ids.length} 位會員在 ${periodText(s, e)} 都沒有資料`
      return
    }

    let name
    if (asZip) {
      progressText.value = '正在打包 ZIP…'
      name = fileNames.zip(org, s, e)
      downloadBlob(new Blob([zipSync(zipFiles, { level: 6 })], { type: 'application/zip' }), name)
    } else if (single) {
      name = fileNames.single(ids[0], s, e)
      downloadBlob(new Blob(parts, { type: 'text/csv;charset=utf-8' }), name)
    } else {
      name = fileNames.merged(org, withData, s, e)   // 檔名寫實際有資料的人數
      const head = buildCsv([], { withMemberId: true })   // BOM + 表頭
      downloadBlob(new Blob([head, ...parts], { type: 'text/csv;charset=utf-8' }), name)
    }
    done.value = `已下載 ${name}：${single ? '' : `${withData} 位會員、`}${fmtN(total)} 筆。`
      + (empty.length ? `\n以下會員此期間無資料，未包含在檔案內：${empty.join('、')}` : '')
  } catch (err) {
    error.value = err?.name === 'AbortError' ? '已取消匯出' : `匯出失敗：${err?.message || err}`
  } finally {
    running.value = false
    controller = null
  }
}
function periodText(s, e) { return s === e ? s : `${s} 至 ${e}` }

function cancel() { controller?.abort() }
function close() { if (!running.value) emit('close') }
function onKey(e) { if (e.key === 'Escape') close() }
onMounted(() => document.addEventListener('keydown', onKey))
onUnmounted(() => { document.removeEventListener('keydown', onKey); controller?.abort() })
</script>

<style scoped>
.ex-overlay{position:fixed;inset:0;background:rgba(0,0,0,.38);display:flex;align-items:center;justify-content:center;z-index:1200;padding:16px}
.ex-panel{background:var(--bg-alt);border-radius:var(--r-lg);padding:18px;width:100%;max-width:520px;box-shadow:var(--shadow-md);max-height:90vh;overflow-y:auto}
.ex-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:6px}
.ex-title{font-size:15px;font-weight:700;color:var(--text)}
.ex-x{border:0;background:none;font-size:16px;color:var(--text-dim);cursor:pointer;padding:4px 8px;border-radius:6px}
.ex-x:hover:not(:disabled){background:var(--mint-xlight)}
.ex-label{display:flex;align-items:baseline;justify-content:space-between;font-size:12px;font-weight:700;color:var(--text-dim);margin:14px 0 6px}
.ex-label small{font-weight:500}
.ex-member-tools,.ex-presets{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
.ex-q{flex:1 1 140px;min-width:0;height:32px;border:1.5px solid var(--border-light);border-radius:var(--r-md);padding:0 10px;font:inherit;font-size:13px;color:var(--text);background:#fff;outline:none}
.ex-q:focus{border-color:var(--mint-mid)}
.ex-chip{border:1.5px solid var(--border-light);background:transparent;border-radius:var(--r-md);font-size:12px;padding:6px 10px;cursor:pointer;color:var(--text-mid);white-space:nowrap}
.ex-chip:hover:not(:disabled){border-color:var(--mint-mid);color:var(--mint-dark)}
.ex-chip.on{background:var(--mint-xlight);border-color:var(--mint-mid);color:var(--mint-dark);font-weight:700}
.ex-chip:disabled{opacity:.45;cursor:default}
.ex-members{margin-top:8px;display:grid;grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:4px;max-height:180px;overflow:auto;border:1px solid var(--border-light);border-radius:var(--r-md);padding:6px;background:#fff}
.ex-member{display:flex;align-items:center;gap:6px;padding:5px 6px;border-radius:6px;font-size:13px;color:var(--text);cursor:pointer}
.ex-member:hover{background:var(--mint-xlight)}
.ex-member.on{background:var(--mint-xlight);color:var(--mint-dark);font-weight:700}
.ex-member input{accent-color:var(--mint-dark);margin:0}
.ex-empty{grid-column:1/-1;font-size:13px;color:var(--text-dim);padding:10px}
.ex-dates{display:flex;align-items:center;gap:8px;margin-top:8px;font-size:13px;color:var(--text-mid)}
.ex-dates input{flex:1;min-width:0;height:34px;border:1.5px solid var(--border-light);border-radius:var(--r-md);padding:0 8px;font:inherit;font-size:13px;color:var(--text);background:#fff}
.ex-dates input:focus{outline:none;border-color:var(--mint-mid)}
.ex-mode{display:flex;gap:10px;align-items:flex-start;border:1.5px solid var(--border-light);border-radius:var(--r-md);padding:10px 12px;margin-bottom:6px;cursor:pointer}
.ex-mode.on{border-color:var(--mint-mid);background:var(--mint-xlight)}
.ex-mode input{accent-color:var(--mint-dark);margin-top:3px}
.ex-mode b{display:block;font-size:13px;color:var(--text)}
.ex-mode small{display:block;font-size:12px;color:var(--text-dim);margin-top:2px;line-height:1.5}
.ex-cols{font-size:11.5px;color:var(--text-dim);margin-top:12px;line-height:1.6}
.ex-progress{margin-top:12px;font-size:12px;color:var(--text-mid)}
.ex-bar{height:6px;border-radius:3px;background:var(--border-light);overflow:hidden;margin-bottom:6px}
.ex-bar i{display:block;height:100%;background:var(--mint-dark);transition:width .2s}
.ex-msg{border-radius:var(--r-md);font-size:12.5px;padding:8px 10px;margin-top:12px;line-height:1.6;white-space:pre-line}
.ex-msg.err{background:var(--red-light);color:var(--red)}
.ex-msg.ok{background:var(--mint-xlight);color:var(--mint-dark)}
.ex-actions{display:flex;gap:8px;justify-content:flex-end;margin-top:16px}
.ex-btn{border-radius:var(--r-md);font-size:13px;font-weight:700;padding:8px 18px;cursor:pointer;border:1.5px solid var(--border-light);background:transparent;color:var(--text-mid)}
.ex-btn.primary{background:var(--mint-dark);border-color:var(--mint-dark);color:#fff}
.ex-btn:disabled{opacity:.5;cursor:not-allowed}
.ex-hint{text-align:right;font-size:11.5px;color:var(--text-dim);margin-top:6px}
.num{font-variant-numeric:tabular-nums}
@media (max-width:760px){
  .ex-overlay{align-items:flex-end;padding:0}
  .ex-panel{max-width:none;border-radius:var(--r-lg) var(--r-lg) 0 0;max-height:92vh;padding:16px 16px calc(16px + env(safe-area-inset-bottom))}
  .ex-members{max-height:150px}
  .ex-actions .ex-btn{flex:1}
}
</style>
