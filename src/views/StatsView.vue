<template>
  <div class="st-root">
    <div class="st-main" ref="pageEl">

      <!-- 頁首 -->
      <div class="st-header">
        <div>
          <div class="st-title">生理統計分析</div>
          <div class="st-subtitle">VitaLily · {{ tableLabel }}<template v-if="memberId"> · {{ memberId }}</template></div>
          <div v-if="exporting === 'page'" class="st-export-caption st-export-caption-page">會員 <b>{{ memberId }}</b>　{{ selDate }}　{{ rangeLabel }}</div>
        </div>
        <div class="st-head-actions no-export">
          <button type="button" class="st-dl-main" :disabled="!hasData" @click="exportPng('page')">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
            下載整頁圖片
          </button>
          <button type="button" class="st-dl-main" :disabled="!hasData" @click="exportCsv('page')">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
            下載全部資料
          </button>
        </div>
      </div>

      <!-- 工具列 -->
      <!-- 操作用的控制項不截進整頁圖，改在頁首補一行會員與日期 -->
      <div class="st-toolbar no-export">
        <div class="st-tb-group">
          <span class="st-tb-label">分析區間</span>
          <div class="st-seg">
            <button v-for="r in RANGES" :key="r.v" type="button" :class="{ on: range === r.v }" @click="setRange(r.v)">{{ r.label }}</button>
          </div>
        </div>
        <div class="st-tb-group st-cal-wrap" ref="calWrap">
          <span class="st-tb-label">日期</span>
          <button type="button" class="st-date-btn" :aria-expanded="calOpen" @click="toggleCal">
            <span class="num">{{ selDate ? selDate.replace(/-/g, '/') : '選擇日期' }}</span>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
          </button>
          <div v-if="calOpen" class="st-cal" role="dialog" aria-label="選擇日期">
            <div class="st-cal-head">
              <button type="button" class="st-cal-nav" @click="calStep(-1)" aria-label="上個月">‹</button>
              <div class="st-cal-title num">{{ calY }} 年 {{ calM }} 月</div>
              <button type="button" class="st-cal-nav" @click="calStep(1)" aria-label="下個月">›</button>
            </div>
            <div v-if="calLoading" class="st-cal-loading">讀取有資料的日期…</div>
            <div v-else class="st-cal-grid">
              <div v-for="w in ['日','一','二','三','四','五','六']" :key="w" class="st-cal-dow">{{ w }}</div>
              <div v-for="n in calLead" :key="'e' + n"></div>
              <button v-for="c in calCells" :key="c.ds" type="button" class="st-cal-day"
                :class="{ has: c.has, sel: c.ds === selDate, today: c.ds === today }"
                :disabled="!c.has" @click="pickDate(c.ds)">{{ c.d }}</button>
            </div>
            <div class="st-cal-foot">
              <span class="st-cal-legend"><i></i>有監測資料</span>
              <button type="button" class="st-cal-link" @click="jumpLatest">最新一天</button>
            </div>
          </div>
        </div>
        <div class="st-tb-group st-pager-wrap">
          <span class="st-tb-label">切換會員</span>
          <MemberSwitcher :model-value="memberId" @change="setMember" />
        </div>
      </div>

      <!-- 尚未選會員 -->
      <div v-if="!memberId" class="st-empty">
        請先用上方的「切換會員」選擇一位會員。
      </div>

      <template v-else>
        <div v-if="loading" class="st-progress">
          <div class="st-progress-label">讀取資料中… {{ progress.done }} / {{ progress.total }} 天</div>
          <div class="st-progress-bar"><div :style="{ width: progressPct + '%' }"></div></div>
        </div>
        <div v-if="loadError" class="st-error">載入失敗：{{ loadError }} <button type="button" @click="reload">重試</button></div>

        <!-- KPI -->
        <div class="st-kpis">
          <div v-for="k in kpis" :key="k.label" class="st-kpi">
            <div class="st-kpi-label">{{ k.label }}</div>
            <div class="st-kpi-val num">{{ k.val }}<span class="st-kpi-unit">{{ k.unit }}</span></div>
          </div>
        </div>

        <div v-if="!loading && !periodSum.minutes" class="st-empty">
          {{ rangeLabel }} 沒有監測資料。
          <button type="button" class="st-link" @click="jumpLatest">跳到 {{ memberId }} 最新有資料的日期</button>
        </div>

        <!-- 01 區間與姿態占比 -->
        <section class="st-card" ref="cardDist">
          <div v-if="exporting === 'dist'" class="st-export-caption"><b>{{ memberId }}</b>　{{ selDate }}　{{ rangeLabel }}　· VitaLily {{ tableLabel }}</div>
          <div class="st-card-head">
            <div>
              <div class="st-card-title"><span class="st-card-idx">01</span>區間與姿態占比</div>
              <div class="st-card-desc">各數值區間、各姿態占有效量測時間的比例</div>
            </div>
            <DlMenu class="no-export" label="區間與姿態占比" @png="exportPng('dist')" @csv="exportCsv('dist')" />
          </div>
          <div class="st-donuts">
            <div v-for="d in donuts" :key="d.key" class="st-donut-block">
              <div class="st-donut-name">{{ d.name }}<span>{{ rangeLabel }}<template v-if="d.total"> · 共 {{ d.total }} 分</template></span></div>
              <div v-if="!d.total" class="st-card-desc">這段期間沒有{{ d.name }}資料</div>
              <div v-else class="st-donut-row" @mouseleave="d.hl = -1">
                <svg class="st-donut-svg" :class="{ dim: d.hl >= 0 }" viewBox="0 0 132 132">
                  <path v-for="s in d.segs" :key="s.i" :d="s.path" :class="{ hl: d.hl === s.i }" fill="none" :stroke="d.colors[s.i]" stroke-width="14" @mouseenter="d.hl = s.i" />
                  <text class="st-d-val num" x="66" y="66" text-anchor="middle">{{ d.topPct }}%</text>
                  <text class="st-d-lab" x="66" y="84" text-anchor="middle">{{ d.topLabel }}</text>
                </svg>
                <table class="st-dist">
                  <tr v-for="(r, i) in d.rows" :key="r.label" @mouseenter="d.hl = i">
                    <td class="rng"><i class="sw" :style="{ background: d.colors[i] }"></i>{{ r.label }}</td>
                    <td class="min num">{{ r.v }} 分</td>
                    <td class="pct num">{{ pct(r.v, d.total) }}%</td>
                  </tr>
                </table>
              </div>
            </div>
            <div class="st-donut-block">
              <div class="st-donut-name">姿態摘要<span>{{ rangeLabel }}</span></div>
              <div v-if="!facts" class="st-card-desc">這段期間沒有姿態資料</div>
              <dl v-else class="st-facts">
                <div v-for="f in facts" :key="f.k"><dt>{{ f.k }}</dt><dd class="num">{{ f.v }}<small>{{ f.s }}</small></dd></div>
              </dl>
            </div>
          </div>
        </section>

        <!-- 02 24 小時分布 -->
        <section class="st-card" ref="cardHeat">
          <div v-if="exporting === 'heat'" class="st-export-caption"><b>{{ memberId }}</b>　{{ selDate }}　{{ rangeLabel }}　· VitaLily {{ tableLabel }}</div>
          <div class="st-card-head">
            <div>
              <div class="st-card-title"><span class="st-card-idx">02</span>24 小時分布</div>
              <div class="st-card-desc">每格為一小時，斜線代表該小時沒有資料</div>
            </div>
            <div class="st-head-row">
              <div class="st-seg">
                <button v-for="m in METRICS" :key="m.v" type="button" :class="{ on: metric === m.v }" @click="setMetric(m.v)">{{ m.label }}</button>
              </div>
              <DlMenu class="no-export" label="24 小時分布" @png="exportPng('heat')" @csv="exportCsv('heat')" />
            </div>
          </div>
          <div class="st-card-body">
            <div class="st-hm-scroll">
              <div class="st-hm">
                <div></div>
                <div v-for="h in 24" :key="'x' + h" class="st-hm-x num">{{ (h - 1) % 3 === 0 ? h - 1 : '' }}</div>
                <template v-for="ds in heatDates" :key="ds">
                  <div class="st-hm-y num" :class="{ sel: ds === selDate }">{{ mmdd(ds) }}</div>
                  <div v-for="(c, h) in hoursOf(ds)" :key="ds + h" class="st-cell" :class="{ empty: !c }"
                    :style="c ? { background: cellColor(c) } : null"
                    @mousemove="c && showTip($event, cellTip(ds, h, c))" @mouseleave="hideTip"></div>
                </template>
              </div>
            </div>
            <div class="st-hm-legend">
              <div class="st-lg"><i class="st-lg-empty"></i>無資料</div>
              <div v-if="metric === 'act'" class="st-lg-cats">
                <span v-for="(p, i) in POSTURES" :key="p.name" class="st-lg"><i :style="{ background: POSTURE_COLORS[i] }"></i>{{ p.name }}</span>
              </div>
              <div v-else class="st-lg num">
                {{ scale.min }} {{ scale.unit }}
                <span class="st-lg-scale"><i v-for="(c, i) in scale.colors" :key="i" :style="{ background: c }"></i></span>
                {{ scale.max }}
              </div>
            </div>
          </div>
          <div class="st-card-foot">{{ METRIC_FOOT[metric] }}</div>
        </section>

        <!-- 03 每日監測時間 -->
        <section class="st-card" ref="cardBars">
          <div v-if="exporting === 'bars'" class="st-export-caption"><b>{{ memberId }}</b>　{{ selDate }}　近 {{ barSpan }} 日　· VitaLily {{ tableLabel }}</div>
          <div class="st-card-head">
            <div>
              <div class="st-card-title"><span class="st-card-idx">03</span>每日監測時間</div>
              <div class="st-card-desc">每日有效紀錄分鐘數，點選長條可切換日期</div>
            </div>
            <div class="st-head-row">
              <div class="st-seg">
                <button type="button" :class="{ on: barSpan === 7 }" @click="setBarSpan(7)">7 日</button>
                <button type="button" :class="{ on: barSpan === 30 }" @click="setBarSpan(30)">30 日</button>
              </div>
              <DlMenu class="no-export" label="每日監測時間" @png="exportPng('bars')" @csv="exportCsv('bars')" />
            </div>
          </div>
          <div class="st-card-body" ref="barsBox">
            <svg :viewBox="`0 0 ${bars.W} ${bars.H}`" class="st-bars">
              <g v-for="t in bars.ticks" :key="'t' + t.v">
                <line :x1="bars.PL" :x2="bars.W - 8" :y1="t.y" :y2="t.y" :stroke="t.v ? '#edf2ef' : '#d2e2d9'" />
                <text class="st-axis num" :x="bars.PL - 8" :y="t.y + 4" text-anchor="end">{{ t.v }}</text>
              </g>
              <g v-for="b in bars.items" :key="b.ds" class="st-bar" @click="pickDate(b.ds)"
                @mousemove="showTip($event, `<b>${mmdd(b.ds)}</b><br>有效紀錄 ${b.v} 分`)" @mouseleave="hideTip">
                <rect :x="b.slotX" :y="bars.PT" :width="b.slotW" :height="bars.ih" fill="transparent" />
                <rect class="b" :x="b.x" :y="b.y" :width="b.w" :height="b.h" rx="2" :fill="b.on ? 'var(--bar-on)' : 'var(--bar)'" />
                <text v-if="bars.n <= 7 && b.v" class="st-axis num" :x="b.x + b.w / 2" :y="b.y - 6" text-anchor="middle" :style="b.on ? 'fill:var(--text)' : ''">{{ b.v }}</text>
                <text v-if="b.showLab" class="st-axis num" :x="b.x + b.w / 2" :y="bars.H - 8" text-anchor="middle" :style="b.on ? 'fill:var(--text);font-weight:700' : ''">{{ mmdd(b.ds) }}</text>
              </g>
            </svg>
          </div>
        </section>
      </template>
    </div>

    <div class="st-tip" :style="tip.style" v-html="tip.html"></div>
    <div class="st-toast" :class="{ show: toastMsg }" role="status">{{ toastMsg }}</div>
  </div>
