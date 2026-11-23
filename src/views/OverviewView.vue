<template>
  <div class="ov-main">
    <!-- Header -->
    <div class="ov-header ov-panel">
      <div class="ov-title-group">
        <div class="ov-title">{{ headerTitle }}</div>
        <div class="ov-subtitle">{{ headerSubtitle }}</div>
        <div v-if="freshnessText" class="ov-freshness">{{ freshnessText }}</div>
        <div v-if="errorBanner" class="ov-error-banner">
          {{ errorBanner }}
          <span style="cursor:pointer;text-decoration:underline;margin-left:8px;" @click="retryLoad">重試</span>
        </div>
      </div>
      <div class="ov-header-right">
        <!-- Institution tabs：桌機已在頂欄，這裡只在手機顯示 -->
        <div class="ov-inst-tabs" v-if="authStore.tables.length > 1">
          <button
            v-for="t in authStore.tables"
            :key="t"
            class="tab"
            :class="{ active: navStore.currentTable === t }"
            @click="switchTable(t)"
          >
            <span class="tab-dot"></span>{{ TABLE_LABELS[t] || t }}
          </button>
        </div>
        <!-- View toggle -->
        <div class="ov-view-toggle">
          <button
            class="ov-view-btn"
            :class="{ active: overviewMode === 'today' }"
            title="今天有上傳過資料的會員"
            @click="setMode('today')"
          >今日會員<span class="ov-view-count">{{ state === 'loading' && !todayCount ? '…' : todayCount }}</span></button>
          <button
            class="ov-view-btn"
            :class="{ active: overviewMode === 'all' }"
            title="機構名冊上的全部會員，顯示各自最近一次資料"
            @click="setMode('all')"
          >全部會員<span class="ov-view-count">{{ state === 'loading' && !allCount ? '…' : allCount }}</span></button>
        </div>
        <!-- Compare mode -->
        <button class="btn-scan" :class="{ 'btn-scan-active': compareMode }" @click="toggleCompareMode" title="選擇多位會員，並排比較今日數值">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><rect x="3" y="4" width="7" height="16" rx="1.5"/><rect x="14" y="4" width="7" height="16" rx="1.5"/></svg>
          {{ compareMode ? `已選 ${compareSet.size} 位` : '多人監測' }}
        </button>
        <button v-if="compareMode && compareSet.size >= 2" class="btn-scan btn-compare-go" @click="openCompareModal">
          查看比較 →
        </button>
        <!-- Scan button -->
        <button class="btn-scan" :disabled="scanning" @click="rescan" title="重新向資料庫讀取最新資料">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" :style="scanning ? 'animation:spin .7s linear infinite' : ''">
            <polyline points="23 4 23 10 17 10"/>
            <path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>
          </svg>
          重新掃描
        </button>
        <!-- 說明：語音小管家、操作說明、新手導覽收在同一個選單 -->
        <div class="ov-help" ref="helpEl">
          <button class="btn-scan" :aria-expanded="helpOpen" @click="helpOpen = !helpOpen">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
            說明
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><polyline points="6 9 12 15 18 9"/></svg>
          </button>
          <div v-if="helpOpen" class="ov-help-menu" role="menu">
            <button role="menuitem" @click="helpOpen = false; guideModalOpen = true">操作說明<small>簡報</small></button>
            <button role="menuitem" @click="helpOpen = false; openLine()">語音小管家<small>LINE</small></button>
            <button role="menuitem" @click="helpOpen = false; showTour = true">新手導覽<small>3 步驟</small></button>
          </div>
        </div>
      </div>
    </div>

    <!-- 第一次使用的導覽；看過就不再出現，側欄「說明」可再打開 -->
    <div v-if="showTour" class="ov-tour ov-panel">
      <div class="ov-tour-head">
        <b>第一次使用？三個步驟快速上手</b>
        <button class="ov-tour-close" @click="dismissTour" aria-label="關閉導覽">知道了</button>
      </div>
      <ol class="ov-tour-steps">
        <li><span>1</span><div><b>選機構</b>畫面上方的機構標籤可以切換診所或醫院。</div></li>
        <li><span>2</span><div><b>今日會員／全部會員</b>「今日」只列今天有上傳資料的人；「全部」是名冊上所有會員。</div></li>
        <li><span>3</span><div><b>點卡片看詳情</b>進入後可看趨勢圖、數值摘要，也能切到「生理統計分析」。</div></li>
      </ol>
    </div>

    <!-- 搜尋、狀態篩選、排序 -->
    <div v-if="state === 'loaded' && sourceCount" class="ov-filter ov-panel">
      <div class="ov-search">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
        <input v-model="searchQ" placeholder="搜尋編號，例如 19" aria-label="搜尋會員編號">
      </div>
      <!-- 異常／注意等臨床判定尚未訂標準，先只依「有沒有數值」篩選 -->
      <div class="ov-chips">
        <button v-for="c in dataChips" :key="c.v" class="ov-chip" :class="[{ on: statusFilter === c.v }, 'chip-' + c.v]"
          :title="c.tip" @click="statusFilter = c.v">
          <i v-if="c.v !== 'all'"></i>{{ c.label }}<span class="num">{{ c.n }}</span>
        </button>
      </div>
      <label class="ov-sort">排序
        <select v-model="sortBy">
          <option value="id">編號</option>
          <option value="recent">最後上傳（新→舊）</option>
        </select>
      </label>
    </div>

    <!-- Scan progress -->
    <div v-if="scanning" class="ov-scan-label">{{ scanLabel }}</div>
    <div class="ov-scan-bar-wrap" :class="{ hidden: !scanning }">
      <div class="ov-scan-bar" :style="`width:${scanPct}%`"></div>
    </div>

    <!-- Member grid -->
    <div class="member-grid">
      <!-- Loading skeletons：不帶編號，避免先閃出全部名冊再縮成今日幾位 -->
      <template v-if="state === 'loading' && !displayMembers.length">
        <div v-for="n in 6" :key="'skel-' + n" class="member-card skel-card">
          <div class="skel-line w40"></div>
          <div class="skel-line w70"></div>
          <div class="skel-line w55"></div>
        </div>
      </template>

      <!-- Empty state: no table selected -->
      <div v-else-if="!navStore.currentTable" class="ov-empty">
        <div class="ov-empty-icon">🏥</div>
        <p>請先選擇機構</p>
        <small>點選上方機構標籤後自動載入</small>
      </div>

      <!-- Empty state: no data -->
      <div v-else-if="state === 'empty' || (state === 'loaded' && !sourceCount)" class="ov-empty">
        <div class="ov-empty-icon">📭</div>
        <p>{{ overviewMode === 'today' ? '今天還沒有會員上傳資料' : '目前查無會員資料' }}</p>
        <small v-if="overviewMode === 'today'">裝置開機並配戴後，資料約需數分鐘才會出現；可稍後按「重新掃描」。</small>
        <small v-else>請先確認這個機構是否已有會員的量測資料。</small>
        <button v-if="overviewMode === 'today' && allCount" class="ov-empty-btn" @click="setMode('all')">改看全部會員（{{ allCount }} 位）</button>
      </div>

      <!-- 篩選後沒有符合的 -->
      <div v-else-if="state === 'loaded' && !displayMembers.length" class="ov-empty">
        <p>沒有符合條件的會員</p>
        <button class="ov-empty-btn" @click="searchQ = ''; statusFilter = 'all'">清除搜尋與篩選</button>
      </div>

      <!-- Member cards -->
      <template v-else>
        <div
          v-for="mid in displayMembers"
          :key="mid"
          class="member-card"
          :class="[cardStatusClass(mid), compareMode && compareSet.has(mid) ? 'compare-selected' : '']"
          @click="compareMode ? toggleCompareSelect(mid) : goDetail(mid)"
        >
          <div class="mc-head">
            <div class="mc-id" :title="mid">{{ mid }}</div>
            <div v-if="!hasValues(mid)" class="mc-status-badge empty">{{ cardRows(mid).length ? '無數值' : '無資料' }}</div>
          </div>
          <div class="mc-vitals">
            <div class="mc-vital">
              <div class="mc-vital-label">心跳</div>
              <div class="mc-vital-val">
                {{ fmtVal(cardVal(mid, 'heartbeat')) }}<small v-if="cardVal(mid, 'heartbeat') != null">bpm</small>
              </div>
            </div>
            <div class="mc-vital">
              <div class="mc-vital-label">收縮壓</div>
              <div class="mc-vital-val">
                {{ fmtVal(cardVal(mid, 'sbp')) }}<small v-if="cardVal(mid, 'sbp') != null">mmHg</small>
              </div>
            </div>
            <div class="mc-vital">
              <div class="mc-vital-label" title="穿戴裝置量測的皮膚表面溫度，不是核心體溫">膚溫</div>
              <div class="mc-vital-val">{{ fmtTemp(cardVal(mid, 'temp')) }}</div>
            </div>
            <div class="mc-vital">
              <div class="mc-vital-label">呼吸</div>
              <div class="mc-vital-val">{{ fmtVal(cardVal(mid, 'breath')) }}<small v-if="cardVal(mid, 'breath') != null">rpm</small></div>
            </div>
          </div>
          <div class="mc-footer">
            <span class="mc-time" :title="cardTimeFull(mid)">
              <i class="mc-live" :class="cardLive(mid) ? 'on' : 'off'"></i>{{ cardTimeLabel(mid) }}
            </span>
            <span class="mc-links" v-if="!compareMode">
              <button class="mc-link" @click.stop="goStats(mid)" title="生理統計分析">統計</button>
              <button class="mc-link strong" @click.stop="goDetail(mid)">詳情 →</button>
            </span>
          </div>
        </div>
      </template>
    </div>
  </div>

  <!-- LINE modal（僅桌機：手機無法自己掃自己的 QR，直接跳 LINE） -->
  <div v-if="lineModalOpen" class="compare-overlay" @click.self="lineModalOpen = false">
    <div class="line-modal">
      <div class="compare-modal-header">
        <span class="compare-modal-title" style="color:#06C755;">LINE 國衛院健康小管家</span>
        <button class="compare-modal-close" @click="lineModalOpen = false">✕</button>
      </div>
      <div class="line-modal-body">
        <canvas ref="qrCanvas" class="line-qr"></canvas>
        <p class="line-id">LINE ID：<strong>{{ LINE_OA_ID }}</strong></p>
        <a :href="LINE_URL" target="_blank" rel="noopener" class="line-link-btn">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M19.365 9.863c.349 0 .63.285.63.631 0 .345-.281.63-.63.63H17.61v1.125h1.755c.349 0 .63.283.63.630 0 .344-.281.629-.63.629h-2.386c-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.627-.63h2.386c.349 0 .63.285.63.63 0 .349-.281.63-.63.63H17.61v1.125h1.755zm-3.855 3.016c0 .27-.174.51-.432.596-.064.021-.133.031-.199.031-.211 0-.391-.09-.51-.25l-2.443-3.317v2.94c0 .344-.279.629-.631.629-.346 0-.626-.285-.626-.629V8.108c0-.27.173-.51.43-.595.06-.023.136-.033.194-.033.195 0 .375.104.495.254l2.462 3.33V8.108c0-.345.282-.63.63-.63.345 0 .63.285.63.63v4.771zm-5.741 0c0 .344-.282.629-.631.629-.345 0-.627-.285-.627-.629V8.108c0-.345.282-.63.627-.63.349 0 .631.285.631.63v4.771zm-2.466.629H4.917c-.345 0-.63-.285-.63-.629V8.108c0-.345.285-.63.63-.63.348 0 .63.285.63.63v4.141h1.756c.348 0 .629.283.629.63 0 .344-.281.629-.629.629M24 10.314C24 4.943 18.615.572 12 .572S0 4.943 0 10.314c0 4.811 4.27 8.842 10.035 9.608.391.082.923.258 1.058.59.12.301.079.766.038 1.08l-.164 1.02c-.045.301-.24 1.186 1.049.645 1.291-.539 6.916-4.078 9.436-6.975C23.176 14.393 24 12.458 24 10.314"/></svg>
          在 LINE 加入好友
        </a>
        <p class="line-hint">用手機掃描 QR code 加入</p>

        <!-- 用真正的 <a>：瀏覽器原生處理自訂協定，比 JS 導向更不容易被擋 -->
        <a :href="LINE_DESKTOP_URL" class="line-desktop-btn">
          🖥 開啟電腦版 LINE
        </a>

        <div class="line-guide">
          <div class="line-guide-title">加入步驟</div>
          <ol class="line-guide-steps">
            <li>使用手機掃描上方 QR code，或在 LINE 搜尋 ID <strong>{{ LINE_OA_ID }}</strong></li>
            <li>加入「國衛院健康小管家」為好友</li>
            <li>依 LINE 對話中的指示完成後續設定</li>
          </ol>
          <p class="line-guide-note">
            已嘗試喚起這台電腦上的 LINE。若沒有自動開啟（未安裝、或被瀏覽器阻擋），
            請按上方「開啟電腦版 LINE」重試，或<strong>直接用手機掃描 QR code</strong>。
          </p>
        </div>
      </div>
    </div>
  </div>

  <!-- 操作說明 QR -->
  <div v-if="guideModalOpen" class="compare-overlay" @click.self="guideModalOpen = false">
    <div class="line-modal">
      <div class="compare-modal-header">
        <span class="compare-modal-title">📖 操作說明</span>
        <button class="compare-modal-close" @click="guideModalOpen = false">✕</button>
      </div>
      <div class="line-modal-body">
        <img :src="guideQrSrc" alt="操作說明 QR code" class="line-qr" width="200" height="200" />
        <p class="line-hint">用手機掃描 QR code 查看完整操作說明</p>
        <a :href="GUIDE_URL" target="_blank" rel="noopener" class="line-desktop-btn">🖥 在這台電腦開啟</a>
      </div>
    </div>
  </div>

  <!-- Compare modal -->
  <div v-if="compareModalOpen" class="compare-overlay" @click.self="compareModalOpen = false">
    <div class="compare-modal">
      <div class="compare-modal-header">
        <span class="compare-modal-title">⚖️ 多人監測比較</span>
        <button class="compare-modal-close" @click="compareModalOpen = false">✕</button>
      </div>
      <div v-if="compareLoading" class="compare-loading">載入中…</div>
      <div v-else class="compare-modal-body">
        <div v-for="item in compareResults" :key="item.mid" class="compare-member-block">
          <div class="compare-member-title">{{ item.mid }}</div>
          <div class="compare-vitals">
            <div class="compare-vital-chip">❤️ 心跳 <strong>{{ item.hb ?? '--' }}</strong></div>
            <div class="compare-vital-chip">🩺 收縮壓 <strong>{{ item.sbp ?? '--' }}</strong></div>
            <div class="compare-vital-chip">🌡 膚溫 <strong>{{ item.temp ?? '--' }}</strong></div>
            <div class="compare-vital-chip">🫁 呼吸 <strong>{{ item.br ?? '--' }}</strong></div>
          </div>
          <div v-if="item.chartHtml" v-html="item.chartHtml" class="compare-chart"></div>
          <div v-else class="compare-no-data">今日無量測資料</div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, watch, nextTick } from 'vue'
