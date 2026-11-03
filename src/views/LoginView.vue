<template>
  <div id="login-screen">
    <div class="login-stage">
      <div class="botanical-floating login-decor-4">
        <img :src="base + 'images/Snipaste_2026-04-08_17-10-44_nobg.png'" alt="" loading="lazy">
      </div>
      <div class="botanical-floating login-decor-5">
        <img :src="base + 'images/Snipaste_2026-04-08_17-10-51_nobg.png'" alt="" loading="lazy">
      </div>

      <div class="login-wrap">
        <!-- Aside / Brand -->
        <div class="login-aside">
          <div class="login-brand">
            <img class="login-wordmark" :src="wordmarkSrc" alt="VitalLily">
            <small>健康資料平台</small>
          </div>
          <img class="login-lotus" :src="base + 'logo/vitalily-logo.png'" alt="">
          <div class="login-tagline">
            <span class="login-tagline-rule"></span>
            <span>TTRI SMART TEXTILES</span>
            <span>WEAVING INTELLIGENCE INTO LIFE</span>
          </div>
        </div>

        <!-- Form -->
        <div class="login-form">
          <!-- 手機版隱藏了左側品牌欄，這裡補一個小標誌 -->
          <div class="login-mobile-brand"><img :src="wordmarkSrc" alt="VitalLily"></div>
          <h2>歡迎回來</h2>
          <p class="sub">請登入以存取 VitalLily 健康資料平台</p>

          <!-- Session restore banner -->
          <div class="session-banner" v-if="showSessionBanner">
            <p>偵測到已登入帳號：<span class="session-email">{{ sessionEmail }}</span></p>
            <div class="session-btns">
              <button class="btn-resume" @click="resumeSession">繼續使用</button>
              <button class="btn-relogin" @click="dismissResume">重新登入</button>
            </div>
          </div>

          <!-- Error message -->
          <div class="error-msg" v-if="errorMsg">{{ errorMsg }}</div>

          <div class="field">
            <label>Email</label>
            <input
              type="email"
              v-model="email"
              placeholder="your@email.com"
              autocomplete="email"
              @keydown.enter="doLogin"
            >
          </div>
          <div class="field">
            <label>密碼</label>
            <div class="pw-wrap">
              <!-- 提示字原本是「••••••••」，看起來像已經自動填好密碼 -->
              <input
                :type="showPassword ? 'text' : 'password'"
                v-model="password"
                placeholder="請輸入密碼"
                autocomplete="current-password"
                @keydown.enter="doLogin"
                @keydown="checkCaps"
                @keyup="checkCaps"
                @blur="capsOn = false"
              >
              <button
                type="button"
                class="pw-toggle"
                :title="showPassword ? '隱藏密碼' : '顯示密碼'"
                :aria-label="showPassword ? '隱藏密碼' : '顯示密碼'"
                :aria-pressed="showPassword ? 'true' : 'false'"
                @click="showPassword = !showPassword"
              >{{ showPassword ? '🙈' : '👁' }}</button>
            </div>
          </div>
          <div v-if="capsOn" class="caps-hint" role="status">⇪ 大寫鎖定（Caps Lock）已開啟，密碼有分大小寫</div>
          <div class="remember-row">
            <input type="checkbox" id="remember" v-model="remember">
            <label for="remember">
              記住帳號<span style="font-size:11.5px;color:var(--text-dim);margin-left:4px;">（僅儲存 Email，不含密碼）</span>
            </label>
          </div>
          <button class="btn-login" :disabled="loading" @click="doLogin">
            <span>{{ loading ? loginBtnText : '登入' }}</span>
            <span v-if="!loading" class="btn-login-arrow" aria-hidden="true">→</span>
          </button>
          <p class="forgot-hint">忘記密碼？請聯絡所屬機構的系統管理員協助重設。</p>
        </div>
      </div>

    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { sb } from '@/lib/supabase.js'
import wordmarkSrc from '@/assets/vitallily-wordmark.png'
import { useAuthStore } from '@/stores/auth.js'

const router = useRouter()
const authStore = useAuthStore()
const base = import.meta.env.BASE_URL