</template>

<script setup>
import { ref, reactive, computed, watch, onMounted, onUnmounted, nextTick, h } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { toPng } from 'html-to-image'
import MemberSwitcher from '@/components/MemberSwitcher.vue'
import { useNavStore } from '@/stores/nav.js'
import { useDashboardStore } from '@/stores/dashboard.js'
import { TABLE_LABELS } from '@/lib/supabase.js'
import { todayStr } from '@/utils/format.js'
import {
  HR_BINS, RR_BINS, POSTURES, addDays, mmdd,
  loadDays, loadMonthDays, latestDataDate, mergeDays,
} from '@/utils/stats.js'

const route = useRoute()
const router = useRouter()
const navStore = useNavStore()
const dashStore = useDashboardStore()

// ── 常數 ─────────────────────────────────────────────
const RANGES = [{ v: 'day', label: '單日', span: 1 }, { v: '7', label: '近 7 日', span: 7 }, { v: '30', label: '近 30 日', span: 30 }]
const METRICS = [{ v: 'hr', label: '心跳' }, { v: 'rr', label: '呼吸' }, { v: 'act', label: '姿態' }, { v: 'cov', label: '資料覆蓋' }]
/* 莫蘭蒂色：灰調低飽和，但色相分開、明度和白底拉開 */
const BIN_COLORS = ['#7f9cb8', '#8eab8c', '#d2ad6e', '#c27f76']
const POSTURE_COLORS = ['#a9aca8', '#7f9cb8', '#8eab8c', '#d2ad6e', '#a294b8', '#c27f76']
const HEAT = ['#a7bccd', '#89ada6', '#b9b07a', '#cf9466', '#a5625d']
const COVER = ['#bccbd8', '#9cb2c6', '#7d98b2', '#5f7d9a', '#435f7c']
const SCALES = {
  hr: { key: 'hr', min: 70, max: 115, unit: 'bpm', colors: HEAT },
  rr: { key: 'rr', min: 12, max: 22, unit: '次/分', colors: HEAT },
  cov: { key: 'min', min: 0, max: 60, unit: '分', colors: COVER },
}
const METRIC_FOOT = {
  hr: '顏色由藍到紅只表示數值由低到高，不代表臨床風險。',
  rr: '顏色由藍到紅只表示數值由低到高，不代表臨床風險。',
  cov: '顏色越深代表該小時有資料的分鐘越多（滿格為 60 分）。',
  act: '每格顯示該小時占最多分鐘的姿態；滑鼠移入可看各姿態分鐘數。',
}

