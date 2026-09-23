<template>
  <div class="det-main screen-shell">
    <!-- Decorative images -->
    <div class="screen-decor decor-det-1"><img :src="base + 'images/Snipaste_2026-04-08_17-10-07_nobg.png'" alt="" loading="lazy"></div>
    <div class="screen-decor decor-det-2"><img :src="base + 'images/Snipaste_2026-04-08_17-08-21_nobg.png'" alt="" loading="lazy"></div>
    <div class="screen-decor decor-det-3"><img :src="base + 'images/Snipaste_2026-04-08_17-09-49_nobg.png'" alt="" loading="lazy"></div>
    <div class="screen-decor decor-det-4"><img :src="base + 'images/Snipaste_2026-04-08_17-10-17_nobg.png'" alt="" loading="lazy"></div>

    <!-- Header -->
    <div class="det-header">
      <button class="btn-back" @click="router.push('/overview')" aria-label="返回總覽">← 返回總覽</button>
      <div class="det-member-info">
        <div class="det-member-id">{{ memberId }}</div>
        <div class="det-member-sub">{{ tableLabel }}</div>
      </div>
      <button class="btn-sync-day" :disabled="syncing" @click="syncDayData">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" :style="syncing ? 'animation:det-spin .7s linear infinite' : ''">
          <polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>
        </svg>
        {{ syncing ? '同步中' : '同步資料' }}
      </button>
      <button class="btn-export" @click="exportCSV">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>
        </svg>
        匯出 CSV
      </button>
    </div>

    <!-- Chart card -->
    <div class="det-chart-card">
      <div class="det-chart-ctrl">
        <div class="det-metric-tabs">
          <button class="det-metric-btn" :class="{ active: detailMetrics.has('hb') }" @click="toggleMetric('hb')">❤️ 心跳</button>
          <button class="det-metric-btn" :class="{ active: detailMetrics.has('bp') }" @click="toggleMetric('bp')">🩺 血壓</button>
          <button class="det-metric-btn" :class="{ active: detailMetrics.has('temp') }" @click="toggleMetric('temp')">🌡 體溫</button>
          <button class="det-metric-btn" :class="{ active: detailMetrics.has('br') }" @click="toggleMetric('br')">🫁 呼吸</button>
        </div>
        <div class="det-range-tabs">
          <button class="det-range-btn" :class="{ active: detailRange === 'today' }" @click="setRange('today')">今天</button>
          <button class="det-range-btn" :class="{ active: detailRange === '7d' }" @click="setRange('7d')">7 天</button>
          <button class="det-range-btn" :class="{ active: detailRange === '30d' }" @click="setRange('30d')">30 天</button>
          <div class="det-date-pick-wrap">
            <button class="det-range-btn date-pick-btn" :class="{ active: detailRange === 'custom' }" @click="openDetCal">
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
                <rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>
              </svg>
              <span>{{ customDateLabel }}</span>
            </button>
          </div>
        </div>
      </div>
      <!-- Chart body -->
      <div class="det-chart-body">
        <div v-if="chartLoading" class="det-loading">
          <div class="det-spinner"></div>
          <div class="det-loading-text">📡 載入資料中…</div>
        </div>
        <div v-else-if="chartHtml" v-html="chartHtml"></div>
        <div v-else class="trend-empty">{{ chartEmptyMsg }}</div>
      </div>
    </div>

    <!-- Stats summary -->
    <div class="det-stats-card">
      <div class="det-stats-head">{{ statsHead }}</div>
      <div class="det-stats-grid" v-html="statsHtml || '<div class=\'det-stat-box\'><div class=\'det-stat-label\'>載入中</div><div class=\'det-stat-val\' style=\'color:var(--text-light)\'>…</div></div>'"></div>
    </div>

    <!-- 4 Action buttons -->
    <div class="det-actions">
      <button class="det-action-btn" @click="goToDayView">
        <span class="det-action-icon">📅</span>
        <span class="det-action-label">日視圖</span>
        <span class="det-action-sub">查看逐小時紀錄</span>
      </button>
      <button class="det-action-btn" @click="goDashboardMonth">
        <span class="det-action-icon">📆</span>
        <span class="det-action-label">月視圖</span>
        <span class="det-action-sub">查看月份趨勢</span>
      </button>
      <button class="det-action-btn" @click="router.push('/posture')">
        <span class="det-action-icon">🧘</span>
        <span class="det-action-label">動作姿態統計</span>
        <span class="det-action-sub">查看姿態分析</span>
      </button>
      <button class="det-action-btn" @click="exportCSV">
        <span class="det-action-icon">📋</span>
        <span class="det-action-label">匯出資料</span>
        <span class="det-action-sub">下載 CSV 檔案</span>
      </button>
    </div>

    <!-- Notes / Annotations card -->
    <div class="det-notes-card">
      <div class="det-notes-head">
        <span class="det-notes-title">📝 醫護回報紀錄</span>
        <button class="annot-add-btn" @click="openAnnotCreate">＋ 新增回報</button>
      </div>
      <!-- Annotation list -->
      <div v-if="annotLoading" class="annot-empty" style="padding:20px 0 8px;">讀取回報中…</div>
      <div v-else-if="annotError" class="annot-empty" style="padding:20px 0 8px;">
        讀取失敗<br><small>{{ annotError }}</small>
      </div>
      <div v-else-if="!annotations.length" class="annot-empty" style="padding:20px 0 8px;">
        尚無回報紀錄<br><small>點擊「新增回報」以新增</small>
      </div>
      <div v-else>
        <div v-for="a in annotations" :key="a.id" class="annot-card">
          <div class="annot-card-head">
            <div class="annot-card-meta">
              <span class="annot-card-time">📅 {{ a.date }} {{ a.time }}</span>
              <span class="annot-card-cat" :class="annotCatClass(a.category)">{{ a.category }}</span>
              <span class="annot-card-sev" :class="'sev-' + a.severity">{{ annotSevLabel(a.severity) }}</span>
              <span class="annot-card-author">{{ a.reporter || '未署名' }}</span>
              <span v-if="a.edited" class="annot-card-edited">已編輯</span>
            </div>
            <div v-if="canEditAnnot(a)" class="annot-card-actions">
              <button class="annot-icon-btn" title="編輯" @click="openAnnotEdit(a)">✏️</button>
              <button class="annot-icon-btn danger" title="刪除" @click="confirmDeleteAnnot(a)">🗑</button>
            </div>
          </div>
          <div class="annot-card-text">{{ a.text }}</div>
        </div>
      </div>
      <div class="note-hint">回報紀錄會同步到雲端，供後續查詢與交班使用。</div>
    </div>
  </div>

  <!-- 日期月曆 Modal -->
  <div v-if="calOpen" class="det-cal-overlay" @click.self="calOpen = false">
    <div class="det-cal-panel">
      <div class="ps-cal-header">
        <button class="ps-cal-nav" @click="calChangeMonth(-1)">&#8592;</button>
        <span class="ps-cal-month-label">{{ calYearMonth }}</span>
        <button class="ps-cal-nav" @click="calChangeMonth(1)">&#8594;</button>
        <button class="det-cal-close" @click="calOpen = false">✕</button>
      </div>
      <div v-if="calLoading" class="ps-cal-loading">載入中…</div>
      <div v-else class="ps-cal-grid">
        <div v-for="d in ['日','一','二','三','四','五','六']" :key="d" class="ps-cal-dow">{{ d }}</div>
        <div v-for="cell in calCells" :key="cell.key"
          class="ps-cal-day"
          :class="{ 'has-data': cell.hasData, 'is-today': cell.isToday, 'empty': cell.empty }"
          @click="cell.hasData ? pickDetDay(cell.ds) : null"
        >{{ cell.label }}</div>
      </div>
    </div>
  </div>

  <!-- 醫護回報 新增／編輯 Modal -->
  <div v-if="annotModalOpen" class="annot-overlay" @click.self="closeAnnotModal">
    <div class="annot-panel">
      <div class="annot-panel-head">
        <span class="annot-panel-title">{{ annotEditingId ? '✏️ 編輯回報' : '＋ 新增回報' }}</span>
        <button class="det-cal-close" @click="closeAnnotModal">✕</button>
      </div>

      <label class="annot-field-label">分類</label>
      <div class="annot-cat-btns">
        <button
          v-for="c in ANNOT_CATEGORIES"
          :key="c"
          class="annot-cat-btn"
          :class="{ active: !customCatActive && annotForm.category === c }"
          @click="pickPresetCategory(c)"
        >{{ c }}</button>
      </div>
      <input
        class="annot-cat-input"
        :class="{ active: customCatActive }"
        v-model="annotForm.customCategory"
        maxlength="20"
        placeholder="或自行輸入狀況，例：電極片脫落、皮膚紅腫"
      >

      <label class="annot-field-label">嚴重度</label>
      <div class="annot-cat-btns">
        <button
          v-for="s in ANNOT_SEVERITIES"
          :key="s.value"
          class="annot-cat-btn"
          :class="{ active: annotForm.severity === s.value }"
          @click="annotForm.severity = s.value"
        >{{ s.label }}</button>
      </div>

      <label class="annot-field-label">內容</label>
      <textarea
        class="annot-textarea"
        v-model="annotForm.text"
        rows="5"
        maxlength="1000"
        placeholder="請描述觀察到的狀況…"
      ></textarea>
      <div class="annot-counter">{{ annotForm.text.length }} / 1000</div>

      <div v-if="annotSaveError" class="annot-save-error">{{ annotSaveError }}</div>

      <div class="annot-panel-actions">
        <button class="annot-btn-cancel" @click="closeAnnotModal" :disabled="annotSaving">取消</button>
        <button class="annot-btn-save" @click="saveAnnot" :disabled="annotSaving || !annotForm.text.trim()">
          {{ annotSaving ? '儲存中…' : '儲存' }}
        </button>
      </div>
    </div>
  </div>

  <!-- 刪除確認 -->
  <div v-if="annotDeleteTarget" class="annot-overlay" @click.self="annotDeleteTarget = null">
    <div class="annot-panel annot-panel-sm">
      <div class="annot-panel-title" style="margin-bottom:10px;">確認刪除這則回報？</div>
      <div class="annot-del-preview">
        <span class="annot-card-cat" :class="annotCatClass(annotDeleteTarget.category)">{{ annotDeleteTarget.category }}</span>
        <div class="annot-card-text" style="margin-top:6px;">{{ annotDeleteTarget.text }}</div>
      </div>
      <div class="annot-save-error" v-if="annotSaveError">{{ annotSaveError }}</div>
      <div class="annot-panel-actions">
        <button class="annot-btn-cancel" @click="annotDeleteTarget = null" :disabled="annotSaving">取消</button>
        <button class="annot-btn-danger" @click="doDeleteAnnot" :disabled="annotSaving">
          {{ annotSaving ? '刪除中…' : '確定刪除' }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, nextTick, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useNavStore } from '@/stores/nav.js'
