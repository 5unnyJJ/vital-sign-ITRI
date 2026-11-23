<template>
  <div class="ms" ref="root">
    <button type="button" class="ms-step" :disabled="list.length < 2" @click="step(-1)" :title="`上一位（鍵盤 [ ）`" aria-label="上一位會員">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><polyline points="15 18 9 12 15 6"/></svg>
      <span class="num">{{ neighbor(-1) }}</span>
    </button>
    <button type="button" class="ms-cur" @click="toggle" title="切換會員" aria-label="切換會員" aria-haspopup="listbox" :aria-expanded="open">
      <b class="ms-cur-id num">{{ modelValue || '選擇會員' }}</b>
      <small class="num" v-if="pos >= 0">{{ pos + 1 }} / {{ list.length }}</small>
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><polyline points="6 9 12 15 18 9"/></svg>
    </button>
    <button type="button" class="ms-step" :disabled="list.length < 2" @click="step(1)" :title="`下一位（鍵盤 ] ）`" aria-label="下一位會員">
      <span class="num">{{ neighbor(1) }}</span>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><polyline points="9 18 15 12 9 6"/></svg>
    </button>

    <div v-if="open" class="ms-pop">
      <input ref="qInput" v-model="q" class="ms-q" placeholder="輸入編號，例如 19" autocomplete="off"
        @input="kb = 0" @keydown="onKey">
      <div class="ms-tabs">
        <button type="button" :class="{ on: scope === 'today' }" @click="setScope('today')">今日會員 {{ todayIds.length }}</button>
        <button type="button" :class="{ on: scope === 'all' }" @click="setScope('all')">全部會員 {{ allIds.length }}</button>
      </div>
      <div class="ms-list" role="listbox">
        <button v-for="(m, i) in filtered" :key="m" type="button" role="option"
          class="ms-item" :class="{ cur: m === modelValue, kb: i === kb }" @click="pick(m)">
          <span class="ms-dot" :class="info(m).live ? 'live' : 'off'"></span>
          <b class="num">{{ m }}</b>
          <small class="num">{{ info(m).text }}</small>
        </button>
        <div v-if="!filtered.length" class="ms-empty">{{ q ? `找不到「${q}」` : (loadingList ? '讀取會員清單…' : '沒有會員') }}</div>
      </div>
      <div class="ms-hint"><kbd>↑</kbd><kbd>↓</kbd> 選擇　<kbd>Enter</kbd> 開啟　頁面上按 <kbd>[</kbd> <kbd>]</kbd> 切換上下一位</div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, nextTick, onMounted, onUnmounted } from 'vue'
import { useNavStore } from '@/stores/nav.js'
import { useAuthStore } from '@/stores/auth.js'
import { useOverviewStore } from '@/stores/overview.js'
import { sb } from '@/lib/supabase.js'
import { fmtLocalTime } from '@/utils/format.js'

/* 詳情頁、統計頁共用。清單沿用總覽已載入的資料；直接重新整理進來時才自己補抓名冊。 */
const props = defineProps({ modelValue: { type: String, default: '' } })
const emit = defineEmits(['change'])

const navStore = useNavStore()
const authStore = useAuthStore()
const overviewStore = useOverviewStore()

const LIVE_MIN = 5   // 與日視圖「最後上傳」的新鮮度門檻一致
const sortIds = ids => [...ids].sort((a, b) => String(a).localeCompare(String(b), 'zh-Hant', { numeric: true }))

const todayIds = computed(() => sortIds(Object.keys(overviewStore.overviewTodayData || {})))
const allIds = computed(() => {
  const t = navStore.currentTable
  const ids = authStore.memberIdsByTable[t]?.length ? authStore.memberIdsByTable[t] : Object.keys(overviewStore.overviewAllData || {})
  return sortIds(ids.length ? ids : (props.modelValue ? [props.modelValue] : []))
})
const scope = ref(todayIds.value.includes(props.modelValue) ? 'today' : 'all')
const list = computed(() => {
  const L = scope.value === 'today' ? todayIds.value : allIds.value
  return L.length ? L : allIds.value
})
const pos = computed(() => list.value.indexOf(props.modelValue))

function neighbor(d) {
  const L = list.value
  if (L.length < 2) return ''
  // 目前會員不在清單裡時，往後從第一位開始、往前從最後一位開始
  const i = pos.value < 0 ? (d > 0 ? -1 : 0) : pos.value
  return L[(i + d + L.length) % L.length]
}
// 循環切換：巡房時一路按下去不會卡在最後一位
function step(d) { const id = neighbor(d); if (id) emit('change', id) }

function info(m) {
  const row = overviewStore.overviewTodayData?.[m]?.[0]
  if (!row?.date_minute) return { live: false, text: '今日無資料' }
  const ago = (Date.now() - new Date(row.date_minute).getTime()) / 60000
  return { live: ago < LIVE_MIN, text: `${fmtLocalTime(row.date_minute)} · ${row._todayCount ?? 0} 筆` }
}

const open = ref(false)
const q = ref('')
const kb = ref(-1)
const qInput = ref(null)
const root = ref(null)
const filtered = computed(() => {
  const s = q.value.replace(/\s/g, '').toLowerCase()
  return list.value.filter(m => !s || String(m).toLowerCase().includes(s))
})
function toggle() {
  open.value = !open.value
  if (open.value) { q.value = ''; kb.value = -1; nextTick(() => qInput.value?.focus()) }
}
function close() { open.value = false; qInput.value?.blur() }
function setScope(s) { scope.value = s; kb.value = -1; qInput.value?.focus() }
function pick(m) { close(); if (m !== props.modelValue) emit('change', m) }
function onKey(e) {
  const F = filtered.value
  if (e.key === 'ArrowDown') { kb.value = Math.min(F.length - 1, kb.value + 1); e.preventDefault() }
  else if (e.key === 'ArrowUp') { kb.value = Math.max(0, kb.value - 1); e.preventDefault() }
  else if (e.key === 'Enter' && F[Math.max(0, kb.value)]) pick(F[Math.max(0, kb.value)])
  else if (e.key === 'Escape') close()
}