// ── 狀態 ─────────────────────────────────────────────
const today = todayStr()
const tableLabel = computed(() => TABLE_LABELS[navStore.currentTable] || navStore.currentTable || '')
const memberId = ref(String(route.query.member || dashStore.currentMemberId || '').replace(/^ALL$/, ''))
const selDate = ref(String(route.query.date || ''))
const range = ref(readPref('vd_stats_range', '7', ['day', '7', '30']))
const metric = ref(readPref('vd_stats_metric', 'hr', ['hr', 'rr', 'act', 'cov']))
const barSpan = ref(Number(readPref('vd_stats_bars', '7', ['7', '30'])))
const days = ref({})
const loading = ref(false)
const loadError = ref('')
const progress = reactive({ done: 0, total: 0 })
const progressPct = computed(() => progress.total ? Math.round(progress.done / progress.total * 100) : 0)

function readPref(k, def, allowed) {
  try { const v = localStorage.getItem(k); return allowed.includes(v) ? v : def } catch { return def }
}
function writePref(k, v) { try { localStorage.setItem(k, String(v)) } catch { /* 私密模式下寫不進去也無妨 */ } }

const rangeSpan = computed(() => RANGES.find(r => r.v === range.value).span)
const rangeLabel = computed(() => range.value === 'day' ? mmdd(selDate.value || today) : `近 ${rangeSpan.value} 日`)
const datesBack = n => Array.from({ length: n }, (_, i) => addDays(selDate.value, i - n + 1))
const periodDates = computed(() => selDate.value ? datesBack(rangeSpan.value) : [])
const heatDates = computed(() => selDate.value ? datesBack(range.value === '30' ? 14 : 7) : [])   // 熱力圖最多 14 列，維持可讀
const barDates = computed(() => selDate.value ? datesBack(barSpan.value) : [])
const periodSum = computed(() => mergeDays(periodDates.value.map(d => days.value[d])))
const selSum = computed(() => days.value[selDate.value])
const hasData = computed(() => !!periodSum.value.minutes)

// ── 載入 ─────────────────────────────────────────────
let loadToken = 0
async function reload() {
  const table = navStore.currentTable
  if (!table || !memberId.value) return
  const my = ++loadToken
  loadError.value = ''
  if (!selDate.value) {
    selDate.value = (await latestDataDate(table, memberId.value)) || today
    if (my !== loadToken) return
    syncQuery()
  }
  const need = [...new Set([...periodDates.value, ...heatDates.value, ...barDates.value])].filter(d => d <= today)
  const missing = need.filter(d => !days.value[d] || d === today)
  // 上一輪還在載入時被這輪取代，要在這裡收掉進度條，否則會一直卡住
  if (!missing.length) { loading.value = false; return }
  loading.value = true
  progress.done = 0; progress.total = missing.length
  try {
    const got = await loadDays(table, memberId.value, missing, today, (d, t) => { if (my === loadToken) { progress.done = d; progress.total = t } })
    if (my !== loadToken) return
    days.value = { ...days.value, ...got }
  } catch (e) {
    if (my === loadToken) loadError.value = e.message || String(e)
  } finally {
    if (my === loadToken) loading.value = false
  }
}
function syncQuery() {
  router.replace({ path: '/stats', query: { member: memberId.value || undefined, date: selDate.value || undefined } })
}