// Form state
const email = ref('')
const password = ref('')
const showPassword = ref(false)
const remember = ref(false)
const loading = ref(false)
const loginBtnText = ref('登入')
const errorMsg = ref('')
const showSessionBanner = ref(false)
const capsOn = ref(false)
function checkCaps(e) { if (e.getModifierState) capsOn.value = e.getModifierState('CapsLock') }
const sessionEmail = ref('')
let resumeSessionData = null

// ── Rate limit state ──
const _loginAttempts = { count: 0, lockUntil: 0 }

function showError(msg) {
  errorMsg.value = msg
}

function clearError() {
  errorMsg.value = ''
}

function _loginCheckRateLimit() {
  const now = Date.now()
  if (_loginAttempts.lockUntil > now) {
    const sec = Math.ceil((_loginAttempts.lockUntil - now) / 1000)
    showError(`登入失敗過多，請 ${sec} 秒後再試`)
    return false
  }
  return true
}

function _loginRecordFailure() {
  _loginAttempts.count++
  if (_loginAttempts.count >= 5) {
    _loginAttempts.lockUntil = Date.now() + 15 * 60 * 1000 // 15 分鐘鎖定
    _loginAttempts.count = 0
  }
}

function _loginResetAttempts() {
  _loginAttempts.count = 0
  _loginAttempts.lockUntil = 0
}

function loadRemembered() {
  const em = localStorage.getItem('rm_email')
  if (em) {
    email.value = em
    remember.value = true
  }
  localStorage.removeItem('rm_pass')
}

async function fetchUserTables() {
  try {
    const { data, error } = await sb.from('user_access').select('table_name')
    if (!error && data && data.length) {
      const tables = data.map(r => r.table_name)
      if (tables.length) return tables
    }
    console.warn('[Auth] user_access 查詢失敗：', error?.message || 'empty')
  } catch (e) {
    console.warn('[Auth] exception:', e.message)
  }
  return []
}

async function checkExistingSession() {
  const { data: { session } } = await sb.auth.getSession()
  if (session?.user?.email) {
    const tables = await fetchUserTables()
    if (tables.length) {
      authStore.setLoggedIn(session.user.email, tables)
      router.push('/overview')
      return
    }
    // No accessible tables — show login with banner option
    resumeSessionData = session
    sessionEmail.value = session.user.email
    showSessionBanner.value = true
  }
  loadRemembered()
}

async function resumeSession() {
  if (!resumeSessionData) return
  const tables = await fetchUserTables()
  if (!tables.length) {
    showError('此帳號無可存取的機構，請聯絡管理員。')
    return
  }
  authStore.setLoggedIn(resumeSessionData.user.email, tables)
  router.push('/overview')
}

function dismissResume() {
  resumeSessionData = null
  showSessionBanner.value = false
  sb.auth.signOut({ scope: 'global' }).catch(() => {})
}

async function doLogin() {
  if (loading.value) return
  if (!_loginCheckRateLimit()) return

  const em = email.value.trim()
  const pass = password.value
  clearError()

  if (!em || !pass) {
    showError('請填寫 Email 和密碼')
    return
  }

  loading.value = true
  loginBtnText.value = '登入中…'

  // 慢網路提示：超過 3 秒顯示提醒
  const slowTimer = setTimeout(() => {
    if (loading.value) loginBtnText.value = '連線中，請稍候…'
  }, 3000)

  let data, error
  try {
    ;({ data, error } = await sb.auth.signInWithPassword({ email: em, password: pass }))
  } catch (e) {
    error = e
  }
  clearTimeout(slowTimer)

  if (error) {
    const isNetErr = error.message && (
      error.message.includes('fetch') ||
      error.message.includes('network') ||
      error.message.includes('Failed')
    )
    if (!isNetErr) _loginRecordFailure()
    showError(isNetErr ? '無法連線至伺服器，請確認網路後重試' : '帳號或密碼錯誤，請確認後重試')
    loading.value = false
    loginBtnText.value = '登入'
    return
  }

  _loginResetAttempts()
  const tables = await fetchUserTables()
  if (!tables.length) {
    await sb.auth.signOut({ scope: 'global' })
    showError('此帳號無可存取的機構，請聯絡管理員。')
    loading.value = false
    loginBtnText.value = '登入'
    return
  }

  if (remember.value) {
    localStorage.setItem('rm_email', em)
  } else {
    localStorage.removeItem('rm_email')
  }
  localStorage.removeItem('rm_pass')

  authStore.setLoggedIn(em, tables)
  router.push('/overview')
}