import QRCode from 'qrcode'
import guideQrSrc from '@/assets/qr-user-guide.png'
import { useRouter } from 'vue-router'
import { useNavStore } from '@/stores/nav.js'
import { useAuthStore } from '@/stores/auth.js'
import { useOverviewStore } from '@/stores/overview.js'
import { useDashboardStore } from '@/stores/dashboard.js'
import { sb, TABLE_LABELS, RPC_TABLE_MAP } from '@/lib/supabase.js'
import { todayStr, fmtLocalDateTime, fmtLocalTime } from '@/utils/format.js'
import { avg, anomalyLevel, isInvalidRow, dropInvalid, MIN_HB_SAMPLES } from '@/utils/math.js'
import { loadScanCache, saveScanCache } from '@/utils/cache.js'
import { trendSVG } from '@/utils/chart.js'

const router = useRouter()
const navStore = useNavStore()
const authStore = useAuthStore()
const overviewStore = useOverviewStore()
const dashStore = useDashboardStore()

// ── State ──────────────────────────────────────────────────
const state = ref('idle')           // 'idle' | 'loading' | 'loaded' | 'empty'
// 今日／全部、排序方式記住上次的選擇；狀態篩選與搜尋不記，避免下次進來有人被藏起來
const overviewMode = ref(['today', 'all'].includes(readLS('vd_ov_mode')) ? readLS('vd_ov_mode') : 'today')   // 'today' | 'all'
const searchQ = ref('')
const statusFilter = ref('all')     // 'all' | 'has' | 'empty'
const sortBy = ref(['id', 'recent'].includes(readLS('vd_ov_sort')) ? readLS('vd_ov_sort') : 'id')
watch(sortBy, v => writeLS('vd_ov_sort', v))
const now = ref(Date.now())         // 每分鐘更新，讓「N 分鐘前」會跟著走
let nowTimer = null
const scanning = ref(false)
const scanPct = ref(0)
const scanLabel = ref('')
const freshnessText = ref('')
const errorBanner = ref('')
const skeletonIds = ref([])