import { useAuthStore } from '@/stores/auth.js'
import { useDetailStore } from '@/stores/detail.js'
import { useDashboardStore } from '@/stores/dashboard.js'
import { useOverviewStore } from '@/stores/overview.js'
import { sb, TABLE_LABELS } from '@/lib/supabase.js'
import { trendSVG, initCursorDragNodes, initAvgDragNodes } from '@/utils/chart.js'
import { avg, stdOf, anomalyLevel, filterWarmupMinutes, aggregateToMinutes } from '@/utils/math.js'
import { p2, todayStr, monthStr } from '@/utils/format.js'

const route = useRoute()
const router = useRouter()
const navStore = useNavStore()
const authStore = useAuthStore()
const detailStore = useDetailStore()
const dashStore = useDashboardStore()
const overviewStore = useOverviewStore()

const base = import.meta.env.BASE_URL

// ── Local state ────────────────────────────────────────────
const memberId = computed(() => route.params.id || '')
const tableLabel = computed(() => TABLE_LABELS[navStore.currentTable] || navStore.currentTable || '')

const detailMetrics = ref(new Set(['hb', 'bp', 'temp', 'br']))
const detailRange = ref('today')
const detailRawData = ref(null)
const detailDailySummary = ref({})
const customDateLabel = ref('選日期')
const currentDate = ref(todayStr())

// ── 月曆 state ──────────────────────────────────────────────
const calOpen = ref(false)
const calLoading = ref(false)
const calYear = ref(new Date().getFullYear())
const calMonth = ref(new Date().getMonth() + 1)
const calDaysWithData = ref(new Set())
const calYearMonth = computed(() => `${calYear.value}年${p2(calMonth.value)}月`)
const calCells = computed(() => {
  const year = calYear.value, month = calMonth.value
  const today = todayStr()
  const firstDay = new Date(year, month - 1, 1).getDay()
  const daysInMonth = new Date(year, month, 0).getDate()
  const cells = []
  for (let i = 0; i < firstDay; i++) cells.push({ key: 'e' + i, empty: true, label: '' })
  for (let d = 1; d <= daysInMonth; d++) {
    const ds = `${year}-${p2(month)}-${p2(d)}`
    cells.push({ key: ds, ds, empty: false, label: d, hasData: calDaysWithData.value.has(ds), isToday: ds === today })
  }
  return cells
})