function setMember(id) {
  memberId.value = id
  days.value = {}
  calOpen.value = false
  dashStore.currentMemberId = id
  syncQuery(); reload()
}
function pickDate(ds) { selDate.value = ds; calOpen.value = false; syncQuery(); reload() }
function setRange(v) { range.value = v; writePref('vd_stats_range', v); reload() }
function setMetric(v) { metric.value = v; writePref('vd_stats_metric', v) }
function setBarSpan(n) { barSpan.value = n; writePref('vd_stats_bars', n); reload() }
async function jumpLatest() {
  const ds = await latestDataDate(navStore.currentTable, memberId.value)
  if (ds) pickDate(ds); else toast(`${memberId.value} 目前沒有任何資料`)
}

// ── KPI ──────────────────────────────────────────────
const kpis = computed(() => {
  const s = selSum.value, d = mmdd(selDate.value || today)
  return [
    { label: `${d} 有效紀錄`, val: s ? s.minutes : '—', unit: '分' },
    { label: `${d} 監測時段`, val: s ? s.hourCount : '—', unit: '個' },
    { label: `${d} 平均心跳`, val: s?.avgHr ?? '—', unit: 'bpm' },
    { label: range.value === 'day' ? '當日累積' : `近 ${rangeSpan.value} 日累積`, val: periodSum.value.minutes.toLocaleString(), unit: '分' },
  ]
})

// ── 01 圓環 ──────────────────────────────────────────
function arc(cx, cy, r, a0, a1) {
  const p = a => [cx + r * Math.sin(a), cy - r * Math.cos(a)]
  const [x0, y0] = p(a0), [x1, y1] = p(a1)
  return `M${x0.toFixed(2)} ${y0.toFixed(2)}A${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`
}
function pct(v, total) { return total ? Math.round(v / total * 100) : 0 }
const hlState = reactive({ hr: -1, rr: -1, act: -1 })
function makeDonut(key, name, labels, counts, colors) {
  const total = counts.reduce((a, b) => a + b, 0)
  const rows = labels.map((label, i) => ({ label, v: counts[i] }))
  let a = 0
  const segs = []
  rows.forEach((r, i) => {
    const a1 = a + (total ? r.v / total : 0) * Math.PI * 2
    // 很小的區段縮小間隙，避免頭尾顛倒畫成反向弧
    const g = Math.min(0.025, (a1 - a) / 4)
    if (r.v) segs.push({ i, path: arc(66, 66, 54, a + g, a1 - g) })
    a = a1
  })
  const top = rows.reduce((m, r) => r.v > m.v ? r : m, rows[0])
  return reactive({
    key, name, rows, segs, colors, total,
    topPct: pct(top.v, total), topLabel: top.label,
    get hl() { return hlState[key] }, set hl(v) { hlState[key] = v },
  })
}
const donuts = computed(() => {
  const s = periodSum.value
  return [
    makeDonut('hr', '心跳', HR_BINS.map(b => b.label), s.hr, BIN_COLORS),
    makeDonut('rr', '呼吸', RR_BINS.map(b => b.label), s.rr, BIN_COLORS),
    makeDonut('act', '姿態', POSTURES.map(p => p.name), s.act, POSTURE_COLORS),
  ]
})
// 姿態摘要：保留原「動作姿態統計」的 KPI（主要姿態、活動時段），再補活動與異常分鐘
const facts = computed(() => {
  const t = periodSum.value.act, total = t.reduce((a, b) => a + b, 0)
  if (!total) return null
  const ti = t.indexOf(Math.max(...t))
  const hours = [], abn = { n: 0 }
  periodDates.value.forEach(ds => (days.value[ds]?.hours || []).forEach((c, hh) => {
    if (!c) return
    hours.push(hh)
    if (c.act[5] > 0) abn.n++
  }))
  return [
    { k: '主要姿態', v: POSTURES[ti].name, s: `${pct(t[ti], total)}%` },
    { k: '活動時段', v: `${Math.min(...hours)}:00`, s: `至 ${Math.max(...hours) + 1}:00` },
    { k: '活動分鐘（走路＋跑步）', v: t[1] + t[2] + t[3], s: '分' },
    { k: '姿勢異常', v: t[5], s: `分 · ${abn.n} 個時段` },
  ]
})

// ── 02 熱力圖 ────────────────────────────────────────
const scale = computed(() => SCALES[metric.value] || SCALES.hr)
const hoursOf = ds => days.value[ds]?.hours || Array(24).fill(null)
const topAct = act => act.indexOf(Math.max(...act))
function cellColor(c) {
  if (metric.value === 'act') return c.act.some(Boolean) ? POSTURE_COLORS[topAct(c.act)] : '#e3e6e4'
  const s = scale.value, v = c[s.key]
  if (v === null || v === undefined) return '#e3e6e4'
  const t = Math.max(0, Math.min(0.999, (v - s.min) / (s.max - s.min)))
  return s.colors[Math.floor(t * 5)]
}
function cellTip(ds, hh, c) {
  const acts = c.act.map((v, i) => v ? `${POSTURES[i].name} ${v}` : '').filter(Boolean).join(' · ')
  return `<b>${mmdd(ds)}　${hh}:00–${hh + 1}:00</b><br>平均心跳 ${c.hr ?? '—'} bpm · 呼吸 ${c.rr ?? '—'} 次/分<br>有資料 ${c.min} 分` +
    (acts ? (metric.value === 'act' ? `<br>${acts}（分）` : ` · 主要姿態 ${POSTURES[topAct(c.act)].name}`) : '')
}