// Card data: { memberId: [row, ...] }
const todayGroups = ref({})
const allGroups = ref({})
const memberList = ref([])

// ── LINE 語音小管家 ────────────────────────────────────────
// 官方文件記載的 /R/ti/p/ 格式（@ 需 percent-encode 成 %40）：
//   已是好友   → 直接開一對一聊天室
//   尚未加好友 → 顯示官方帳號檔案頁供加好友
// 手機 (iOS/Android) 會自動喚起 LINE App；LINE PC 版不支援此 scheme。
// https://developers.line.biz/en/docs/line-login/using-line-url-scheme/
const LINE_OA_ID = '@081jsdge'
const LINE_URL = `https://line.me/R/ti/p/${encodeURIComponent(LINE_OA_ID)}`

/* 手機上顯示 QR 沒有意義 —— 使用者無法用同一支手機掃自己，
   所以手機直接跳 LINE；桌機無法喚起 App，才出 QR 讓他用手機掃。 */
function isMobileDevice() {
  const ua = navigator.userAgent || ''
  if (/Android|iPhone|iPod|iPad/i.test(ua)) return true
  // iPadOS 13+ 的 UA 會偽裝成 Mac，靠觸控點數補判
  if (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) return true
  return false
}

const lineModalOpen = ref(false)
const qrCanvas = ref(null)

// 操作說明 QR（外部提供的圖檔，非程式產生）；網址取自該 QR，桌機可直接點開
const guideModalOpen = ref(false)
const GUIDE_URL = 'https://docs.google.com/presentation/d/1TX7-bNAzDJ0VlYCjhI2hoF5gyo8nelvs/edit?usp=drive_link&ouid=111533476842897335146&rtpof=true&sd=true'

// 說明選單、新手導覽
const helpOpen = ref(false)
const helpEl = ref(null)
const TOUR_KEY = 'vd_tour_seen_v1'
const showTour = ref(!readLS(TOUR_KEY))
function dismissTour() { showTour.value = false; writeLS(TOUR_KEY, '1') }
function onDocClick(e) { if (helpOpen.value && helpEl.value && !helpEl.value.contains(e.target)) helpOpen.value = false }
// 側欄「說明」從其他頁點過來時，由這裡開對應的彈窗
watch(() => navStore.helpRequest, req => {
  if (!req) return
  if (req.kind === 'guide') guideModalOpen.value = true
  else if (req.kind === 'line') openLine()
  else if (req.kind === 'tour') showTour.value = true
  navStore.helpRequest = null
}, { immediate: true })

// localStorage 在私密模式或被封鎖時會丟例外，偏好設定讀寫失敗就用預設值
function readLS(k) { try { return localStorage.getItem(k) } catch { return null } }
function writeLS(k, v) { try { localStorage.setItem(k, v) } catch { /* 無法保存偏好不影響功能 */ } }

/* 桌面版 LINE 的自訂協定。官方文件宣告 URL scheme「不支援 PC」，
   但 Windows/macOS 的 LINE 用戶端實際上仍註冊了 line:// handler
   （實測 HKCU\SOFTWARE\Classes\line → LineLauncher.exe）。
   因屬未載於文件的行為，隨時可能失效，故一律搭配 QR 作為退路。 */
const LINE_DESKTOP_URL = `line://ti/p/${encodeURIComponent(LINE_OA_ID)}`

function openLine() {
  if (isMobileDevice()) {
    window.open(LINE_URL, '_blank', 'noopener')
    return
  }
  // 桌機：同時「嘗試喚起桌面版 LINE」與「顯示 QR」。
  // 不用計時器猜測是否成功 —— 瀏覽器的「要開啟 LINE 嗎」確認框本身就會觸發
  // blur/visibilitychange，任何偵測都會誤判。直接讓 QR 當保底最誠實。
  lineModalOpen.value = true
  tryOpenDesktopLine()
}

/* 必須在使用者手勢（click handler）內同步呼叫。
   注意：不能用隱藏 iframe —— Chrome 會擋掉 iframe 發起的外部協定啟動，
   那是只對舊版 Firefox 有效的老招式。直接導向才會跳出「要開啟 LINE 嗎」。
   協定未註冊時瀏覽器不會離開目前頁面，因此不需要額外保護。 */
function tryOpenDesktopLine() {
  try {
    window.location.href = LINE_DESKTOP_URL
  } catch {
    // 靜默失敗；使用者仍可掃 QR 或點彈窗內的連結
  }
}

watch(lineModalOpen, async (open) => {
  if (!open) return
  await nextTick()
  if (qrCanvas.value) {
    QRCode.toCanvas(qrCanvas.value, LINE_URL, {
      width: 200, margin: 2, color: { dark: '#000000', light: '#ffffff' },
    })
  }
})

// Compare mode
const compareMode = ref(false)
const compareSet = ref(new Set())
const compareModalOpen = ref(false)
const compareLoading = ref(false)
const compareResults = ref([])

// ── Helpers ────────────────────────────────────────────────
function memberSearchToken(v) { return String(v ?? '').trim().replace(/\s+/g, '').toLowerCase() }
function memberSort(a, b) { return String(a).localeCompare(String(b), 'zh-Hant', { numeric: true, sensitivity: 'base' }) }
function uniqueMemberIds(rows) {
  const seen = new Set(), ids = []
  ;(rows || []).forEach(r => {
    const raw = String(r?.member_id ?? '').trim()
    const token = memberSearchToken(raw)
    if (!token || seen.has(token)) return
    seen.add(token); ids.push(raw)
  })
  return ids.sort(memberSort)
}
function isMemberIdValidForOrg(memberId, table) {
  const org = authStore.orgByTable[table]
  if (!org || !org.org_code) return true
  const code = org.org_code.toUpperCase()
  return String(memberId).toUpperCase().startsWith(code)
}
function getAllowedMemberTokenSet(table) {
  if (!(table in authStore.memberIdsByTable)) return null
  const ids = authStore.memberIdsByTable[table] || []
  if (!ids.length) return null  // empty list = no filter (don't block all members)
  return new Set(ids.map(memberSearchToken).filter(Boolean))
}

// 分頁抓全部列（對應原版 fetchPagedRows）
async function fetchPagedRows(table, applyQuery, pageSize = 1000) {
  let all = [], page = 0
  while (true) {
    let q = sb.from(table).select('member_id').order('member_id', { ascending: true })
    q = applyQuery ? applyQuery(q) : q
    const { data, error } = await q.range(page * pageSize, (page + 1) * pageSize - 1)
    if (error || !data || !data.length) break
    all = all.concat(data)
    if (data.length < pageSize) break
    page++
  }
  return all
}

// 載入機構對照表（orgByTable）— 原版 loadOrganizations()
async function loadOrganizations() {
  if (Object.keys(authStore.orgByTable).length > 0) return // 已載入，跳過
  try {
    const { data, error } = await sb.from('organizations').select('id,org_code,org_name,table_name').not('table_name', 'is', null)
    if (!error && data) {
      const map = {}
      data.forEach(org => { map[org.table_name] = { id: org.id, org_code: org.org_code, org_name: org.org_name } })
      authStore.orgByTable = map
    }
  } catch (e) { console.warn('[Org] loadOrganizations failed:', e.message) }
}

async function fetchAllMemberIds(table) {
  const org = authStore.orgByTable[table]
  if (org) {
    const { data, error } = await sb.from('users').select('member_id').eq('org_id', org.id).order('member_id', { ascending: true })
    if (!error && data?.length) {
      // org_id filter already ensures correct org; no additional prefix check needed here
      // (users.member_id format may differ from data table format, e.g. TEST_DC001 vs DC001)
      const ids = uniqueMemberIds(data)
      if (ids.length) {
        authStore.memberIdsByTable[table] = ids
        return ids
      }
    }
  }
  // fallback：分頁掃描 vital signs table + dominant prefix 過濾（防止跨機構 ID 混入）
  const rows = await fetchPagedRows(table, null, 1000)
  const rawIds = uniqueMemberIds(rows).filter(id => id && isMemberIdValidForOrg(id, table))
  const prefixCount = {}
  rawIds.forEach(id => {
    const m = String(id).match(/^([A-Za-z]{2,4})/)
    if (m) prefixCount[m[1].toUpperCase()] = (prefixCount[m[1].toUpperCase()] || 0) + 1
  })
  const dominant = Object.entries(prefixCount).sort((a, b) => b[1] - a[1])[0]?.[0]
  const ids = dominant ? rawIds.filter(id => String(id).toUpperCase().startsWith(dominant)) : rawIds
  authStore.memberIdsByTable[table] = ids
  return ids
}