function onDocClick(e) { if (open.value && root.value && !root.value.contains(e.target)) close() }
function onDocKey(e) {
  const tag = e.target?.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable) return
  if (e.repeat) return   // 按住不放不要連續送出一長串切換請求
  if (e.key === '[') step(-1)
  else if (e.key === ']') step(1)
}

// 重新整理直接進到這頁時，總覽還沒載入名冊，自己補抓一次
const loadingList = ref(false)
async function ensureRoster() {
  const t = navStore.currentTable
  if (!t || authStore.memberIdsByTable[t]?.length) return
  loadingList.value = true
  try {
    let org = authStore.orgByTable[t]
    if (!org) {
      const { data } = await sb.from('organizations').select('id,org_code,org_name,table_name').eq('table_name', t).limit(1)
      org = data?.[0]
    }
    if (org) {
      const { data } = await sb.from('users').select('member_id').eq('org_id', org.id)
      const ids = [...new Set((data || []).map(r => String(r.member_id || '').trim()).filter(Boolean))]
      if (ids.length) authStore.memberIdsByTable[t] = ids
    }
  } catch { /* 名冊抓不到時仍可用目前會員，不擋畫面 */ }
  finally { loadingList.value = false }
}

onMounted(() => {
  document.addEventListener('click', onDocClick)
  document.addEventListener('keydown', onDocKey)
  ensureRoster()
})
onUnmounted(() => {
  document.removeEventListener('click', onDocClick)
  document.removeEventListener('keydown', onDocKey)
})
</script>

<style scoped>
.ms{display:flex;align-items:stretch;background:#fff;border:1.5px solid var(--border);border-radius:11px;position:relative}
.ms-step{height:38px;padding:0 10px;border:0;background:none;font-size:13px;color:var(--text-mid);display:flex;align-items:center;gap:4px;white-space:nowrap}
.ms-step:first-child{border-radius:9px 0 0 9px}
.ms-step:last-of-type{border-radius:0 9px 9px 0}
.ms-step:hover:not(:disabled){color:var(--mint-dark);background:var(--mint-xlight)}
.ms-step:disabled{opacity:.4;cursor:default}
.ms-cur{height:38px;border:0;border-left:1px solid var(--border-light);border-right:1px solid var(--border-light);background:none;font-size:13px;color:var(--text);padding:0 12px;display:flex;align-items:center;gap:8px;white-space:nowrap}
.ms-cur:hover{background:var(--mint-xlight)}
.ms-cur small{color:var(--text-dim)}
.ms-cur-id{font-weight:700;font-size:14px}
.num{font-variant-numeric:tabular-nums}
.ms-pop{position:absolute;right:0;top:calc(100% + 6px);z-index:60;width:300px;background:#fff;border:1px solid var(--border);border-radius:12px;box-shadow:0 12px 32px rgba(40,70,55,.14);padding:10px}
.ms-q{width:100%;height:36px;border:1.5px solid var(--border);border-radius:8px;padding:0 10px;font:inherit;font-size:14px;color:var(--text);outline:none}
.ms-q:focus{border-color:var(--mint);box-shadow:0 0 0 3px rgba(122,170,150,.18)}
.ms-tabs{display:flex;gap:4px;margin:8px 0 6px}
.ms-tabs button{flex:1;height:30px;border:0;border-radius:7px;background:transparent;font-size:12.5px;color:var(--text-mid)}
.ms-tabs button.on{background:var(--mint-xlight);color:var(--mint-dark);font-weight:700;box-shadow:inset 0 0 0 1px var(--mint-light)}
.ms-list{max-height:260px;overflow:auto;display:flex;flex-direction:column;gap:2px}
.ms-item{display:flex;align-items:center;gap:10px;width:100%;border:0;background:none;text-align:left;padding:8px 10px;border-radius:8px;color:var(--text)}
.ms-item:hover,.ms-item.kb{background:var(--mint-xlight)}
.ms-item.cur{background:var(--mint-dark);color:#fff}
.ms-item.cur small{color:rgba(255,255,255,.75)}
.ms-item b{font-weight:700;font-size:14px;min-width:56px}
.ms-item small{margin-left:auto;font-size:12px;color:var(--text-dim)}
.ms-dot{width:8px;height:8px;border-radius:50%;flex-shrink:0}
.ms-dot.live{background:#5e9e72;box-shadow:0 0 0 3px rgba(94,158,114,.18)}
.ms-dot.off{background:#b5bdb9}
.ms-empty{font-size:13px;color:var(--text-dim);padding:14px 10px}
.ms-hint{font-size:11.5px;color:var(--text-dim);padding:8px 4px 0;border-top:1px solid var(--border-light);margin-top:6px;line-height:1.8}
kbd{font-family:inherit;font-size:11px;border:1px solid var(--border);border-bottom-width:2px;border-radius:4px;padding:0 4px;background:var(--bg-alt);margin-right:2px}
@media (max-width:760px){
  .ms{flex:1 1 100%}
  .ms-step{flex:1;justify-content:center}
  .ms-pop{width:calc(100vw - 32px);right:auto;left:0}
}
</style>