onMounted(() => {
  checkExistingSession()
})
</script>

<style scoped>
#login-screen {
  /* VitalLily 品牌色票（僅登入頁使用） */
  --b-aqua:  #9CCFC9;   /* 霧薄荷 */
  --b-blue:  #91B5D3;   /* 霧藍 */
  --b-peri:  #A7B6D8;   /* 淡藍紫 */
  --b-pearl: #E3E7E3;   /* 珍珠白 */
  --b-smoke: #5F5753;   /* 煙灰棕 */
  --b-deep:  #2E4A46;   /* 深 teal，供淺底上的文字用 */
  --b-btn:   #3C7C74;   /* 主按鈕：品牌薄荷色相壓深，配白字 4.85:1 */

  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  background:
    linear-gradient(140deg, rgba(156, 207, 201, .12) 0%, rgba(167, 182, 216, .14) 100%),
    linear-gradient(rgba(20, 30, 44, .36), rgba(28, 40, 58, .42)),
    url('/images/timthumb.jpg');
  background-size: cover, cover, cover;
  background-repeat: no-repeat, no-repeat, no-repeat;
  background-position: center center, center center, center center;
  background-attachment: fixed;
}

.login-stage {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: min(93vw, 820px);
  margin: 0 auto;
  padding: 0;
  overflow: visible;
}

.login-wrap {
  display: flex;
  padding: 14px;
  background: linear-gradient(135deg, rgba(227, 231, 227, .82), rgba(255, 255, 255, .74));
  border: 1px solid rgba(255, 255, 255, .58);
  backdrop-filter: blur(24px) saturate(1.15);
  -webkit-backdrop-filter: blur(24px) saturate(1.15);
  border-radius: 24px;
  box-shadow: 0 22px 60px rgba(11, 22, 37, .28), inset 0 1px 0 rgba(255, 255, 255, .32);
  overflow: hidden;
  width: 820px;
  max-width: 93vw;
  position: relative;
}

.login-aside {
  width: 318px;
  flex-shrink: 0;
  border-radius: 18px;
  background: linear-gradient(165deg, #3C5478 0%, #2E4468 48%, #22304F 100%);
  padding: 40px 30px 28px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  align-items: center;
  backdrop-filter: blur(6px);
  -webkit-backdrop-filter: blur(6px);
  position: relative;
  overflow: hidden;
}

.login-aside::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: 18px;
  background: linear-gradient(180deg, rgba(255, 255, 255, .10), rgba(255, 255, 255, 0) 40%, rgba(9, 18, 31, .12) 100%);
  pointer-events: none;
}

.login-brand {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  position: relative;
  z-index: 2;
  margin-top: 4px;
  width: 100%;
}

.login-wordmark {
  display: block;
  width: 100%;
  max-width: 258px;
  height: auto;
  margin: 0 auto;
  position: relative;
  z-index: 1;
  filter: drop-shadow(0 8px 20px rgba(10, 20, 34, .32));
}

.login-lotus {
  display: block;
  width: 158px;
  max-width: 72%;
  height: auto;
  margin: 0 auto;
  position: relative;
  z-index: 2;
  filter: drop-shadow(0 14px 26px rgba(8, 16, 30, .34));
}

.login-tagline {
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  width: 100%;
  font-size: 10px;
  font-weight: 600;
  line-height: 1.2;
  letter-spacing: .26em;
  color: rgba(227, 231, 227, .74);
}

.login-tagline-rule {
  display: block;
  width: 44px;
  height: 1px;
  margin-bottom: 8px;
  background: rgba(227, 231, 227, .45);
}