// ── Computed display ──────────────────────────────────────
const sourceData = computed(() => {
  const all = allGroups.value
  const today = todayGroups.value
  return (all && Object.keys(all).length) ? all : today
})
/* 今日會員 = 只有「今天真的有上傳資料」的人。
   原本會 fallback 回全部會員（today 為空就回 base、或 base 疊 today），
   導致兩個分頁看起來一模一樣，而且沒資料的人會顯示歷史資料的時間，
   誤以為是今天剛上傳的。 */
const displaySource = computed(() => {
  if (overviewMode.value !== 'today') return sourceData.value
  return todayGroups.value || {}
})
const baseMembers = computed(() => {
  const src = displaySource.value
  const allowed = getAllowedMemberTokenSet(navStore.currentTable)
  const keys = Object.keys(src).filter(mid => !allowed || allowed.has(memberSearchToken(mid)))
  return keys.sort(memberSort)
})
const sourceCount = computed(() => baseMembers.value.length)
/* 異常／注意等臨床判定還沒訂標準，總覽先不做判定，只區分「有沒有數值」 */
function hasValues(mid) {
  return ['heartbeat', 'sbp', 'temp', 'breath'].some(k => { const v = cardVal(mid, k); return v !== null && v !== undefined })
}
const displayMembers = computed(() => {
  const q = memberSearchToken(searchQ.value)
  let list = baseMembers.value.filter(mid => !q || memberSearchToken(mid).includes(q))
  if (statusFilter.value === 'has') list = list.filter(hasValues)
  else if (statusFilter.value === 'empty') list = list.filter(mid => !hasValues(mid))
  if (sortBy.value === 'recent') list = [...list].sort((a, b) => (lastStamp(b) || '').localeCompare(lastStamp(a) || ''))
  return list
})
const dataChips = computed(() => {
  const has = baseMembers.value.filter(hasValues).length
  return [
    { v: 'all', label: '全部', n: baseMembers.value.length, tip: '顯示全部會員' },
    { v: 'has', label: '有數值', n: has, tip: '心跳、收縮壓、膚溫、呼吸至少一項有值' },
    { v: 'empty', label: '無數值', n: baseMembers.value.length - has, tip: '有上傳紀錄但四項都沒有值，或從未上傳' },
  ]
})

function countOf(src) {
  const allowed = getAllowedMemberTokenSet(navStore.currentTable)
  return Object.keys(src || {}).filter(mid => !allowed || allowed.has(memberSearchToken(mid))).length
}
const todayCount = computed(() => countOf(todayGroups.value))
const allCount = computed(() => countOf(sourceData.value))

const headerTitle = computed(() => {
  const t = navStore.currentTable
  const label = TABLE_LABELS[t] || t || ''
  return label ? `${label} · ${overviewMode.value === 'today' ? '今日會員' : '全部會員'}` : '今日會員狀態'
})
const headerSubtitle = computed(() => {
  if (state.value === 'loading') return overviewMode.value === 'today' ? '今日資料讀取中...' : '全部會員資料讀取中...'
  const members = displayMembers.value
  if (!members.length) return overviewMode.value === 'today' ? `${todayStr()} · 今日無資料` : '目前查無會員資料'
  return overviewMode.value === 'today'
    ? `${todayStr()} · 今天有上傳資料的 ${members.length} 位會員`
    : `名冊內全部 ${members.length} 位會員 · 顯示各自最近一次資料`
})

// ── Card data helpers ─────────────────────────────────────
function cardRows(mid) {
  const src = displaySource.value
  return src[mid] || []
}
function cardVal(mid, field) {
  const rows = cardRows(mid)
  if (!rows.length) return null
  if (overviewMode.value === 'all') return rows[0]?.[field] ?? null
  return avg(dropInvalid(rows).map(r => r[field]))
}
function fmtVal(v) { return v !== null && v !== undefined ? Math.round(v) : '--' }
function fmtTemp(v) { return v !== null && v !== undefined ? parseFloat(v).toFixed(1) + '°C' : '--' }
function vitalColorClass(key, v) {
  const lv = anomalyLevel(key, v)
  if (lv === 'red') return 'is-red'
  if (lv === 'orange') return 'is-orange'
  return ''
}
function cardOverallStatus(mid) {
  const hb = cardVal(mid, 'heartbeat')
  const sbp = cardVal(mid, 'sbp')
  const temp = cardVal(mid, 'temp')
  const rows = cardRows(mid)
  if (!rows.length) return 'none'
  // 有上傳紀錄但四項都沒值時，原本會顯示「正常」，容易誤會
  if ([hb, sbp, temp, cardVal(mid, 'breath')].every(v => v === null || v === undefined)) return 'empty'
  const levels = [anomalyLevel('heartbeat', hb), anomalyLevel('sbp', sbp), anomalyLevel('temp', temp)].filter(l => l !== 'neutral' && l !== 'green')
  if (levels.includes('red')) return 'err'
  if (levels.includes('orange')) return 'warn'
  return 'ok'
}
function cardAvatarClass(mid) { return cardOverallStatus(mid) }
/* 異常紅框（卡片外框變紅/橘）依使用者要求先關閉。
   判讀邏輯保留，只是不再套用外框樣式；要恢復把下面改回 true 即可。 */
const SHOW_ANOMALY_FRAME = false
function cardStatusClass(mid) {
  if (!SHOW_ANOMALY_FRAME) return ''
  const s = cardOverallStatus(mid)
  if (s === 'err') return 'status-red'
  if (s === 'warn') return 'status-orange'
  return ''
}
function cardStatusLabel(mid) {
  const s = cardOverallStatus(mid)
  if (s === 'err') return '異常'
  if (s === 'warn') return '注意'
  if (s === 'none') return '無資料'
  if (s === 'empty') return '無數值'
  return '正常'
}
function lastRowOf(mid) {
  const rows = cardRows(mid)
  if (!rows.length) return null
  return rows.reduce((a, b) => (a.date_minute || '') > (b.date_minute || '') ? a : b)
}
function lastStamp(mid) { return lastRowOf(mid)?.date_minute || null }
// 與日視圖「最後上傳」的新鮮度門檻一致：5 分鐘內有上傳算監測中
const LIVE_MIN = 5
function minutesAgo(mid) {
  const dm = lastStamp(mid)
  if (!dm) return null
  return Math.max(0, (now.value - new Date(dm).getTime()) / 60000)
}
function cardLive(mid) { const a = minutesAgo(mid); return a !== null && a < LIVE_MIN }
function agoText(a) {
  if (a < 1) return '剛剛'
  if (a < 60) return `${Math.round(a)} 分鐘前`
  if (a < 60 * 24) return `${Math.floor(a / 60)} 小時前`
  return `${Math.floor(a / 1440)} 天前`
}
function cardTimeLabel(mid) {
  const row = lastRowOf(mid)
  if (!row?.date_minute) return '尚無上傳紀錄'
  const a = minutesAgo(mid)
  if (overviewMode.value === 'all') return `最近上傳 ${agoText(a)}`
  const n = row._todayCount ?? cardRows(mid).length
  return `${a < LIVE_MIN ? '監測中' : '已離線'} · ${agoText(a)} · ${n} 筆`
}
function cardTimeFull(mid) {
  const dm = lastStamp(mid)
  return dm ? `最後上傳 ${fmtLocalDateTime(dm)}` : ''   // 依本地時區換算，不可用 slice
}

// ── Navigation ────────────────────────────────────────────
function goDetail(mid) { router.push('/detail/' + mid) }
function goStats(mid) {
  dashStore.currentMemberId = mid
  router.push({ path: '/stats', query: { member: mid } })
}

// ── Mode & table ─────────────────────────────────────────
function setMode(mode) { overviewMode.value = mode; overviewStore.overviewMode = mode; writeLS('vd_ov_mode', mode) }