// ── 03 長條 ──────────────────────────────────────────
const barsBox = ref(null)
const barsW = ref(920)
const bars = computed(() => {
  // viewBox 跟著容器寬度走，手機上字級才不會被等比縮到看不見
  const W = Math.max(320, barsW.value), H = W < 600 ? 200 : 220, PL = 40, PT = 14, PB = 28
  const iw = W - PL - 8, ih = H - PT - PB
  const list = barDates.value.map(ds => ({ ds, v: days.value[ds]?.minutes || 0 }))
  const n = list.length || 1
  const peak = Math.max(0, ...list.map(b => b.v))
  // 上限至少 200，超過就往上取到 50 的倍數，並留一格給數值標籤
  const max = Math.max(200, Math.ceil((peak + 15) / 50) * 50)
  const stepV = max > 300 ? 100 : 50
  const ticks = []
  for (let v = 0; v <= max; v += stepV) ticks.push({ v, y: PT + ih - v / max * ih })
  const slotW = iw / n, w = Math.min(36, slotW * 0.6), every = W < 600 ? 10 : 5
  const items = list.map((b, i) => {
    const bh = b.v / max * ih
    const x = PL + i * slotW + (slotW - w) / 2
    const on = b.ds === selDate.value
    return { ...b, slotX: PL + i * slotW, slotW, x, w, h: Math.max(bh, b.v ? 1 : 0), y: PT + ih - bh, on, showLab: n <= 7 || i % every === every - 1 || on }
  })
  return { W, H, PL, PT, ih, n, ticks, items }
})
function measureBars() { if (barsBox.value) barsW.value = barsBox.value.clientWidth - 44 }

// ── 提示框、訊息 ──────────────────────────────────────
const tip = reactive({ html: '', style: { opacity: 0, left: '0px', top: '0px' } })
function showTip(e, html) {
  tip.html = html
  tip.style = { opacity: 1, left: Math.min(e.clientX + 14, window.innerWidth - 260) + 'px', top: (e.clientY + 16) + 'px' }
}
function hideTip() { tip.style = { ...tip.style, opacity: 0 } }
const toastMsg = ref('')
let toastT
function toast(msg) { toastMsg.value = msg; clearTimeout(toastT); toastT = setTimeout(() => toastMsg.value = '', 1800) }

// ── 月曆 ─────────────────────────────────────────────
const calWrap = ref(null)
const calOpen = ref(false)
const calLoading = ref(false)
const calY = ref(0), calM = ref(0)
const calHas = ref(new Set())
const calLead = computed(() => new Date(calY.value, calM.value - 1, 1).getDay())
const calCells = computed(() => {
  const n = new Date(calY.value, calM.value, 0).getDate()
  return Array.from({ length: n }, (_, i) => {
    const ds = `${calY.value}-${String(calM.value).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`
    return { ds, d: i + 1, has: calHas.value.has(ds) }
  })
})
// 快速連按換月時，較慢回來的舊月份結果不能蓋掉目前月份
let calToken = 0
async function loadCal() {
  const my = ++calToken
  calLoading.value = true
  let has
  try { has = await loadMonthDays(navStore.currentTable, memberId.value, calY.value, calM.value) }
  catch { has = new Set() }
  if (my !== calToken) return
  calHas.value = has
  calLoading.value = false
}
function toggleCal() {
  calOpen.value = !calOpen.value
  if (!calOpen.value) return
  const base = selDate.value || today
  calY.value = +base.slice(0, 4); calM.value = +base.slice(5, 7)
  loadCal()
}
function calStep(d) {
  const dt = new Date(calY.value, calM.value - 1 + d, 1)
  calY.value = dt.getFullYear(); calM.value = dt.getMonth() + 1
  loadCal()
}
function onDocClick(e) { if (calOpen.value && calWrap.value && !calWrap.value.contains(e.target)) calOpen.value = false }
function onDocKey(e) { if (e.key === 'Escape') calOpen.value = false }

// ── 下載：圖片（PNG）與資料（CSV） ───────────────────
const pageEl = ref(null), cardDist = ref(null), cardHeat = ref(null), cardBars = ref(null)
const exporting = ref('')
const CARD_NAME = { dist: '區間與姿態占比', heat: '24小時分布', bars: '每日監測時間' }
const rangeText = () => range.value === 'day' ? '單日' : `近${rangeSpan.value}日`
const fileBase = part => `生理統計_${memberId.value}_${selDate.value}_${rangeText()}${part ? '_' + part : ''}`