const chartLoading = ref(false)
const chartHtml = ref('')
const chartEmptyMsg = ref('選擇會員後自動載入')

const statsHead = ref('今日數值摘要')
const statsHtml = ref('')

const syncing = ref(false)

// Annotations
const annotations = ref([])
const annotLoading = ref(false)
const annotError = ref('')

const ANNOT_CATEGORIES = ['觀察', '裝置誤判', '裝置中斷', '其他']
/* severity 為 NOT NULL 且 CHECK 1..3 */
const ANNOT_SEVERITIES = [
  { value: 1, label: '低' },
  { value: 2, label: '中' },
  { value: 3, label: '高' },
]
const annotModalOpen = ref(false)
const annotEditingId = ref(null)
const annotForm = ref({ category: '觀察', customCategory: '', severity: 1, text: '' })
/* 自訂分類一有字就蓋過按鈕選項 —— 按鈕只是常用值的捷徑，不是唯一選擇 */
const customCatActive = computed(() => !!annotForm.value.customCategory.trim())
const effectiveCategory = computed(() => annotForm.value.customCategory.trim() || annotForm.value.category)
function pickPresetCategory(c) {
  annotForm.value.category = c
  annotForm.value.customCategory = ''   // 點按鈕視為放棄自訂
}
const annotSaving = ref(false)
const annotSaveError = ref('')
const annotDeleteTarget = ref(null)

function onChartResize() {
  const w = chartViewBoxWidth()
  if (w === lastChartVBW || !lastChartArgs) return
  lastChartVBW = w
  renderChart(...lastChartArgs)
}