// ── Compare mode ──────────────────────────────────────────
function toggleCompareMode() {
  compareMode.value = !compareMode.value
  if (!compareMode.value) { compareSet.value = new Set(); compareModalOpen.value = false }
}
function toggleCompareSelect(mid) {
  const s = new Set(compareSet.value)
  if (s.has(mid)) s.delete(mid); else s.add(mid)
  compareSet.value = s
}
async function openCompareModal() {
  compareModalOpen.value = true
  compareLoading.value = true
  compareResults.value = []
  const table = navStore.currentTable
  const today = todayStr()
  const ids = [...compareSet.value]
  try {
    const results = await Promise.all(ids.map(async mid => {
      const { data } = await sb.from(table)
        .select('member_id,heartbeat,heartbeat_samples,temp,sbp,dbp,breath,date_minute')
        .eq('member_id', mid)
        .gte('date_minute', today + 'T00:00:00')
        .lte('date_minute', today + 'T23:59:59.999')
        .order('date_minute', { ascending: true })
        .limit(200)
      const rows = dropInvalid(data)
      const hb = rows.length ? avg(rows.map(r => r.heartbeat)) : null
      const sbp = rows.length ? avg(rows.map(r => r.sbp)) : null
      const temp = rows.length ? avg(rows.map(r => r.temp)) : null
      const br = rows.length ? avg(rows.map(r => r.breath)) : null
      let chartHtml = ''
      if (rows.length) {
        const labels = rows.map(r => r.date_minute.slice(11, 16))
        const series = [
          { label: '心跳 bpm', color: '#7aaa96', values: rows.map(r => r.heartbeat) },
          { label: '收縮壓 mmHg', color: '#b85450', values: rows.map(r => r.sbp) },
        ]
        chartHtml = trendSVG(series, labels, { sharedCursor: false }, 140)
      }
      return {
        mid,
        hb: hb !== null ? Math.round(hb) : null,
        sbp: sbp !== null ? Math.round(sbp) : null,
        temp: temp !== null ? parseFloat(temp).toFixed(1) : null,
        br: br !== null ? Math.round(br) : null,
        chartHtml,
      }
    }))
    compareResults.value = results
  } catch (e) { console.error('[Compare]', e) }
  finally { compareLoading.value = false }
}

function switchTable(name) {
  if (name === navStore.currentTable) return
  navStore.currentTable = name
  localStorage.setItem('vd_session_table', name)
  // data clearing and scan are handled by the navStore.currentTable watcher
}
function rescan() {
  const t = navStore.currentTable
  if (t) localStorage.removeItem(`vd_scan__${t}__${todayStr()}`)
  scanAndLoadCards()
}
function retryLoad() {
  errorBanner.value = ''
  rescan()
}
function stubCompare() {
  // TODO: implement compare mode (multi-member monitoring)
  console.info('[OverviewView] Compare mode not yet implemented')
  alert('多人監測模式尚未實作（TODO）')
}

/* RPC 回傳的是每位會員「最新一筆」原始列。裝置常會在段落結尾送出各欄位全空的一列，
   卡片就整排變成「--」（例：DC019 有 257 筆卻全顯示 --）。
   對這些會員再查一次「最近一筆至少有一項數值」的列，只補空欄位；上傳時間維持最新那筆。
   資料庫函式本身沒有改動。
   另外 RPC 列沒有 heartbeat_samples，看不出胸帶有沒有戴好（沒戴好時心跳固定回報 70）；
   今日會員一律改用「最近一筆可信」的心跳、膚溫、呼吸。 */
const VITAL_KEYS = ['heartbeat', 'temp', 'breath', 'sbp', 'dbp']
const CONT_VITALS = ['heartbeat', 'temp', 'breath']
// 無效列只清數值、保留這一列，卡片上的最後上傳時間才不會跟著消失
function clearInvalid(r) { if (r && isInvalidRow(r)) CONT_VITALS.forEach(k => { r[k] = null }) }
async function fillBlankLatest(table, allGroups, todayGroupsMap, todayStart) {
  // 清掉後跟全空列一樣，下面改用可信的列來補
  Object.keys(allGroups).forEach(mid => { clearInvalid(allGroups[mid]?.[0]); clearInvalid(todayGroupsMap[mid]?.[0]) })
  const blank = Object.keys(allGroups).filter(mid => {
    const r = allGroups[mid]?.[0]
    return r?.date_minute && CONT_VITALS.every(k => r[k] === null || r[k] === undefined)
  })
  const queue = [...new Set([...Object.keys(todayGroupsMap), ...blank])].filter(mid => allGroups[mid]?.[0]?.date_minute)
  async function worker() {
    while (queue.length) {
      const mid = queue.shift()
      try {
        const inToday = !!todayGroupsMap[mid]
        // 只用「最後上傳那一天」的值補，避免拿幾週前的數字配上最新的上傳時間
        const last = new Date(allGroups[mid][0].date_minute)
        const dayStart = inToday ? todayStart : `${last.getFullYear()}-${String(last.getMonth() + 1).padStart(2, '0')}-${String(last.getDate()).padStart(2, '0')}T00:00:00`
        // 各欄位分開找最近一筆有值的：同一列常常只有部分欄位有值
        const src = {}
        await Promise.all(['heartbeat', 'temp', 'breath', 'sbp'].map(async k => {
          let q = sb.from(table).select(k === 'sbp' ? 'sbp,dbp' : k)
            .eq('member_id', mid).not(k, 'is', null)
            .gte('date_minute', dayStart)
          // 胸帶數值只取同一列有心跳、且樣本數足夠（或舊資料沒有樣本數）的值
          if (k !== 'sbp') q = q.not('heartbeat', 'is', null).or(`heartbeat_samples.is.null,heartbeat_samples.gte.${MIN_HB_SAMPLES}`)
          const { data, error } = await q.order('date_minute', { ascending: false }).limit(1)
          if (error) throw error
          if (data?.[0]) Object.assign(src, data[0])
        }))
        // 今日會員的胸帶數值整組換成查到的可信值（查不到就是 --）
        if (inToday) [allGroups[mid][0], todayGroupsMap[mid][0]].forEach(row => CONT_VITALS.forEach(k => { row[k] = null }))
        const fill = row => VITAL_KEYS.forEach(k => { if ((row[k] === null || row[k] === undefined) && src[k] !== undefined) row[k] = src[k] })
        fill(allGroups[mid][0])
        if (inToday) fill(todayGroupsMap[mid][0])
      } catch { /* 補不到就維持 --，不影響其他會員 */ }
    }
  }
  await Promise.all(Array.from({ length: Math.min(6, queue.length) }, worker))
}