function save(href, name) {
  const a = document.createElement('a')
  a.href = href; a.download = name
  document.body.appendChild(a); a.click(); document.body.removeChild(a)
  toast(`已下載 ${name}`)
}
async function exportPng(key) {
  const node = { page: pageEl, dist: cardDist, heat: cardHeat, bars: cardBars }[key].value
  if (!node) return
  // 截圖時補上會員與日期，傳出去才看得出是誰、哪一天
  exporting.value = key
  await nextTick()
  try {
    const url = await toPng(node, {
      pixelRatio: 2,
      backgroundColor: key === 'page' ? '#eef4ef' : '#ffffff',
      // .st-main 置中靠 margin:auto，複製出來的節點會帶著左邊距被往右推而裁切
      style: { margin: '0' },
      filter: n => !(n.classList && n.classList.contains('no-export')),
    })
    save(url, `${fileBase(key === 'page' ? '' : CARD_NAME[key])}.png`)
  } catch (err) {
    console.error('[Stats] exportPng', err); toast('圖片產生失敗，請再試一次')
  } finally {
    exporting.value = ''
  }
}
function csvRows(key) {
  if (key === 'dist') {
    const rows = [['指標', '區間', '分鐘', '占比(%)']]
    const s = periodSum.value
    const push = (name, labels, counts) => {
      const total = counts.reduce((a, b) => a + b, 0)
      labels.forEach((l, i) => rows.push([name, l, counts[i], total ? (counts[i] / total * 100).toFixed(1) : '0']))
    }
    push('心跳', HR_BINS.map(b => b.label), s.hr)
    push('呼吸', RR_BINS.map(b => b.label), s.rr)
    push('姿態', POSTURES.map(p => `${p.name}（代碼 ${p.codes.join('/')}）`), s.act)
    return rows
  }
  if (key === 'heat') {
    // 保留無資料的小時（空白），對方才分得出「沒戴」和「數值低」
    const rows = [['日期', '小時', '有資料分鐘', '平均心跳(bpm)', '平均呼吸(次/分)', '主要姿態', ...POSTURES.map(p => `${p.name}(分)`)]]
    datesBack(range.value === '30' ? 30 : Math.max(7, rangeSpan.value)).forEach(ds => hoursOf(ds).forEach((c, hh) => rows.push([
      ds, `${hh}:00-${hh + 1}:00`, c ? c.min : 0, c?.hr ?? '', c?.rr ?? '',
      c && c.act.some(Boolean) ? POSTURES[topAct(c.act)].name : '', ...POSTURES.map((p, i) => c ? c.act[i] : ''),
    ])))
    return rows
  }
  return [['日期', '有效紀錄分鐘'], ...barDates.value.map(ds => [ds, days.value[ds]?.minutes || 0])]
}
function exportCsv(key) {
  const line = r => r.map(v => /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v).join(',')
  let lines
  if (key === 'page') {
    lines = [line(['會員', memberId.value]), line(['機構', tableLabel.value]), line(['日期', selDate.value]), line(['分析區間', rangeText()]), '']
    for (const k of ['dist', 'heat', 'bars']) lines.push(`# ${CARD_NAME[k]}`, ...csvRows(k).map(line), '')
  } else {
    lines = csvRows(key).map(line)
  }
  // 加 BOM，Excel 開中文才不會變亂碼
  const blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  save(url, `${fileBase(key === 'page' ? '全部資料' : CARD_NAME[key])}.csv`)
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/* 每張卡片右上的下載選單 */
const DlMenu = {
  props: { label: String },
  emits: ['png', 'csv'],
  setup(props, { emit }) {
    const open = ref(false)
    const el = ref(null)
    const onDoc = e => { if (open.value && el.value && !el.value.contains(e.target)) open.value = false }
    onMounted(() => document.addEventListener('click', onDoc))
    onUnmounted(() => document.removeEventListener('click', onDoc))
    const pick = k => { open.value = false; emit(k) }
    return () => h('div', { class: 'st-dl', ref: el }, [
      h('button', { type: 'button', class: 'st-dl-toggle', 'aria-label': `下載${props.label}`, 'aria-expanded': open.value, onClick: () => { open.value = !open.value } },
        [h('svg', { width: 16, height: 16, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 2.2, 'stroke-linecap': 'round', innerHTML: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>' })]),
      open.value && h('div', { class: 'st-dl-menu', role: 'menu' }, [
        h('button', { type: 'button', role: 'menuitem', onClick: () => pick('png') }, ['下載圖片', h('small', 'PNG')]),
        h('button', { type: 'button', role: 'menuitem', onClick: () => pick('csv') }, ['下載資料', h('small', 'CSV · Excel')]),
      ]),
    ])
  },
}

// ── 生命週期 ──────────────────────────────────────────
onMounted(() => {
  document.addEventListener('click', onDocClick)
  document.addEventListener('keydown', onDocKey)
  window.addEventListener('resize', measureBars)
  nextTick(measureBars)
  reload()
})
onUnmounted(() => {
  document.removeEventListener('click', onDocClick)
  document.removeEventListener('keydown', onDocKey)
  window.removeEventListener('resize', measureBars)
})
// 重新整理時機構要等 App.vue 還原登入才有值
watch(() => navStore.currentTable, (t, old) => { if (t && t !== old) { if (old) days.value = {}; reload() } })
// 上一頁／下一頁時會員與日期可能同時變，兩個都更新完再載入一次
watch(() => route.query, q => {
  const m = String(q.member || ''), d = String(q.date || '')
  let changed = false
  if (m && m !== memberId.value) { memberId.value = m; days.value = {}; calOpen.value = false; changed = true }
  if (d && d !== selDate.value) { selDate.value = d; changed = true }
  if (changed) reload()
})
watch(memberId, () => nextTick(measureBars))
</script>

<style scoped>
.st-root{--bar:#9fb3c6;--bar-hover:#7d98b2;--bar-on:#4f6b87}
.st-main{max-width:1100px;margin:0 auto;padding:24px 32px 72px;display:flex;flex-direction:column;gap:20px}
.num{font-variant-numeric:tabular-nums}

.st-header{display:flex;justify-content:space-between;align-items:flex-end;gap:16px;flex-wrap:wrap;padding:16px 20px;background:rgba(255,255,255,.78);border:1px solid var(--border);border-radius:14px;backdrop-filter:blur(8px)}
.st-title{font-size:26px;font-weight:800;letter-spacing:-.4px;color:var(--text)}
.st-subtitle{font-size:13px;color:var(--text-mid);margin-top:4px}
.st-head-actions{display:flex;gap:8px;flex-wrap:wrap}
.st-dl-main{height:34px;display:inline-flex;align-items:center;gap:6px;padding:0 12px;background:#fff;border:1.5px solid var(--border);border-radius:8px;font-size:13px;font-weight:500;color:var(--text-mid)}
.st-dl-main:hover:not(:disabled){border-color:var(--mint);color:var(--mint-dark);background:var(--mint-xlight)}
.st-dl-main:disabled{opacity:.45;cursor:default}

.st-toolbar{display:flex;align-items:flex-end;gap:20px;flex-wrap:wrap;padding:16px 20px;background:var(--bg-alt);border:1px solid var(--border);border-radius:14px;position:relative;z-index:20}
.st-tb-group{display:flex;flex-direction:column;gap:6px}
.st-tb-label{font-size:11px;font-weight:700;color:var(--text-dim);letter-spacing:.6px}
.st-seg{display:inline-flex;background:#fff;border:1.5px solid var(--border);border-radius:9px;padding:3px;gap:2px}
.st-seg button{border:0;background:transparent;font-size:13px;font-weight:500;color:var(--text-mid);padding:0 12px;height:28px;border-radius:6px;white-space:nowrap}
.st-seg button:hover{color:var(--text)}
.st-seg button.on{background:var(--mint-xlight);color:var(--mint-dark);font-weight:700;box-shadow:inset 0 0 0 1px var(--mint-light)}
.st-pager-wrap{margin-left:auto}

.st-cal-wrap{position:relative}
.st-date-btn{height:36px;min-width:160px;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:0 12px;background:#fff;border:1.5px solid var(--border);border-radius:9px;font-size:14px;color:var(--text)}
.st-date-btn svg{color:var(--text-dim)}
.st-date-btn:hover,.st-date-btn[aria-expanded="true"]{border-color:var(--mint);box-shadow:0 0 0 3px rgba(122,170,150,.18)}
.st-cal{position:absolute;top:calc(100% + 6px);left:0;z-index:30;width:288px;background:#fff;border:1px solid var(--border);border-radius:12px;box-shadow:0 12px 32px rgba(40,70,55,.14);padding:14px}
.st-cal-head{display:flex;align-items:center;gap:8px;margin-bottom:10px}
.st-cal-title{flex:1;text-align:center;font-size:14px;font-weight:700;color:var(--text)}
.st-cal-nav{width:30px;height:30px;border:1px solid var(--border);border-radius:7px;background:#fff;color:var(--text-mid);font-size:16px}
.st-cal-nav:hover{border-color:var(--mint);color:var(--mint-dark)}
.st-cal-loading{padding:40px 0;text-align:center;font-size:13px;color:var(--text-dim)}
.st-cal-grid{display:grid;grid-template-columns:repeat(7,1fr);gap:3px}
.st-cal-dow{height:26px;display:flex;align-items:center;justify-content:center;font-size:11px;color:var(--text-dim)}
.st-cal-day{height:34px;border:0;border-radius:7px;background:transparent;font-size:13px;color:var(--text-light);font-variant-numeric:tabular-nums;position:relative;cursor:default}
.st-cal-day.has{color:var(--text);background:var(--mint-xlight);box-shadow:inset 0 0 0 1px var(--mint-light);cursor:pointer;font-weight:500}
.st-cal-day.has:hover{box-shadow:inset 0 0 0 1.5px var(--mint)}
.st-cal-day.sel{background:var(--mint-dark);color:#fff;box-shadow:none;font-weight:700}
.st-cal-day.today::after{content:'';position:absolute;bottom:4px;left:50%;width:4px;height:4px;margin-left:-2px;border-radius:50%;background:#c27f76}
.st-cal-day.sel.today::after{background:#fff}
.st-cal-foot{display:flex;justify-content:space-between;align-items:center;margin-top:10px;padding-top:10px;border-top:1px solid var(--border-light);font-size:12px;color:var(--text-dim)}
.st-cal-legend{display:flex;align-items:center;gap:6px}
.st-cal-legend i{width:12px;height:12px;border-radius:3px;background:var(--mint-xlight);box-shadow:inset 0 0 0 1px var(--mint-light)}
.st-cal-link,.st-link{border:0;background:none;font-size:12.5px;font-weight:700;color:var(--mint-dark);padding:4px 2px}
.st-cal-link:hover,.st-link:hover{text-decoration:underline}

.st-progress{display:flex;flex-direction:column;gap:6px}
.st-progress-label{font-size:12px;color:var(--mint-dark);font-weight:600}
.st-progress-bar{height:4px;background:var(--border-light);border-radius:4px;overflow:hidden}
.st-progress-bar div{height:100%;background:var(--mint);transition:width .3s}
.st-error{font-size:13px;color:#7a3b37;background:#faeeee;border:1px solid #ecd2d0;border-radius:10px;padding:10px 14px}
.st-error button{border:0;background:none;color:inherit;text-decoration:underline;font-weight:700}
.st-empty{background:rgba(255,255,255,.85);border:1px solid var(--border);border-radius:12px;padding:28px;text-align:center;font-size:14px;color:var(--text-mid);display:flex;flex-direction:column;align-items:center;gap:8px}

.st-kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:1px;background:var(--border-light);border:1px solid var(--border);border-radius:14px;overflow:hidden}
.st-kpi{background:#fff;padding:18px 20px}
.st-kpi-label{font-size:12px;color:var(--text-dim)}
.st-kpi-val{font-size:28px;font-weight:800;color:var(--text);line-height:1.1;margin-top:8px}
.st-kpi-unit{font-size:13px;font-weight:500;color:var(--text-dim);margin-left:4px}

.st-card{background:#fff;border:1px solid var(--border);border-radius:12px}
.st-card-head{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;padding:18px 22px 14px;border-bottom:1px solid var(--border-light)}
.st-head-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.st-card-idx{font-size:12px;font-weight:700;color:var(--text-light);margin-right:8px}
.st-card-title{font-size:15px;font-weight:700;color:var(--text)}
.st-card-desc{font-size:12px;color:var(--text-dim);margin-top:3px}
.st-card-body{padding:22px}
.st-card-foot{padding:0 22px 18px;font-size:12px;color:var(--text-dim);line-height:1.7}
.st-export-caption{padding:14px 22px 0;font-size:12px;color:var(--text-dim)}
.st-export-caption b{color:var(--text);font-weight:700}
.st-export-caption-page{padding:6px 0 0;font-size:13px}

.st-donuts{display:grid;grid-template-columns:1fr 1fr;padding:22px 0}
.st-donut-block{padding:4px 22px;display:flex;flex-direction:column;gap:14px}
.st-donut-block:nth-child(even){border-left:1px solid var(--border-light)}
.st-donut-block:nth-child(n+3){border-top:1px solid var(--border-light);margin-top:22px;padding-top:24px}
.st-donut-name{font-size:13px;font-weight:700;color:var(--text)}
.st-donut-name span{font-weight:400;color:var(--text-dim);margin-left:6px}
.st-donut-row{display:flex;align-items:center;gap:22px}
.st-donut-svg{width:132px;height:132px;flex-shrink:0}
.st-donut-svg path{transition:opacity .15s}
.st-donut-svg.dim path{opacity:.25}
.st-donut-svg.dim path.hl{opacity:1}
.st-d-val{font-size:22px;font-weight:800;fill:var(--text)}
.st-d-lab{font-size:10.5px;fill:var(--text-dim)}
.st-dist{width:100%;border-collapse:collapse;font-size:13px}
.st-dist td{padding:7px 0;border-bottom:1px solid var(--border-light)}
.st-dist tr:last-child td{border-bottom:0}
.st-dist .sw{width:10px;height:10px;border-radius:2px;display:inline-block;margin-right:8px;vertical-align:-1px}
.st-dist .rng{color:var(--text-mid);white-space:nowrap}
.st-dist .min{text-align:right;color:var(--text-dim);width:64px}
.st-dist .pct{text-align:right;font-weight:700;color:var(--text);width:48px}
.st-facts{display:grid;grid-template-columns:1fr 1fr;gap:1px;background:var(--border-light);border:1px solid var(--border-light);border-radius:10px;overflow:hidden}
.st-facts div{background:#fff;padding:14px 16px}
.st-facts dt{font-size:12px;color:var(--text-dim)}
.st-facts dd{font-size:20px;font-weight:800;color:var(--text);margin-top:6px;line-height:1.2}
.st-facts small{font-size:12px;font-weight:400;color:var(--text-dim);margin-left:6px}

.st-hm-scroll{overflow-x:auto}
.st-hm{display:grid;grid-template-columns:44px repeat(24,minmax(22px,1fr));gap:3px;min-width:640px}
.st-hm-x{font-size:10.5px;color:var(--text-dim);height:16px}
.st-hm-y{font-size:12px;color:var(--text-mid);display:flex;align-items:center}
.st-hm-y.sel{color:var(--mint-dark);font-weight:700}
.st-cell{height:26px;border-radius:3px}
.st-cell.empty,.st-lg-empty{background:repeating-linear-gradient(135deg,#e9eaea 0 2px,#f7f7f7 2px 5px)}
.st-cell:not(.empty):hover{outline:2px solid var(--text);outline-offset:-1px}
.st-hm-legend{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-top:16px;font-size:12px;color:var(--text-dim)}
.st-lg{display:flex;align-items:center;gap:6px}
.st-lg i{width:14px;height:12px;border-radius:2px;display:inline-block}
.st-lg-scale{display:flex;gap:2px}
.st-lg-cats{display:flex;flex-wrap:wrap;gap:6px 14px}

.st-bars{width:100%;height:auto;display:block}
.st-bar{cursor:pointer}
.st-bar:hover rect.b{fill:var(--bar-hover)}
.st-axis{font-size:11px;fill:var(--text-dim)}

:deep(.st-dl){position:relative}
:deep(.st-dl-toggle){height:36px;width:36px;display:inline-flex;align-items:center;justify-content:center;background:#fff;border:1.5px solid var(--border);border-radius:9px;color:var(--text-mid)}
:deep(.st-dl-toggle:hover),:deep(.st-dl-toggle[aria-expanded="true"]){border-color:var(--mint);color:var(--mint-dark);background:var(--mint-xlight)}
:deep(.st-dl-menu){position:absolute;right:0;top:calc(100% + 6px);z-index:30;min-width:168px;background:#fff;border:1px solid var(--border);border-radius:10px;box-shadow:0 12px 32px rgba(40,70,55,.14);padding:6px}
:deep(.st-dl-menu button){display:flex;width:100%;align-items:center;justify-content:space-between;gap:12px;border:0;background:none;font-size:13px;color:var(--text);padding:8px 10px;border-radius:6px;text-align:left}
:deep(.st-dl-menu button:hover){background:var(--mint-xlight)}
:deep(.st-dl-menu small){font-size:11px;color:var(--text-dim)}

.st-tip{position:fixed;pointer-events:none;background:var(--text);color:#fff;font-size:12px;line-height:1.6;padding:7px 10px;border-radius:6px;transition:opacity .1s;z-index:900;white-space:nowrap}
.st-toast{position:fixed;left:50%;bottom:84px;transform:translateX(-50%);background:var(--text);color:#fff;font-size:13px;padding:9px 16px;border-radius:8px;opacity:0;transition:opacity .2s;pointer-events:none;z-index:900}
.st-toast.show{opacity:1}

@media (max-width:760px){
  .st-main{padding:16px 16px 96px}
  .st-pager-wrap{margin-left:0;width:100%}
  .st-kpis{grid-template-columns:repeat(2,1fr)}
  .st-donuts{grid-template-columns:1fr}
  .st-donut-block{padding:4px 16px}
  .st-donut-block:nth-child(even){border-left:0}
  .st-donut-block + .st-donut-block{border-top:1px solid var(--border-light);padding-top:20px;margin-top:16px}
  .st-donut-row{gap:16px}
  .st-donut-svg{width:104px;height:104px}
  .st-dist{font-size:12.5px}
  .st-dist .min{width:52px}
  .st-dist .pct{width:40px}
  .st-card-body{padding:18px 16px}
  .st-card-head{padding:16px 16px 12px}
  .st-card-foot{padding:0 16px 16px}
}
</style>