.login-brand small {
  font-size: 17px;
  font-weight: 500;
  color: rgba(227, 235, 245, .78);
  letter-spacing: .01em;
  text-transform: none;
  margin-top: 0;
  display: block;
  line-height: 1.35;
  text-align: center;
}

.login-form {
  flex: 1;
  padding: 78px 48px 118px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  background: linear-gradient(180deg, rgba(255, 255, 255, .96), rgba(227, 231, 227, .88));
  border-radius: 18px;
  margin-left: 14px;
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  position: relative;
  overflow: hidden;
}

.login-form::before {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: 18px;
  background: linear-gradient(135deg, rgba(255, 255, 255, .55), rgba(255, 255, 255, .18) 42%, rgba(156, 207, 201, .12) 100%);
  pointer-events: none;
  z-index: 1;
}

.login-form::after {
  content: '';
  position: absolute;
  inset: 18px;
  border-radius: 20px;
  border: 1px solid rgba(255, 255, 255, .18);
  pointer-events: none;
  z-index: 1;
  opacity: .9;
}

.login-form h2,
.login-form .sub,
.login-form .session-banner,
.login-form .error-msg,
.login-form .field,
.login-form .remember-row,
.login-form .btn-login {
  position: relative;
  z-index: 4;
}

.login-form h2 {
  font-size: 22px;
  font-weight: 700;
  letter-spacing: -.4px;
  margin-bottom: 8px;
  max-width: 100%;
  line-height: 1.15;
}

.login-form .sub {
  font-size: 14px;
  color: var(--text-mid);
  margin-bottom: 34px;
  max-width: 100%;
}

.field {
  margin-bottom: 17px;
}

.field label {
  display: block;
  font-size: 11px;
  font-weight: 700;
  color: var(--text-mid);
  margin-bottom: 7px;
  text-transform: uppercase;
  letter-spacing: .6px;
}

.field input {
  width: 100%;
  padding: 12px 15px;
  background: rgba(255, 255, 255, .36);
  border: 1.5px solid rgba(197, 221, 213, .72);
  border-radius: var(--r-md);
  color: var(--text);
  font-size: 14px;
  font-family: inherit;
  outline: none;
  transition: border-color .18s, box-shadow .18s, background .15s;
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  box-sizing: border-box;
}

.pw-wrap {
  position: relative;
}

/* 留出切換鈕的空間，避免密碼文字被蓋住 */
.pw-wrap input {
  padding-right: 46px;
}

.pw-toggle {
  position: absolute;
  top: 50%;
  right: 6px;
  transform: translateY(-50%);
  background: transparent;
  border: none;
  cursor: pointer;
  font-size: 15px;
  line-height: 1;
  padding: 7px 8px;
  border-radius: var(--r-sm);
  opacity: .65;
  transition: opacity .15s, background .15s;
}

.pw-toggle:hover {
  opacity: 1;
  background: rgba(156, 207, 201, .18);
}

.pw-toggle:focus-visible {
  outline: 2px solid rgba(156, 207, 201, .95);
  outline-offset: 1px;
  opacity: 1;
}

.field input:focus {
  border-color: rgba(156, 207, 201, .95);
  background: rgba(255, 255, 255, .52);
  box-shadow: 0 0 0 3px rgba(156, 207, 201, .22);
}

.remember-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 0 22px;
}

.remember-row input[type=checkbox] {
  width: 14px;
  height: 14px;
  accent-color: var(--b-aqua);
  cursor: pointer;
}

.remember-row label {
  font-size: 13px;
  color: var(--text-mid);
  cursor: pointer;
}

.btn-login {
  width: 100%;
  padding: 13px;
  background: var(--b-btn);
  color: #fff;
  border: none;
  border-radius: var(--r-md);
  font-size: 15px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  transition: background .18s, transform .1s;
  box-shadow: 0 6px 18px rgba(60, 124, 116, .34);
  margin-top: 14px;
  cursor: pointer;
}

.btn-login:hover {
  background: var(--mint-mid);
}

.btn-login:active {
  transform: scale(.99);
}

.btn-login:disabled {
  opacity: .5;
  cursor: not-allowed;
  box-shadow: none;
}