// ── Scan & load ───────────────────────────────────────────
let _scanToken = 0
async function scanAndLoadCards() {
  const table = navStore.currentTable
  if (!table) return
  const myToken = ++_scanToken
  const today = todayStr()
  const start = today + 'T00:00:00', end = today + 'T23:59:59.999'

  errorBanner.value = ''
  freshnessText.value = ''

  // Try cache first
  const cached = loadScanCache(table, today)
  if (cached) {
    if (myToken !== _scanToken) return
    if (!authStore.memberIdsByTable[table]?.length) {
      authStore.memberIdsByTable[table] = (cached.memberList || []).filter(id => id && isMemberIdValidForOrg(id, table))
    }
    const cachedList = cached.memberList || []
    memberList.value = cachedList
    todayGroups.value = cached.todayGroups || {}
    allGroups.value = cached.allGroups || {}
    overviewStore.overviewTodayData = cached.todayGroups || {}
    overviewStore.overviewAllData = cached.allGroups || {}
    state.value = sourceCount.value ? 'loaded' : 'empty'
    scanning.value = false
    scanPct.value = 0
    if (cached.ts) {
      const cacheAgeMin = Math.round((Date.now() - cached.ts) / 60000)
      freshnessText.value = cacheAgeMin < 1 ? '顯示剛更新的快取資料' : `顯示 ${cacheAgeMin} 分鐘前的快取資料`
    }
    return
  }

  scanning.value = true
  scanPct.value = 20
  scanLabel.value = '讀取會員清單…'
  state.value = 'loading'
  skeletonIds.value = []

  try {
    // Phase 1: Fetch member IDs
    const allIds = await fetchAllMemberIds(table)
    if (myToken !== _scanToken) return

    const shellIds = [...allIds].sort(memberSort)
    memberList.value = shellIds
    skeletonIds.value = shellIds
    scanPct.value = 55
    scanLabel.value = '讀取生命徵象…'

    // Phase 2: Fetch vitals data via RPC or fallback
    const orgKnown = !!authStore.orgByTable[table]
    const newTodayGroups = {}
    const newAllGroups = {}

    const rpcName = RPC_TABLE_MAP[table]
    let rpcRows = null
    if (orgKnown && allIds.length && rpcName) {
      try {
        const { data, error } = await sb.rpc(rpcName, { p_member_ids: allIds, p_today_start: start, p_today_end: end })
        if (!error) rpcRows = data || []
      } catch { /* RPC not available, use fallback */ }
    }
    if (myToken !== _scanToken) return

    if (rpcRows) {
      rpcRows.forEach(r => {
        if (!r.member_id || !isMemberIdValidForOrg(r.member_id, table)) return
        const row = { member_id: r.member_id, heartbeat: r.heartbeat, temp: r.temp, sbp: r.sbp, dbp: r.dbp, breath: r.breath, date_minute: r.latest_at }
        newAllGroups[r.member_id] = [row]
        // RPC 回傳的是彙總單列，筆數另外由 today_count 帶，否則卡片會誤標「1 筆」
        if (Number(r.today_count) > 0) newTodayGroups[r.member_id] = [{ ...row, _todayCount: Number(r.today_count) }]
      })
      await fillBlankLatest(table, newAllGroups, newTodayGroups, start)
      if (myToken !== _scanToken) return
    } else {
      // Fallback: fetch today's data and latest rows
      const validTokens = orgKnown ? new Set(allIds.map(memberSearchToken)) : null
      const chunkSize = 25
      const chunks = []
      for (let i = 0; i < allIds.length; i += chunkSize) chunks.push(allIds.slice(i, i + chunkSize))

      const [todayBatches, latestResult] = await Promise.all([
        allIds.length
          ? Promise.all(chunks.map(ids =>
              sb.from(table).select('member_id,heartbeat,heartbeat_samples,temp,sbp,dbp,breath,date_minute')
                .in('member_id', ids).gte('date_minute', start).lte('date_minute', end).order('date_minute', { ascending: true }).limit(1000)
                .then(r => r.data || [])
            )).then(batches => batches.flat())
          : [],
        allIds.length
          ? sb.from(table).select('member_id,heartbeat,heartbeat_samples,temp,sbp,dbp,breath,date_minute')
              .in('member_id', allIds).order('date_minute', { ascending: false }).limit(allIds.length * 3)
              .then(r => r.data || [])
          : [],
      ])
      if (myToken !== _scanToken) return

      todayBatches.forEach(r => {
        if (!r.member_id) return
        if (validTokens && !validTokens.has(memberSearchToken(r.member_id))) return
        if (!isMemberIdValidForOrg(r.member_id, table)) return
        if (!newTodayGroups[r.member_id]) newTodayGroups[r.member_id] = []
        newTodayGroups[r.member_id].push(r)
      })
      const seenLatest = new Set()
      ;(latestResult || []).forEach(r => {
        if (!r?.member_id || seenLatest.has(r.member_id)) return
        if (validTokens && !validTokens.has(memberSearchToken(r.member_id))) return
        if (!isMemberIdValidForOrg(r.member_id, table)) return
        seenLatest.add(r.member_id)
        clearInvalid(r)
        newAllGroups[r.member_id] = [r]
      })
    }

    // Fill in members with no data
    allIds.forEach(id => {
      if (!newAllGroups[id] && isMemberIdValidForOrg(id, table)) {
        newAllGroups[id] = [{ member_id: id, heartbeat: null, temp: null, sbp: null, dbp: null, breath: null, date_minute: null }]
      }
    })

    const newList = orgKnown ? [...allIds].sort(memberSort) : [...new Set([...allIds, ...Object.keys(newTodayGroups), ...Object.keys(newAllGroups)])].sort(memberSort)
    saveScanCache(table, today, newTodayGroups, newAllGroups, newList)
    overviewStore.overviewTodayData = newTodayGroups
    overviewStore.overviewAllData = newAllGroups

    if (myToken !== _scanToken) return
    memberList.value = newList
    todayGroups.value = newTodayGroups
    // Safety net: only overwrite allGroups if new scan got members, or existing is empty
    if (Object.keys(newAllGroups).length || !Object.keys(allGroups.value).length) {
      allGroups.value = newAllGroups
    }
    skeletonIds.value = []
    scanPct.value = 100
    scanLabel.value = ''
    state.value = sourceCount.value ? 'loaded' : 'empty'
    freshnessText.value = `更新於 ${fmtLocalTime(new Date())}`
    setTimeout(() => { if (myToken === _scanToken) { scanning.value = false; scanPct.value = 0 } }, 1200)
  } catch (err) {
    if (myToken !== _scanToken) return
    const fb = loadScanCache(table, today)
    if (fb) {
      todayGroups.value = fb.todayGroups || {}
      allGroups.value = fb.allGroups || {}
      memberList.value = fb.memberList || []
      state.value = sourceCount.value ? 'loaded' : 'empty'
      errorBanner.value = `無法取得最新資料，目前顯示快取資料`
    } else {
      state.value = 'empty'
      errorBanner.value = `會員掃描失敗：${err.message || String(err)}`
    }
  } finally {
    if (myToken === _scanToken) {
      scanning.value = false
    }
  }
}

// ── Lifecycle ─────────────────────────────────────────────
onUnmounted(() => {
  clearInterval(nowTimer)
  document.removeEventListener('click', onDocClick)
})
onMounted(() => {
  nowTimer = setInterval(() => { now.value = Date.now() }, 60 * 1000)
  document.addEventListener('click', onDocClick)
  overviewStore.overviewMode = overviewMode.value
  // Only set the table if not yet set; actual scan is handled by the watcher below
  if (!navStore.currentTable) {
    const savedTable = localStorage.getItem('vd_session_table')
    if (savedTable && authStore.tables.includes(savedTable)) {
      navStore.currentTable = savedTable
    } else if (authStore.tables.length) {
      navStore.currentTable = authStore.tables[0]
    }
    // If tables still empty (auth not restored yet), App.vue will set currentTable → watcher fires
  }
})

// Single entry point for all scans: initial load, table switch, App.vue session restore
// immediate:true handles the case where currentTable is already set (navigating from another view)
watch(() => navStore.currentTable, async (newTable, oldTable) => {
  if (!newTable) return
  if (oldTable !== undefined) {
    // Table was changed (not initial immediate fire): clear stale data first
    todayGroups.value = {}; allGroups.value = {}; memberList.value = []; skeletonIds.value = []
  }
  await loadOrganizations()
  scanAndLoadCards()
}, { immediate: true })

// TODO: subscribeRealtime — Supabase realtime subscription for live updates
// When implemented, subscribe to INSERT events on the current table and refresh cards
</script>

<style scoped>
/* ══ MEMBER OVERVIEW ══ */
.ov-main{padding:28px 32px;max-width:1400px;margin:0 auto;}
.ov-header{display:flex;align-items:flex-start;justify-content:space-between;margin-bottom:22px;gap:16px;flex-wrap:wrap;}
.ov-title-group{}
.ov-title{font-size:22px;font-weight:800;letter-spacing:-.4px;}
.ov-subtitle{font-size:14px;color:var(--text-dim);margin-top:3px;}
.ov-freshness{font-size:12px;color:var(--text-light);margin-top:2px;}
.ov-view-count{margin-left:5px;opacity:.75;font-variant-numeric:tabular-nums;}
.ov-error-banner{margin-top:6px;padding:7px 12px;background:rgba(240,240,240,.85);border:1px solid var(--border);border-radius:var(--r-sm);font-size:12px;color:var(--text-mid);}
.ov-header-right{display:flex;align-items:center;gap:10px;flex-wrap:wrap;}

