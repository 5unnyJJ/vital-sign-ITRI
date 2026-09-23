export function p2(n){return String(n).padStart(2,'0');}
export function escHtml(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');}
export function todayStr(){const d=new Date();return`${d.getFullYear()}-${p2(d.getMonth()+1)}-${p2(d.getDate())}`;}
export function monthStr(offset=0){const d=new Date();d.setMonth(d.getMonth()+offset);return`${d.getFullYear()}-${p2(d.getMonth()+1)}`;}

/* date_minute 在資料庫是 timestamptz，PostgREST 會依伺服器時區回 ISO 字串
   （例如 2026-09-23T06:32:00+00:00）。原本用 slice() 直接切字串，切到的是
   伺服器時區的時間，在台灣就會整整差 8 小時。
   改成交給 Date 解析再用本地 getter 取值：
     - 帶時區位移的字串 → 換算成瀏覽器所在時區，正確
     - 沒有位移的字串   → JS 依規範視為本地時間，也正確
   兩種格式都不會錯，不需要知道伺服器時區設定。 */
export function toLocalDate(v){
  if(!v)return null;
  const d=new Date(typeof v==='string'?v.replace(' ','T'):v);
  return isNaN(d.getTime())?null:d;
}
export function fmtLocalDateTime(v){
  const d=toLocalDate(v);
  if(!d)return '';
  return `${d.getFullYear()}-${p2(d.getMonth()+1)}-${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}`;
}
export function fmtLocalTime(v){
  const d=toLocalDate(v);
  return d?`${p2(d.getHours())}:${p2(d.getMinutes())}`:'';
}