.error-msg {
  background: var(--red-light);
  border: 1px solid rgba(184, 84, 80, .18);
  color: var(--red);
  padding: 10px 14px;
  border-radius: var(--r-sm);
  font-size: 13px;
  margin-bottom: 15px;
}

.session-banner {
  background: rgba(240, 249, 244, .42);
  border: 1.5px solid rgba(216, 239, 229, .7);
  border-radius: var(--r-md);
  padding: 13px 16px;
  margin-bottom: 18px;
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
}

.session-banner p {
  font-size: 13px;
  color: var(--text-mid);
  margin-bottom: 10px;
}

.session-banner .session-email {
  font-weight: 700;
  color: var(--b-deep);
}

.session-btns {
  display: flex;
  gap: 8px;
}

.btn-resume {
  flex: 1;
  padding: 9px;
  background: var(--b-btn);
  color: #fff;
  border: none;
  border-radius: var(--r-sm);
  font-size: 13px;
  font-weight: 600;
  transition: background .15s;
  cursor: pointer;
}

.btn-resume:hover {
  background: var(--mint-mid);
}

.btn-relogin {
  flex: 1;
  padding: 9px;
  background: transparent;
  border: 1.5px solid var(--border);
  border-radius: var(--r-sm);
  font-size: 13px;
  color: var(--text-dim);
  transition: all .15s;
  cursor: pointer;
}

.btn-relogin:hover {
  border-color: var(--red);
  color: var(--red);
}

/* Botanical floating decorations */
.botanical-floating {
  position: absolute;
  display: block;
  pointer-events: none;
  user-select: none;
  z-index: 3;
  filter: drop-shadow(0 8px 18px rgba(18, 28, 42, .12));
}

.botanical-floating img {
  display: block;
  width: 100%;
  height: auto;
}

.login-stage .login-wrap {
  position: relative;
  z-index: 2;
}

.login-decor-2 {
  width: 186px;
  left: 67px;
  bottom: 34px;
  opacity: .74;
  filter: drop-shadow(0 12px 22px rgba(10, 20, 34, .18));
}

.login-decor-4 {
  width: 420px;
  right: 20px;
  top: 14px;
  opacity: .06;
}

.login-decor-5 {
  width: 420px;
  right: 16px;
  bottom: -12px;
  opacity: .1;
  transform: rotate(-2deg);
}

/* Responsive */
@media (max-width: 980px) {
  .login-decor-2 {
    display: none;
  }
  .login-decor-4 {
    width: 400px;
    right: 15px;
    top: 10px;
    opacity: .10;
  }
  .login-decor-5 {
    width: 400px;
    right: 10px;
    bottom: 0;
    opacity: .14;
  }
  .login-aside {
    width: 292px;
    padding: 26px 28px 44px;
  }
  .login-brand {
    margin-top: 28px;
  }
  .login-wordmark {
    width: 196px;
  }
  .login-brand small {
    font-size: 15px;
  }
  .login-form {
    padding: 68px 34px 96px;
  }
}

@media (max-width: 760px) {
  .login-decor-2,
  .login-decor-4,
  .login-decor-5 {
    display: none;
  }
}

@media (max-width: 600px) {
  .login-aside {
    display: none;
  }
  .login-form {
    padding: 42px 24px 62px;
  }
  .login-form .login-mobile-brand {
    display: inline-flex;
  }
}

/* 手機版品牌標誌：文字標是淺薄荷色，放在與左側品牌欄同色的深藍底上 */
.login-mobile-brand {
  display: none;
  align-self: flex-start;
  margin-bottom: 18px;
  padding: 8px 14px;
  border-radius: 10px;
  background: linear-gradient(180deg, #3b4f7a, #24335a);
}
.login-mobile-brand img {
  height: 26px;
  width: auto;
  display: block;
}
.caps-hint {
  margin: -6px 0 12px;
  font-size: 12.5px;
  color: #8a5a2b;
  background: #faf1e6;
  border: 1px solid #f0dcc4;
  border-radius: 8px;
  padding: 6px 10px;
}
.forgot-hint {
  margin-top: 14px;
  font-size: 12.5px;
  color: var(--text-dim);
  text-align: center;
}
</style>
