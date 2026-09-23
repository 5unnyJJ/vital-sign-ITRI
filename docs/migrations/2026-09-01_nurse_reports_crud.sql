-- ============================================================
--  nurse_reports：支援新增／編輯／刪除
--  2026-09-01
--
--  現有 schema（已確認）:
--    id           uuid        pk, default gen_random_uuid()
--    created_at   timestamptz not null, default now()
--    member_id    text        not null
--    table_name   text        not null
--    reporter     text        null, default auth.jwt() ->> 'email'   ← 作者，DB 自動帶
--    content      text        not null
--    severity     integer     not null, check (severity between 1 and 3)
--
--  → 作者欄位已存在（reporter），不需要新增，前端也不必送，讓 DB default 帶。
--  → 只缺 category（分類）與 updated_at（編輯時間）。
--
--  STEP 1~3 純新增、不改既有欄位與資料，可安全重複執行。
--  STEP 4 請先看 STEP 0 的結果再決定。
-- ============================================================


-- ── STEP 0：先查現況（請「單獨」執行，把結果貼給我）──────────────
-- 0a. 現有 RLS 政策 —— 這決定 STEP 4 能不能跑
select policyname, cmd, roles, qual, with_check
from pg_policies
where schemaname = 'public' and tablename = 'nurse_reports';

-- 0b. RLS 是否啟用
select relname, relrowsecurity
from pg_class
where oid = 'public.nurse_reports'::regclass;

-- 0c. severity 現有資料的分佈 —— 用來判斷它原本被當成什麼用
select severity, count(*) as cnt,
       min(created_at) as first_seen,
       max(created_at) as last_seen
from public.nurse_reports
group by severity
order by severity;

-- 0d. 看幾筆實際內容，確認 content 是否還帶著 [[分類]] 前綴
select id, created_at, reporter, severity, left(content, 60) as content_head
from public.nurse_reports
order by created_at desc
limit 20;


-- ── STEP 1：新增欄位（純 ADD，安全）────────────────────────────
alter table public.nurse_reports
  add column if not exists category   text,
  add column if not exists updated_at timestamptz;

comment on column public.nurse_reports.category   is '回報分類：觀察／裝置誤判／裝置中斷／其他，或護理人員自行輸入的短描述（前端上限 20 字，不設 CHECK 約束）';
comment on column public.nurse_reports.updated_at is '最後編輯時間，由 trigger 維護';


-- ── STEP 2：回填舊資料的 category ──────────────────────────────
-- 舊格式把分類塞在 content 開頭寫成 [[分類]]，這裡抽到新欄位。
-- 只寫 category 欄，完全不動 content，所以可重複執行、也可回頭改。
update public.nurse_reports
set category = substring(content from '^\[\[(.+?)\]\]')
where category is null
  and content ~ '^\[\[.+?\]\]';

-- 沒有標記的舊資料一律視為「觀察」（與前端原本的預設值一致）
update public.nurse_reports
set category = '觀察'
where category is null;


-- ── STEP 3：updated_at 自動維護 ────────────────────────────────
create or replace function public.nurse_reports_touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists trg_nurse_reports_updated_at on public.nurse_reports;
create trigger trg_nurse_reports_updated_at
  before update on public.nurse_reports
  for each row execute function public.nurse_reports_touch_updated_at();


-- ============================================================
-- ── STEP 4：RLS 寫入政策 ───────────────────────────────────────
--
--  ⚠️ 先別跑。先把 STEP 0a / 0b 的結果給我看。
--
--  原因一：若已有 INSERT/UPDATE/DELETE 政策，這段會覆蓋掉。
--  原因二：下面 update/delete 限定「只能改自己寫的」，而舊資料的
--          reporter 若為 NULL，那些舊回報將沒有人能編輯或刪除。
--          （STEP 0d 可以看出舊資料的 reporter 有沒有值。）
-- ============================================================

-- alter table public.nurse_reports enable row level security;
--
-- -- 新增：只能以自己的身分寫進自己有權限的機構
-- --       reporter 不由前端指定，靠欄位 default 帶入，這裡只做驗證
-- drop policy if exists nurse_reports_insert on public.nurse_reports;
-- create policy nurse_reports_insert on public.nurse_reports
--   for insert to authenticated
--   with check (
--     reporter = auth.jwt() ->> 'email'
--     and table_name in (select ua.table_name from public.user_access ua)
--   );
--
-- -- 編輯：只能改自己寫的
-- drop policy if exists nurse_reports_update on public.nurse_reports;
-- create policy nurse_reports_update on public.nurse_reports
--   for update to authenticated
--   using      (reporter = auth.jwt() ->> 'email')
--   with check (reporter = auth.jwt() ->> 'email');
--
-- -- 刪除：只能刪自己寫的
-- drop policy if exists nurse_reports_delete on public.nurse_reports;
-- create policy nurse_reports_delete on public.nurse_reports
--   for delete to authenticated
--   using (reporter = auth.jwt() ->> 'email');


-- ── 備選方案：同機構的人都能編輯／刪除（含舊的無主資料）──────────
-- 交班情境若需要互相修正，改用這組取代上面的 update/delete：
--
-- drop policy if exists nurse_reports_update on public.nurse_reports;
-- create policy nurse_reports_update on public.nurse_reports
--   for update to authenticated
--   using      (table_name in (select ua.table_name from public.user_access ua))
--   with check (table_name in (select ua.table_name from public.user_access ua));
--
-- drop policy if exists nurse_reports_delete on public.nurse_reports;
-- create policy nurse_reports_delete on public.nurse_reports
--   for delete to authenticated
--   using (table_name in (select ua.table_name from public.user_access ua));