/* Institution tabs */
.ov-inst-tabs{display:flex;gap:6px;flex-wrap:wrap;}
.tab{display:flex;align-items:center;gap:6px;padding:8px 14px;background:var(--surface);border:1.5px solid var(--border);border-radius:var(--r-md);color:var(--text-mid);font-size:13px;font-weight:600;cursor:pointer;transition:all .15s;}
.tab.active{background:var(--mint-dark);color:#fff;border-color:var(--mint-dark);}
.tab:hover:not(.active){border-color:var(--mint);color:var(--mint-dark);background:var(--mint-xlight);}
.tab-dot{width:7px;height:7px;border-radius:50%;background:currentColor;opacity:.5;}

.ov-view-toggle{display:flex;background:var(--surface);border:1.5px solid var(--border);border-radius:var(--r-md);overflow:hidden;box-shadow:var(--shadow-sm);}
.ov-view-btn{padding:9px 16px;background:transparent;border:none;font-size:13px;font-weight:700;color:var(--text-dim);transition:all .15s;cursor:pointer;}
.ov-view-btn:hover{background:var(--bg-alt);color:var(--mint-dark);}
.ov-view-btn.active{background:var(--mint);color:#fff;}

.btn-scan{display:flex;align-items:center;gap:7px;padding:10px 18px;background:var(--surface);border:1.5px solid var(--border);border-radius:var(--r-md);color:var(--text-mid);font-size:14px;font-weight:600;transition:all .18s;box-shadow:var(--shadow-sm);cursor:pointer;}
.btn-scan:hover{border-color:var(--mint);color:var(--mint-dark);background:var(--mint-xlight);}
.btn-scan:disabled{opacity:.5;cursor:not-allowed;}

/* Scan progress bar */
.ov-scan-label{font-size:12px;color:var(--mint-mid);font-weight:600;margin-bottom:6px;min-height:16px;transition:opacity .3s;}
.ov-scan-label.hidden{opacity:0;pointer-events:none;}
.ov-scan-bar-wrap{height:4px;background:var(--border-light);border-radius:4px;overflow:hidden;margin-bottom:18px;transition:opacity .4s;}
.ov-scan-bar-wrap.hidden{opacity:0;pointer-events:none;}
.ov-scan-bar{height:100%;width:0%;background:linear-gradient(90deg,var(--mint),var(--mint-mid));border-radius:4px;transition:width .5s cubic-bezier(.4,0,.2,1);}

/* Member grid */
.member-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:16px;}
.member-card{background:linear-gradient(180deg,rgba(255,255,255,.92),rgba(251,254,252,.84));border:1px solid rgba(255,255,255,.72);border-radius:var(--r-xl);padding:20px 22px;box-shadow:0 10px 30px rgba(74,106,88,.08);backdrop-filter:blur(10px);cursor:pointer;transition:all .2s;position:relative;overflow:hidden;}
.member-card::before{content:'';position:absolute;inset:0 0 auto 0;height:72px;background:linear-gradient(135deg,rgba(122,170,150,.16),transparent 62%);pointer-events:none;}
.member-card:hover{box-shadow:0 16px 36px rgba(74,106,88,.12);border-color:rgba(122,170,150,.5);transform:translateY(-3px);}
.member-card.status-red{border-color:var(--red);border-width:2px;}
.member-card.status-orange{border-color:var(--orange);border-width:2px;}
.member-card.status-red:hover{border-color:var(--red);}
.member-card.status-orange:hover{border-color:var(--orange);}
.mc-head{display:flex;align-items:center;gap:10px;margin-bottom:14px;}
.mc-avatar{width:40px;height:40px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:16px;font-weight:700;flex-shrink:0;color:#fff;}
.mc-avatar.ok{background:var(--mint);}
.mc-avatar.warn{background:var(--orange);}
.mc-avatar.err{background:var(--red);}
.mc-avatar.none{background:var(--text-dim);}
.mc-info{flex:1;min-width:0;}
.mc-id{font-size:15px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
.mc-status-badge{font-size:11px;font-weight:700;padding:3px 9px;border-radius:12px;display:inline-block;margin-top:3px;}
.mc-status-badge.ok{background:var(--green-light);color:#2d6b40;}
.mc-status-badge.warn{background:var(--orange-light);color:#7a4818;}
.mc-status-badge.err{background:var(--red-light);color:#862624;}
.mc-status-badge.none{background:var(--bg-alt);color:var(--text-dim);}
.mc-vitals{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:14px;}
.mc-vital{display:flex;flex-direction:column;gap:2px;}
.mc-vital-label{font-size:10px;font-weight:700;color:var(--text-dim);text-transform:uppercase;letter-spacing:.5px;}
.mc-vital-val{font-size:20px;font-weight:800;color:var(--text);font-feature-settings:'tnum';}
.mc-vital-val.is-red{color:var(--red);}
.mc-vital-val.is-orange{color:var(--orange);}
.mc-vital-val.is-green{color:var(--green);}
.mc-footer{display:flex;align-items:center;justify-content:space-between;}
.mc-time{font-size:11px;color:var(--text-dim);}
.mc-arrow{font-size:12px;font-weight:700;color:var(--mint-mid);}

/* Skeleton loading */
.member-card.skel-card{cursor:default;pointer-events:none;}

/* Empty state */
.ov-empty{text-align:center;padding:72px 32px;color:var(--text-dim);background:var(--surface);border:1.5px solid var(--border);border-radius:var(--r-xl);}
.ov-empty-icon{font-size:48px;margin-bottom:12px;}
.ov-empty p{font-size:15px;}
.ov-empty small{font-size:13px;margin-top:6px;display:block;}

/* ── 可讀性：頁首、篩選列放在半透明白底上，不直接壓在背景畫作上 ── */
.ov-panel{background:rgba(255,255,255,.78);border:1px solid var(--border);border-radius:var(--r-lg);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);}
.ov-header.ov-panel{padding:16px 20px;}
/* 毛玻璃會讓每個面板自成一層；頁首在上、篩選列次之，下拉選單才不會被下方面板蓋住 */
.ov-header{position:relative;z-index:30;}
.ov-filter{position:relative;z-index:20;}
.ov-subtitle{color:var(--text-mid)!important;}
.ov-freshness{font-size:12px;color:var(--text-dim)!important;margin-top:3px;}
/* 桌機頂欄已有機構頁籤，這裡只在手機出現 */
.ov-inst-tabs{display:none!important;}

/* 說明選單 */
.ov-help{position:relative;}
.ov-help-menu{position:absolute;right:0;top:calc(100% + 6px);z-index:60;min-width:190px;background:#fff;border:1px solid var(--border);border-radius:10px;box-shadow:0 12px 32px rgba(40,70,55,.14);padding:6px;}
.ov-help-menu button{display:flex;width:100%;justify-content:space-between;align-items:center;gap:12px;border:0;background:none;font-size:14px;color:var(--text);padding:9px 10px;border-radius:6px;text-align:left;}
.ov-help-menu button:hover{background:var(--mint-xlight);}
.ov-help-menu small{font-size:11px;color:var(--text-dim);}

/* 新手導覽 */
.ov-tour{padding:14px 18px;margin-bottom:16px;}
.ov-tour-head{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:10px;font-size:14px;color:var(--text);}
.ov-tour-close{border:1.5px solid var(--border);background:#fff;border-radius:8px;padding:5px 12px;font-size:13px;font-weight:600;color:var(--mint-dark);}
.ov-tour-close:hover{border-color:var(--mint);background:var(--mint-xlight);}
.ov-tour-steps{list-style:none;display:grid;grid-template-columns:repeat(3,1fr);gap:12px;}
.ov-tour-steps li{display:flex;gap:10px;font-size:13px;color:var(--text-mid);line-height:1.6;}
.ov-tour-steps li span{flex-shrink:0;width:22px;height:22px;border-radius:50%;background:var(--mint-dark);color:#fff;font-size:12px;font-weight:700;display:flex;align-items:center;justify-content:center;margin-top:1px;}
.ov-tour-steps b{display:block;color:var(--text);}

/* 搜尋、狀態篩選、排序 */
.ov-filter{display:flex;align-items:center;gap:14px;flex-wrap:wrap;padding:10px 14px;margin-bottom:16px;}
.ov-search{display:flex;align-items:center;gap:8px;height:36px;padding:0 12px;background:#fff;border:1.5px solid var(--border);border-radius:9px;color:var(--text-dim);min-width:200px;}
.ov-search:focus-within{border-color:var(--mint);box-shadow:0 0 0 3px rgba(122,170,150,.18);}
.ov-search input{border:0;outline:none;font:inherit;font-size:14px;color:var(--text);background:transparent;width:100%;}
.ov-chips{display:flex;align-items:center;gap:6px;flex-wrap:wrap;}
.ov-chip{display:inline-flex;align-items:center;gap:6px;height:32px;padding:0 12px;background:#fff;border:1.5px solid var(--border);border-radius:999px;font-size:13px;font-weight:600;color:var(--text-mid);}
.ov-chip span{font-weight:700;color:var(--text);}
.ov-chip i{width:8px;height:8px;border-radius:50%;}
.ov-chip.chip-has i{background:#8eab8c;}
.ov-chip.chip-empty i{background:#b5bdb9;}
.ov-chip:hover{border-color:var(--mint);}
.ov-chip.on{background:var(--mint-dark);border-color:var(--mint-dark);color:#fff;}
.ov-chip.on span{color:#fff;}
.ov-sort{margin-left:auto;display:flex;align-items:center;gap:8px;font-size:12px;color:var(--text-dim);}
.ov-sort select{height:34px;padding:0 10px;background:#fff;border:1.5px solid var(--border);border-radius:8px;font-size:13px;color:var(--text);}

/* 骨架卡：不帶編號 */
.skel-card{display:flex;flex-direction:column;gap:14px;min-height:170px;}
.skel-line{height:12px;border-radius:6px;background:linear-gradient(90deg,#edf2ef 0%,#f6f9f7 50%,#edf2ef 100%);background-size:200% 100%;animation:skel 1.2s ease-in-out infinite;}
.skel-line.w40{width:40%;height:16px;}.skel-line.w70{width:70%;}.skel-line.w55{width:55%;}
@keyframes skel{0%{background-position:100% 0}100%{background-position:-100% 0}}

/* 卡片：去掉都是同一個字母的頭像，狀態改成標籤 */
.mc-head{justify-content:space-between;}
.mc-id{font-size:17px!important;color:var(--text);}
.mc-status-badge{margin-top:0!important;cursor:help;}
.mc-status-badge.ok{background:#eef4ee;color:#4e7a52;}
.mc-status-badge.warn{background:#f8f0e1;color:#8a6a2c;}
.mc-status-badge.err{background:#f6e9e7;color:#8f4c45;}
.mc-status-badge.empty,.mc-status-badge.none{background:#f0f2f1;color:var(--text-dim);}
.mc-vital-label{font-size:11px!important;letter-spacing:0!important;}
.mc-vital-val small{font-size:11px;font-weight:500;color:var(--text-dim);margin-left:3px;}
.mc-time{display:flex;align-items:center;gap:6px;font-size:12px!important;color:var(--text-mid)!important;}
.mc-live{width:7px;height:7px;border-radius:50%;flex-shrink:0;}
.mc-live.on{background:#5e9e72;box-shadow:0 0 0 3px rgba(94,158,114,.18);}
.mc-live.off{background:#b5bdb9;}
.mc-links{display:flex;gap:4px;}
.mc-link{border:0;background:none;font-size:12px;font-weight:600;color:var(--text-dim);padding:4px 6px;border-radius:6px;}
.mc-link:hover{background:var(--mint-xlight);color:var(--mint-dark);}
.mc-link.strong{color:var(--mint-mid);font-weight:700;}
.ov-empty-btn{margin-top:14px;border:1.5px solid var(--border);background:#fff;border-radius:9px;padding:8px 14px;font-size:13px;font-weight:600;color:var(--mint-dark);}
.ov-empty-btn:hover{border-color:var(--mint);background:var(--mint-xlight);}

/* LINE button */
.btn-line{color:#06C755!important;border-color:rgba(6,199,85,.3)!important;}
.btn-line:hover{background:rgba(6,199,85,.08)!important;border-color:#06C755!important;}

/* LINE modal */
.line-modal{background:#fff;border-radius:var(--r-xl);box-shadow:0 20px 60px rgba(40,70,55,.2);padding:28px 32px;width:340px;max-width:100%;max-height:88vh;overflow-y:auto;text-align:center;}
.line-modal-body{display:flex;flex-direction:column;align-items:center;gap:14px;}
.line-qr{border-radius:8px;border:2px solid #e8f8ee;}
.line-id{font-size:15px;color:var(--text-mid);margin:0;}
.line-link-btn{display:inline-flex;align-items:center;gap:8px;padding:12px 24px;background:#06C755;color:#fff;border-radius:24px;font-size:15px;font-weight:700;text-decoration:none;transition:background .18s;}
.line-link-btn:hover{background:#05b34c;}
.line-hint{font-size:12px;color:var(--text-dim);margin:0;}
.line-desktop-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;width:100%;
  padding:9px 16px;background:transparent;border:1.5px solid var(--border);border-radius:var(--r-md);
  color:var(--text-mid);font-size:13px;font-weight:700;cursor:pointer;text-decoration:none;box-sizing:border-box;
  transition:background .15s,border-color .15s;}
.line-desktop-btn:hover{background:var(--mint-xlight);border-color:var(--mint-mid);color:var(--mint-dark);}
.line-guide{width:100%;border-top:1px solid var(--border-light);padding-top:14px;margin-top:2px;text-align:left;}
.line-guide-title{font-size:12px;font-weight:700;color:var(--mint-dark);margin-bottom:8px;}
.line-guide-steps{margin:0;padding-left:18px;display:flex;flex-direction:column;gap:6px;}
.line-guide-steps li{font-size:12px;color:var(--text-mid);line-height:1.55;}
.line-guide-note{font-size:11px;color:var(--text-dim);line-height:1.5;margin:10px 0 0;
  background:var(--bg-alt);border-radius:var(--r-sm);padding:7px 9px;}

@keyframes spin{to{transform:rotate(360deg)}}
@media(max-width:768px){.ov-main{padding:16px;}.ov-header-right{gap:6px;}.member-grid{grid-template-columns:repeat(auto-fill,minmax(220px,1fr));}}
/* 手機：標題列的 7 顆按鈕原本一顆一行，資料被擠到兩個螢幕以下才看得到。
   機構頁籤改成橫向捲動一行，功能鈕縮成兩欄。 */
@media(max-width:600px){
  .ov-main{padding:14px 14px 8px;}
  .ov-title{font-size:18px;}
  .ov-subtitle{font-size:13px;}
  .ov-header{gap:10px;margin-bottom:14px;}
  .ov-header-right{width:100%;display:grid;grid-template-columns:1fr 1fr;gap:8px;}
  .ov-inst-tabs{display:flex!important;grid-column:1 / -1;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;-webkit-overflow-scrolling:touch;}
  .ov-help{grid-column:auto;}
  .ov-help > .btn-scan{width:100%;}
  .ov-tour-steps{grid-template-columns:1fr;}
  .ov-filter{gap:10px;}
  .ov-search{min-width:0;flex:1 1 100%;}
  .ov-sort{margin-left:0;}
  .ov-inst-tabs::-webkit-scrollbar{display:none;}
  .ov-inst-tabs .tab{flex:0 0 auto;white-space:nowrap;}
  .ov-view-toggle{grid-column:1 / -1;}
  .ov-view-btn{flex:1;padding:9px 6px;font-size:13px;}
  .btn-scan{padding:9px 10px;font-size:13px;justify-content:center;margin-right:0!important;}
  .member-grid{grid-template-columns:1fr;gap:12px;}
}
/* Compare mode */
.btn-scan-active{background:var(--mint)!important;color:#fff!important;border-color:var(--mint)!important;}
.btn-compare-go{background:var(--mint-dark)!important;color:#fff!important;}
.compare-selected{outline:3px solid var(--mint);outline-offset:2px;}
.compare-overlay{position:fixed;inset:0;background:rgba(0,0,0,.4);z-index:500;display:flex;align-items:center;justify-content:center;padding:16px;}
.compare-modal{background:#fff;border-radius:var(--r-xl);box-shadow:0 20px 60px rgba(40,70,55,.2);padding:24px;max-width:92vw;width:640px;max-height:80vh;overflow-y:auto;}
.compare-modal-header{display:flex;align-items:center;justify-content:space-between;margin-bottom:18px;}
.compare-modal-title{font-size:16px;font-weight:700;color:var(--text);}
.compare-modal-close{background:transparent;border:none;font-size:18px;color:var(--text-dim);cursor:pointer;padding:4px 8px;border-radius:var(--r-sm);}
.compare-modal-close:hover{background:var(--bg-alt);}
.compare-loading{text-align:center;padding:32px;color:var(--text-dim);}
.compare-modal-body{display:flex;flex-direction:column;gap:20px;}
.compare-member-block{background:var(--bg-alt);border-radius:var(--r-lg);padding:16px;}
.compare-member-title{font-size:15px;font-weight:700;color:var(--mint-dark);margin-bottom:10px;}
.compare-vitals{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;}
.compare-vital-chip{background:#fff;border:1px solid var(--border);border-radius:20px;padding:5px 12px;font-size:13px;color:var(--text-mid);}
.compare-chart{margin-top:8px;}
.compare-no-data{font-size:13px;color:var(--text-dim);padding:8px 0;}
</style>