// ── Helpers ────────────────────────────────────────────────
function escHtml(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;') }

function buildSeries(source, mode) {
  const s = []
  if (detailMetrics.value.has('hb')) s.push({ label: mode === 'daily' ? '心跳 avg' : '心跳 bpm', color: '#7aaa96', values: source.map(r => mode === 'daily' ? (r?.avgHb ?? null) : (r?.heartbeat ?? null)) })
  if (detailMetrics.value.has('bp')) {
    s.push({ label: mode === 'daily' ? '收縮壓' : '收縮壓 mmHg', color: '#b85450', values: source.map(r => mode === 'daily' ? (r?.avgSbp ?? null) : (r?.sbp ?? null)) })
    s.push({ label: mode === 'daily' ? '舒張壓' : '舒張壓 mmHg', color: '#bf7a45', values: source.map(r => mode === 'daily' ? (r?.avgDbp ?? null) : (r?.dbp ?? null)) })
  }
  if (detailMetrics.value.has('temp')) s.push({ label: mode === 'daily' ? '體溫 avg' : '體溫 °C', color: '#e07b39', values: source.map(r => mode === 'daily' ? (r?.avgTemp ?? null) : (r?.temp ?? null)) })
  if (detailMetrics.value.has('br')) s.push({ label: mode === 'daily' ? '呼吸 avg' : '呼吸 rpm', color: '#6f8fcb', values: source.map(r => mode === 'daily' ? (r?.avgBr ?? null) : (r?.breath ?? null)) })
  return s
}

/* SVG 以 width:100% 等比縮放，viewBox 愈寬畫出來愈矮。
   手機沿用桌機的 620 會把 300 高的圖壓到不足 190px，線全糊在一起。 */
function chartViewBoxWidth() { return window.innerWidth <= 600 ? 380 : 620 }
let lastChartArgs = null
let lastChartVBW = chartViewBoxWidth()

function renderChart(series, labels, actionValues = null) {
  lastChartArgs = [series, labels, actionValues]
  if (!series.length) { chartHtml.value = ''; chartEmptyMsg.value = '請至少勾選一項指標'; return }
  let minRange = 0
  if (series.every(s => s.label.includes('心跳'))) minRange = 60
  else if (series.every(s => s.label.includes('呼吸'))) minRange = 20
  else if (series.every(s => s.label.includes('體溫'))) minRange = 2
  chartHtml.value = trendSVG(series, labels, { sharedCursor: true, actionValues, minRange, width: chartViewBoxWidth() }, 300)
  nextTick(() => {
    initCursorDragNodes()
    initAvgDragNodes()
  })
}

async function getDetailMemberRawRows() {
  const table = navStore.currentTable
  const mid = memberId.value
  if (!table || !mid) return []
  const start = currentDate.value + 'T00:00:00', end = currentDate.value + 'T23:59:59.999'
  let all = [], pg = 0, ps = 1000
  while (true) {
    const { data, error } = await sb.from(table)
      .select('date_minute,heartbeat,temp,breath,sbp,dbp,pulse,step,action,member_id')
      .gte('date_minute', start).lte('date_minute', end)
      .eq('member_id', mid)
      .order('date_minute', { ascending: true }).range(pg * ps, (pg + 1) * ps - 1)
    if (error || !data || !data.length) break
    all = all.concat(data); pg++
  }
  return all
}

async function loadDetailChart() {
  const table = navStore.currentTable
  const mid = memberId.value
  if (!table || !mid) return

  chartLoading.value = true
  chartHtml.value = ''
  chartEmptyMsg.value = ''

  try {
    if (detailRange.value === 'today' || detailRange.value === 'custom') {
      if (!detailRawData.value) {
        detailRawData.value = await getDetailMemberRawRows()
      }
      const memberMinutes = filterWarmupMinutes(aggregateToMinutes(detailRawData.value))
      const dayLabel = detailRange.value === 'today' ? '今日' : currentDate.value.slice(5)
      if (!memberMinutes.length) { chartEmptyMsg.value = `${dayLabel} 尚無資料`; chartLoading.value = false; return }
      renderChart(buildSeries(memberMinutes, 'raw'), memberMinutes.map(r => r.time.slice(11, 16)), memberMinutes.map(r => r.action))
      chartLoading.value = false
      return
    }

    const days = detailRange.value === '7d' ? 7 : 30
    const today = currentDate.value
    const dayList = Array.from({ length: days }, (_, i) => {
      const d = new Date(today + 'T00:00:00')
      d.setDate(d.getDate() - (days - 1 - i))
      return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`
    })

    const missingDays = dayList.filter(ds => detailDailySummary.value[ds] === undefined)
    if (missingDays.length) {
      const batchStart = missingDays[0] + 'T00:00:00'
      const batchEnd = missingDays[missingDays.length - 1] + 'T23:59:59.999'
      const { data: batchData } = await sb.from(table)
        .select('date_minute,heartbeat,temp,sbp,dbp,breath')
        .gte('date_minute', batchStart).lte('date_minute', batchEnd)
        .eq('member_id', mid)
        .order('date_minute', { ascending: true })
        .limit(3000 * missingDays.length)
      const byDay = {}
      ;(batchData || []).forEach(r => { const d = r.date_minute.slice(0, 10); if (!byDay[d]) byDay[d] = []; byDay[d].push(r) })
      missingDays.forEach(ds => {
        const rows = byDay[ds] || []
        detailDailySummary.value[ds] = rows.length ? {
          avgHb: avg(rows.map(r => r.heartbeat)), avgSbp: avg(rows.map(r => r.sbp)),
          avgDbp: avg(rows.map(r => r.dbp)), avgTemp: avg(rows.map(r => r.temp)), avgBr: avg(rows.map(r => r.breath))
        } : null
      })
    }
    const summaryRows = dayList.map(ds => detailDailySummary.value[ds])
    renderChart(buildSeries(summaryRows, 'daily'), dayList.map(ds => `${ds.slice(5, 7)}/${ds.slice(8, 10)}`))
  } catch (err) {
    chartEmptyMsg.value = `載入失敗：${err.message || err}`
  } finally {
    chartLoading.value = false
  }
}

function renderDetailStats(rows) {
  const dateLabel = (detailRange.value === 'today' || currentDate.value === todayStr()) ? '今日' : currentDate.value.slice(5)
  if (!rows || !rows.length) { statsHtml.value = `<div class="det-stat-box"><div class="det-stat-label">${dateLabel} 無資料</div></div>`; return }
  const aHb = avg(rows.map(r => r.heartbeat))
  const stdHb = stdOf(rows.map(r => r.heartbeat).filter(v => v !== null && v !== undefined))
  const aTemp = avg(rows.map(r => r.temp))
  const stdTemp = stdOf(rows.map(r => r.temp).filter(v => v !== null && v !== undefined))
  const aSbp = avg(rows.map(r => r.sbp))
  const aDbp = avg(rows.map(r => r.dbp))
  const aBr = avg(rows.map(r => r.breath))
  const hbNums = rows.map(r => parseFloat(r.heartbeat)).filter(v => !isNaN(v))
  const maxHb = hbNums.length ? Math.max(...hbNums) : null
  const minHb = hbNums.length ? Math.min(...hbNums) : null
  const lvHb = anomalyLevel('heartbeat', aHb)
  const lvSbp = anomalyLevel('sbp', aSbp)
  const lvTemp = anomalyLevel('temp', aTemp)
  const stat = (label, val, sub, level) =>
    `<div class="det-stat-box"><div class="det-stat-label">${label}</div><div class="det-stat-val${level === 'red' ? ' is-red' : ''}">${val}</div>${sub ? `<div class="det-stat-sub">${sub}</div>` : ''}</div>`
  statsHtml.value = [
    aHb !== null ? stat('❤️ 平均心跳', Math.round(aHb) + ' bpm', stdHb !== null ? ` ±${Math.round(stdHb)} | 最高 ${maxHb} / 最低 ${minHb}` : '', lvHb) : '',
    aSbp !== null ? stat('🩺 收縮壓', Math.round(aSbp) + ' mmHg', aDbp !== null ? `舒張壓平均 ${Math.round(aDbp)} mmHg` : '', lvSbp) : '',
    aTemp !== null ? stat('🌡 平均體溫', parseFloat(aTemp).toFixed(1) + '°C', stdTemp !== null ? ` ±${stdTemp}°C` : '', lvTemp) : '',
    aBr !== null ? stat('🫁 平均呼吸', Math.round(aBr) + ' rpm', '') : '',
    stat(`📊 ${dateLabel}資料`, rows.length + ' 筆', ''),
  ].join('')
}

function updateStatsHead() {
  const r = detailRange.value
  if (r === '7d') { statsHead.value = '近 7 天平均摘要'; return }
  if (r === '30d') { statsHead.value = '近 30 天平均摘要'; return }
  const d = currentDate.value
  statsHead.value = d === todayStr() ? '今日數值摘要' : `${d} 數值摘要`
}

// ── Event handlers ─────────────────────────────────────────
function toggleMetric(m) {
  const s = new Set(detailMetrics.value)
  if (s.has(m)) { if (s.size === 1) return; s.delete(m) } else s.add(m)
  detailMetrics.value = s
  detailRawData.value = null
  loadDetailChart()
}

function setRange(r) {
  detailRange.value = r
  if (r !== 'custom') customDateLabel.value = '選日期'
  if (r === 'today') currentDate.value = todayStr()
  updateStatsHead()
  loadDetailChart().then(() => { if (r === 'today') renderDetailStats(detailRawData.value || []) })
}

async function goToLatestDate() {
  const table = navStore.currentTable
  if (!table || !memberId.value) return
  const { data } = await sb.from(table)
    .select('date_minute')
    .eq('member_id', memberId.value)
    .order('date_minute', { ascending: false })
    .limit(1)
  if (data && data.length) {
    const latestDate = data[0].date_minute.slice(0, 10)
    if (latestDate !== currentDate.value) setCustomDate(latestDate)
  }
}

async function openDetCal() {
  calOpen.value = true
  const table = navStore.currentTable
  // 若已有選定日期，直接開到該月；否則查最新一筆有資料的月份
  if (detailRange.value === 'custom' || currentDate.value !== todayStr()) {
    const d = new Date(currentDate.value)
    calYear.value = d.getFullYear()
    calMonth.value = d.getMonth() + 1
  } else if (table && memberId.value) {
    const { data } = await sb.from(table)
      .select('date_minute')
      .eq('member_id', memberId.value)
      .order('date_minute', { ascending: false })
      .limit(1)
    if (data && data.length) {
      const latest = new Date(data[0].date_minute)
      calYear.value = latest.getFullYear()
      calMonth.value = latest.getMonth() + 1
    } else {
      const d = new Date(currentDate.value || todayStr())
      calYear.value = d.getFullYear()
      calMonth.value = d.getMonth() + 1
    }
  } else {
    const d = new Date(currentDate.value || todayStr())
    calYear.value = d.getFullYear()
    calMonth.value = d.getMonth() + 1
  }
  await loadDetCalMonth()
}

async function calChangeMonth(delta) {
  calMonth.value += delta
  if (calMonth.value < 1) { calMonth.value = 12; calYear.value-- }
  else if (calMonth.value > 12) { calMonth.value = 1; calYear.value++ }
  await loadDetCalMonth()
}

async function loadDetCalMonth() {
  const table = navStore.currentTable
  if (!table || !memberId.value) return
  calLoading.value = true
  calDaysWithData.value = new Set()
  try {
    const year = calYear.value, month = calMonth.value
    const daysInMonth = new Date(year, month, 0).getDate()
    const mid = memberId.value
    // One lightweight HEAD count per day to avoid PostgREST max_rows limit
    const checks = Array.from({ length: daysInMonth }, (_, i) => {
      const ds = `${year}-${p2(month)}-${p2(i + 1)}`
      return sb.from(table)
        .select('date_minute', { count: 'exact', head: true })
        .eq('member_id', mid)
        .gte('date_minute', ds + 'T00:00:00')
        .lte('date_minute', ds + 'T23:59:59')
        .then(({ count, error }) => ({ ds, has: !error && count > 0 }))
    })
    const results = await Promise.all(checks)
    const days = new Set()
    results.forEach(({ ds, has }) => { if (has) days.add(ds) })
    calDaysWithData.value = days
  } catch (e) { console.warn('detCalLoad error', e) }
  finally { calLoading.value = false }
}

function pickDetDay(dateStr) {
  calOpen.value = false
  setCustomDate(dateStr)
}

function setCustomDate(dateStr) {
  if (!dateStr) return
  currentDate.value = dateStr
  detailRawData.value = null
  detailDailySummary.value = {}
  detailRange.value = 'custom'
  customDateLabel.value = dateStr.slice(5)
  updateStatsHead()
  loadDetailChart().then(() => renderDetailStats(detailRawData.value || []))
}

async function syncDayData() {
  syncing.value = true
  try {
    detailRawData.value = await getDetailMemberRawRows()
    await loadDetailChart()
    renderDetailStats(detailRawData.value || [])
  } catch (err) {
    console.error('[DetailView] syncDayData error:', err)
  } finally {
    syncing.value = false
  }
}

function exportCSV() {
  const data = detailRawData.value || []
  if (!data.length) { alert('此會員今日尚無資料可匯出'); return }
  const headers = ['時間', '會員ID', '心跳(bpm)', '體溫(°C)', '呼吸(rpm)', '收縮壓(mmHg)', '舒張壓(mmHg)', '脈搏', '步數', '卡路里', '動作']
  const actionMap = { 0: '靜止', 1: '走路', 2: '走路', 3: '慢跑', 4: '慢跑', 5: '快跑', 6: '躺姿', 7: '姿勢異常' }
  const actionLabel = v => v === null || v === undefined ? '' : (actionMap[parseInt(v)] || String(v))
  const rows = data.map(r => [
    r.date_minute || '', r.member_id || '',
    r.heartbeat ?? '', r.temp !== null && r.temp !== undefined ? parseFloat(r.temp).toFixed(1) : '',
    r.breath ?? '', r.sbp ?? '', r.dbp ?? '', r.pulse ?? '', r.step ?? '', r.calorie ?? '',
    actionLabel(r.action)
  ])
  const csv = [headers, ...rows].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n')
  const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url; a.download = `health_${memberId.value}_${todayStr()}.csv`
  document.body.appendChild(a); a.click(); document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

function goToDayView() {
  dashStore.currentMemberId = memberId.value
  dashStore.currentDate = currentDate.value
  navStore.currentView = 'day'
  router.push('/dashboard')
}

function goDashboardMonth() {
  dashStore.currentMemberId = memberId.value
  dashStore.currentMonth = currentDate.value.slice(0, 7)
  navStore.currentView = 'month'
  router.push('/dashboard')
}

function annotSevLabel(v) {
  return ANNOT_SEVERITIES.find(s => s.value === v)?.label ?? '—'
}

function annotCatClass(cat) {
  if (cat === '裝置誤判') return 'cat-誤判'
  if (cat === '裝置中斷') return 'cat-中斷'
  if (cat === '其他') return 'cat-其他'
  return ''
}

// ── 醫護回報 CRUD ──────────────────────────────────────────
/* reporter 由欄位 default auth.jwt()->>'email' 帶入。舊資料若為 NULL，
   依 RLS 政策無人可改，因此只對「自己寫的」顯示編輯／刪除按鈕。 */
function canEditAnnot(a) {
  return !!a.reporter && a.reporter === authStore.userEmail
}

function openAnnotCreate() {
  annotEditingId.value = null
  annotForm.value = { category: '觀察', customCategory: '', severity: 1, text: '' }
  annotSaveError.value = ''
  annotModalOpen.value = true
}

function openAnnotEdit(a) {
  annotEditingId.value = a.id
  // 舊紀錄的分類若不在預設清單裡（護理人員自己打的），回填到自訂欄位而不是硬套成「觀察」
  const cat = a.category || '觀察'
  const isPreset = ANNOT_CATEGORIES.includes(cat)
  annotForm.value = {
    category: isPreset ? cat : '觀察',
    customCategory: isPreset ? '' : cat,
    severity: a.severity ?? 1,
    text: a.text || '',
  }
  annotSaveError.value = ''
  annotModalOpen.value = true
}

function closeAnnotModal() {
  if (annotSaving.value) return
  annotModalOpen.value = false
  annotEditingId.value = null
  annotSaveError.value = ''
}

async function saveAnnot() {
  const text = annotForm.value.text.trim()
  if (!text) return
  if (!navStore.currentTable || !memberId.value) {
    annotSaveError.value = '缺少機構或會員資訊，無法儲存'
    return
  }
  annotSaving.value = true
  annotSaveError.value = ''
  try {
    if (annotEditingId.value) {
      const { error } = await sb.from('nurse_reports')
        .update({
          content:  text,
          category: effectiveCategory.value,
          severity: annotForm.value.severity,
        })
        .eq('id', annotEditingId.value)
      if (error) throw error
    } else {
      // reporter 不送 —— 由欄位 default auth.jwt()->>'email' 帶入，避免前後端不一致
      const { error } = await sb.from('nurse_reports').insert({
        table_name: navStore.currentTable,
        member_id:  memberId.value,
        content:    text,
        category:   effectiveCategory.value,
        severity:   annotForm.value.severity,
      })
      if (error) throw error
    }
    annotModalOpen.value = false
    annotEditingId.value = null
    await loadAnnotations()
  } catch (err) {
    annotSaveError.value = annotWriteError(err)
  } finally {
    annotSaving.value = false
  }
}

function confirmDeleteAnnot(a) {
  annotSaveError.value = ''
  annotDeleteTarget.value = a
}

async function doDeleteAnnot() {
  const target = annotDeleteTarget.value
  if (!target) return
  annotSaving.value = true
  annotSaveError.value = ''
  try {
    const { error } = await sb.from('nurse_reports').delete().eq('id', target.id)
    if (error) throw error
    annotDeleteTarget.value = null
    await loadAnnotations()
  } catch (err) {
    annotSaveError.value = annotWriteError(err)
  } finally {
    annotSaving.value = false
  }
}

/* 寫入失敗最常見的原因是 RLS 沒開對應政策或欄位還沒建，
   直接把原始訊息丟給使用者看不懂，這裡轉成可行動的說明。 */
function annotWriteError(err) {
  const msg = err?.message || String(err)
  if (/row-level security|violates row-level/i.test(msg)) {
    return '寫入被資料庫的安全政策擋下（RLS 尚未開放寫入權限）。請先執行 docs/migrations 的 STEP 4。'
  }
  if (/column .* does not exist|42703/i.test(msg)) {
    return '資料庫還沒有 category / updated_at 欄位。請先執行 docs/migrations 的 STEP 1。'
  }
  if (/violates check constraint|severity/i.test(msg)) {
    return '嚴重度必須是 1–3，請重新選擇後再儲存。'
  }
  if (/null value in column|not-null/i.test(msg)) {
    return '有必填欄位未填（content / severity），請確認內容與嚴重度都已選。'
  }
  return msg
}

async function loadAnnotations() {
  if (!navStore.currentTable || !memberId.value) return
  annotLoading.value = true
  annotError.value = ''
  try {
    const { data, error } = await sb.from('nurse_reports')
      .select('id,created_at,updated_at,member_id,content,category,reporter,severity,table_name')
      .eq('table_name', navStore.currentTable)
      .eq('member_id', memberId.value)
      .order('created_at', { ascending: false })
      .limit(50)
    if (error) throw error
    annotations.value = (data || []).map(row => {
      const raw = String(row.content || '').trim()
      // 舊資料把分類塞在 content 開頭的 [[分類]]；新資料改用 category 欄位。
      const m = raw.match(/^\[\[(.+?)\]\]\s*(.*)$/)
      const category = row.category || (m ? (m[1] || '觀察') : '觀察')
      const text = m ? (m[2] || '') : raw
      const dt = new Date(row.created_at)
      const dateStr = isNaN(dt.getTime()) ? (row.created_at || '').slice(0, 10) : `${dt.getFullYear()}-${p2(dt.getMonth() + 1)}-${p2(dt.getDate())}`
      const timeStr = isNaN(dt.getTime()) ? (row.created_at || '').slice(11, 16) : `${p2(dt.getHours())}:${p2(dt.getMinutes())}`
      const edited = !!(row.updated_at && row.created_at && new Date(row.updated_at) - new Date(row.created_at) > 1000)
      return {
        id: row.id, date: dateStr, time: timeStr, category, text,
        severity: row.severity ?? 1,
        reporter: row.reporter || '',
        edited,
      }
    })
  } catch (err) {
    annotError.value = err.message || String(err)
  } finally {
    annotLoading.value = false
  }
}

// ── Lifecycle ──────────────────────────────────────────────
onMounted(async () => {
  window.addEventListener('resize', onChartResize)
  currentDate.value = todayStr()
  detailRange.value = 'today'
  detailMetrics.value = new Set(['hb', 'bp', 'temp', 'br'])
  detailRawData.value = null
  detailDailySummary.value = {}
  customDateLabel.value = '選日期'
  updateStatsHead()

  await loadAnnotations()
  // Show cached overview data immediately while fetch runs
  const initRows = overviewStore.overviewTodayData[memberId.value]
    || overviewStore.overviewAllData[memberId.value]
    || []
  if (initRows.length) renderDetailStats(initRows)
  await loadDetailChart()
  if (detailRange.value === 'today') {
    renderDetailStats(detailRawData.value || [])
    if (!detailRawData.value?.length) await goToLatestDate()
  }
})

onUnmounted(() => window.removeEventListener('resize', onChartResize))

watch(() => route.params.id, async (newId) => {
  if (!newId) return
  detailRawData.value = null
  detailDailySummary.value = {}
  detailRange.value = 'today'
  detailMetrics.value = new Set(['hb', 'bp', 'temp', 'br'])
  currentDate.value = todayStr()
  customDateLabel.value = '選日期'
  updateStatsHead()
  await loadAnnotations()
  // Show cached overview data immediately while fetch runs
  const initRows = overviewStore.overviewTodayData[newId]
    || overviewStore.overviewAllData[newId]
    || []
  if (initRows.length) renderDetailStats(initRows)
  await loadDetailChart()
  if (detailRange.value === 'today') {
    renderDetailStats(detailRawData.value || [])
    if (!detailRawData.value?.length) await goToLatestDate()
  }
})
</script>

<style scoped>
/* ══ MEMBER DETAIL ══ */
.det-main{padding:24px 32px;max-width:1100px;margin:0 auto;display:flex;flex-direction:column;gap:18px;}
.det-header{display:flex;align-items:center;gap:12px;margin-bottom:4px;flex-wrap:wrap;}
.btn-back{display:flex;align-items:center;gap:6px;padding:8px 14px;background:var(--surface);border:1.5px solid var(--border);border-radius:var(--r-md);color:var(--text-mid);font-size:14px;font-weight:600;transition:all .15s;cursor:pointer;}
.btn-back:hover{border-color:var(--mint);color:var(--mint-dark);background:var(--mint-xlight);}
.det-member-info{flex:1;}
.det-member-id{font-size:19px;font-weight:800;letter-spacing:-.3px;}
.det-member-sub{font-size:13px;color:var(--text-dim);margin-top:2px;}
.btn-export{display:flex;align-items:center;gap:6px;padding:8px 16px;background:var(--surface);border:1.5px solid var(--border);border-radius:var(--r-sm);color:var(--text-mid);font-size:13px;font-weight:600;transition:all .15s;cursor:pointer;}
.btn-export:hover{border-color:var(--mint);color:var(--mint-dark);background:var(--mint-xlight);}
.btn-sync-day{display:flex;align-items:center;gap:6px;padding:7px 12px;background:var(--bg-alt);border:1.5px solid var(--border);border-radius:999px;color:var(--text-dim);font-size:12px;font-weight:700;transition:all .15s;cursor:pointer;}
.btn-sync-day:hover{border-color:var(--mint);color:var(--mint-dark);background:var(--mint-xlight);}
.btn-sync-day:disabled{opacity:.6;cursor:default;}
.btn-search-det{display:flex;align-items:center;gap:5px;padding:7px 14px;background:var(--mint-xlight);border:1.5px solid var(--mint-light);border-radius:999px;color:var(--mint-dark);font-size:12px;font-weight:700;transition:all .15s;cursor:pointer;}
.btn-search-det:hover{background:var(--mint-light);border-color:var(--mint);}

/* Chart card */
.det-chart-card{background:linear-gradient(180deg,rgba(255,255,255,.92),rgba(249,252,250,.84));border:1px solid var(--glass-line);border-radius:var(--r-xl);box-shadow:0 12px 34px rgba(66,98,81,.08);backdrop-filter:blur(10px);overflow:hidden;}
.det-chart-ctrl{display:flex;align-items:center;gap:10px;padding:16px 22px 12px;flex-wrap:wrap;border-bottom:1px solid var(--border-light);}
.det-metric-tabs{display:flex;gap:6px;flex-wrap:wrap;}
.det-metric-btn{padding:7px 16px;border-radius:20px;background:var(--bg-alt);border:1.5px solid var(--border);font-size:13px;font-weight:600;color:var(--text-dim);transition:all .13s;cursor:pointer;}
.det-metric-btn:hover{border-color:var(--mint);color:var(--mint-dark);}
.det-metric-btn.active{background:var(--mint);border-color:var(--mint);color:#fff;}
.det-range-tabs{display:flex;gap:6px;margin-left:auto;align-items:center;}
.det-range-btn{padding:6px 14px;border-radius:20px;background:var(--surface);border:1.5px solid var(--border);font-size:12px;font-weight:600;color:var(--text-dim);transition:all .13s;cursor:pointer;}
.det-range-btn:hover{border-color:var(--mint);color:var(--mint-dark);}
.det-range-btn.active{background:var(--mint-xlight);border-color:var(--mint);color:var(--mint-dark);}
.det-date-pick-wrap{position:relative;}

/* ── 日期月曆 Modal ── */
.det-cal-overlay{position:fixed;inset:0;background:rgba(0,0,0,.38);z-index:500;display:flex;align-items:center;justify-content:center;}
.det-cal-panel{background:#fff;border-radius:var(--r-xl);box-shadow:0 20px 60px rgba(40,70,55,.18);padding:20px;min-width:300px;max-width:340px;width:90vw;}
.det-cal-close{margin-left:auto;background:transparent;border:none;font-size:16px;color:var(--text-dim);cursor:pointer;padding:4px 8px;border-radius:var(--r-sm);}
.det-cal-close:hover{background:var(--bg-alt);color:var(--text);}
.ps-cal-header{display:flex;align-items:center;gap:8px;margin-bottom:14px;}
.ps-cal-month-label{flex:1;text-align:center;font-size:15px;font-weight:700;color:var(--text);}
.ps-cal-nav{background:transparent;border:1.5px solid var(--border);border-radius:var(--r-sm);padding:5px 12px;color:var(--text-mid);cursor:pointer;font-size:16px;transition:all .13s;}
.ps-cal-nav:hover{border-color:var(--mint);color:var(--mint-dark);background:var(--mint-xlight);}
.ps-cal-loading{text-align:center;padding:24px;font-size:13px;color:var(--text-dim);}
.ps-cal-grid{display:grid;grid-template-columns:repeat(7,1fr);gap:4px;}
.ps-cal-dow{display:flex;align-items:center;justify-content:center;height:32px;font-size:11px;font-weight:600;color:var(--text-dim);}
.ps-cal-day{display:flex;align-items:center;justify-content:center;height:36px;border-radius:var(--r-sm);font-size:13px;color:var(--text-dim);opacity:.35;cursor:default;position:relative;}
.ps-cal-day.has-data{opacity:1;color:var(--mint-dark);background:var(--mint-xlight);border:1px solid var(--mint-light);cursor:pointer;font-weight:600;}
.ps-cal-day.has-data:hover{background:var(--mint-light);border-color:var(--mint);transform:scale(1.06);}
.ps-cal-day.is-today::after{content:'';position:absolute;bottom:4px;left:50%;transform:translateX(-50%);width:5px;height:5px;border-radius:50%;background:var(--orange);}
.ps-cal-day.empty{opacity:0;pointer-events:none;}
.det-range-btn.date-pick-btn{display:flex;align-items:center;gap:4px;}
.det-chart-body{padding:18px 22px 22px;min-height:200px;}

/* Stats row */
.det-stats-card{background:linear-gradient(180deg,rgba(255,255,255,.92),rgba(249,252,250,.84));border:1px solid var(--glass-line);border-radius:var(--r-xl);box-shadow:0 12px 34px rgba(66,98,81,.08);backdrop-filter:blur(10px);padding:20px 24px;}
.det-stats-head{font-size:12px;font-weight:700;color:var(--text-dim);text-transform:uppercase;letter-spacing:.6px;margin-bottom:14px;}

/* 4 Action buttons */
.det-actions{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;}
.det-action-btn{display:flex;flex-direction:column;align-items:center;gap:8px;padding:22px 14px;background:linear-gradient(180deg,rgba(255,255,255,.92),rgba(246,251,248,.82));border:1px solid var(--glass-line);border-radius:var(--r-xl);transition:all .18s;box-shadow:0 10px 30px rgba(66,98,81,.07);backdrop-filter:blur(8px);text-align:center;cursor:pointer;}
.det-action-btn:hover{border-color:rgba(122,170,150,.48);background:linear-gradient(180deg,rgba(244,250,246,.96),rgba(236,246,240,.88));transform:translateY(-2px);box-shadow:0 14px 34px rgba(66,98,81,.11);}
.det-action-icon{font-size:30px;line-height:1;}
.det-action-label{font-size:13px;font-weight:700;color:var(--text-mid);}
.det-action-sub{font-size:11px;color:var(--text-dim);}
@media(max-width:600px){.det-actions{grid-template-columns:repeat(2,1fr);}}

/* Notes */
.det-notes-card{background:linear-gradient(180deg,rgba(255,255,255,.92),rgba(249,252,250,.84));border:1px solid var(--glass-line);border-radius:var(--r-xl);box-shadow:0 12px 34px rgba(66,98,81,.08);backdrop-filter:blur(10px);padding:20px 24px;}
.det-notes-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;}
.det-notes-title{font-size:14px;font-weight:700;}
.note-hint{font-size:11px;color:var(--text-dim);margin-top:6px;}

/* Annotation cards */
.annot-empty{font-size:13px;color:var(--text-dim);text-align:center;line-height:1.6;}
.annot-card{border:1px solid var(--border-light);border-radius:var(--r-md);padding:12px 14px;margin-bottom:8px;}
.annot-card-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;}
.annot-card-meta{display:flex;align-items:center;gap:8px;flex-wrap:wrap;}
.annot-card-time{font-size:12px;color:var(--text-dim);}
.annot-card-cat{font-size:11px;font-weight:700;padding:2px 8px;border-radius:6px;background:var(--mint-xlight);color:var(--mint-dark);}
.annot-card-cat.cat-其他{background:var(--bg-alt);color:var(--text-mid);}
.annot-card-text{font-size:13px;color:var(--text-mid);line-height:1.5;white-space:pre-wrap;word-break:break-word;}
.annot-card-author{font-size:11px;color:var(--text-dim);}
.annot-card-sev{font-size:11px;font-weight:700;padding:2px 8px;border-radius:6px;}
.annot-card-sev.sev-1{background:var(--green-light);color:var(--green);}
.annot-card-sev.sev-2{background:var(--orange-light);color:var(--orange);}
.annot-card-sev.sev-3{background:var(--red-light);color:var(--red);}
.annot-card-edited{font-size:11px;color:var(--text-dim);font-style:italic;}
.annot-card-actions{display:flex;gap:4px;flex-shrink:0;}
.annot-icon-btn{background:none;border:none;cursor:pointer;font-size:13px;padding:2px 5px;border-radius:5px;line-height:1;opacity:.6;transition:opacity .15s,background .15s;}
.annot-icon-btn:hover{opacity:1;background:var(--mint-xlight);}
.annot-icon-btn.danger:hover{background:var(--red-light);}

.annot-add-btn{background:var(--mint-xlight);color:var(--mint-dark);border:1px solid var(--border-light);border-radius:var(--r-md);
  font-size:12px;font-weight:700;padding:5px 11px;cursor:pointer;transition:background .15s;}
.annot-add-btn:hover{background:var(--mint-light);}

.annot-overlay{position:fixed;inset:0;background:rgba(0,0,0,.38);display:flex;align-items:center;justify-content:center;z-index:1200;padding:16px;}
.annot-panel{background:var(--bg-alt);border-radius:var(--r-lg);padding:18px;width:100%;max-width:440px;
  box-shadow:var(--shadow-md);max-height:88vh;overflow-y:auto;}
.annot-panel-sm{max-width:380px;}
.annot-panel-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:14px;}
.annot-panel-title{font-size:15px;font-weight:700;color:var(--text);}
.annot-field-label{display:block;font-size:12px;font-weight:700;color:var(--text-dim);margin:12px 0 6px;}
.annot-cat-btns{display:flex;gap:6px;flex-wrap:wrap;}
.annot-cat-btn{border:1.5px solid var(--border-light);background:transparent;border-radius:var(--r-md);
  font-size:12px;padding:6px 12px;cursor:pointer;color:var(--text-mid);transition:all .15s;}
.annot-cat-btn.active{background:var(--mint-xlight);border-color:var(--mint-mid);color:var(--mint-dark);font-weight:700;}
.annot-cat-input{width:100%;margin-top:8px;border:1.5px solid var(--border-light);border-radius:var(--r-md);
  padding:7px 10px;font-size:12px;font-family:inherit;color:var(--text-mid);background:transparent;box-sizing:border-box;}
.annot-cat-input:focus{outline:none;border-color:var(--mint-mid);}
.annot-cat-input.active{background:var(--mint-xlight);border-color:var(--mint-mid);color:var(--mint-dark);font-weight:700;}
.annot-textarea{width:100%;border:1.5px solid var(--border-light);border-radius:var(--r-md);padding:10px;
  font-size:13px;font-family:inherit;line-height:1.5;resize:vertical;color:var(--text-mid);background:transparent;box-sizing:border-box;}
.annot-textarea:focus{outline:none;border-color:var(--mint-mid);}
.annot-counter{text-align:right;font-size:11px;color:var(--text-dim);margin-top:4px;}
.annot-save-error{background:var(--red-light);color:var(--red);border-radius:var(--r-md);
  font-size:12px;padding:8px 10px;margin-top:10px;line-height:1.5;}
.annot-del-preview{border:1px solid var(--border-light);border-radius:var(--r-md);padding:10px 12px;margin-bottom:4px;}
.annot-panel-actions{display:flex;gap:8px;justify-content:flex-end;margin-top:16px;}
.annot-btn-cancel,.annot-btn-save,.annot-btn-danger{border-radius:var(--r-md);font-size:13px;font-weight:700;
  padding:8px 18px;cursor:pointer;border:1.5px solid transparent;transition:opacity .15s;}
.annot-btn-cancel{background:transparent;border-color:var(--border-light);color:var(--text-mid);}
.annot-btn-save{background:var(--mint-dark);color:#fff;}
.annot-btn-danger{background:var(--red);color:#fff;}
.annot-btn-cancel:disabled,.annot-btn-save:disabled,.annot-btn-danger:disabled{opacity:.5;cursor:not-allowed;}

/* Loading spinner */
@keyframes det-spin{to{transform:rotate(360deg);}}
.det-loading{display:flex;flex-direction:column;align-items:center;gap:10px;padding:40px 32px;}
.det-spinner{width:28px;height:28px;border:3px solid var(--border);border-top-color:var(--mint-mid);border-radius:50%;animation:det-spin .7s linear infinite;}
.det-loading-text{font-size:13px;color:var(--text-dim);}
.trend-empty{text-align:center;padding:32px;color:var(--text-dim);font-size:13px;}

/* v-html inner stats */
:deep(.det-stats-grid){display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:14px;}
:deep(.det-stat-box){display:flex;flex-direction:column;gap:4px;}
:deep(.det-stat-label){font-size:10px;font-weight:700;color:var(--text-dim);text-transform:uppercase;letter-spacing:.5px;}
:deep(.det-stat-val){font-size:24px;font-weight:800;font-feature-settings:'tnum';color:var(--text);line-height:1.1;}
:deep(.det-stat-val.is-red){color:var(--red);}
:deep(.det-stat-val.is-orange){color:var(--orange);}
:deep(.det-stat-sub){font-size:11px;color:var(--text-dim);margin-top:1px;}

/* SVG chart inside v-html */
:deep(svg){display:block;max-width:100%;}
:deep(.trend-empty){text-align:center;padding:32px;color:var(--text-dim);font-size:13px;}
:deep(.avg-drag-node){transition:opacity .12s,r .12s;}
:deep(.avg-drag-node:hover){opacity:1!important;filter:brightness(.85);}

@media(max-width:800px){.det-main{padding-left:16px;padding-right:16px;}}
</style>
