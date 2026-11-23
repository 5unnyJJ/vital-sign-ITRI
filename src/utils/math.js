export function avg(arr){const n=arr.map(v=>parseFloat(v)).filter(v=>!isNaN(v));if(!n.length)return null;return Math.round(n.reduce((a,b)=>a+b,0)/n.length*10)/10;}
export function stdOf(arr){
  const n=arr.map(v=>parseFloat(v)).filter(v=>!isNaN(v));
  if(n.length<2)return null;
  const mean=n.reduce((a,b)=>a+b,0)/n.length;
  const variance=n.reduce((s,v)=>s+(v-mean)**2,0)/n.length;
  return Math.round(Math.sqrt(variance)*10)/10;
}
export function modeOf(vals){
  const v=vals.filter(x=>x!==null&&x!==undefined);
  if(!v.length)return null;
  const counts={};let maxC=0,modeVal=v[v.length-1];
  v.forEach(x=>{counts[x]=(counts[x]||0)+1;if(counts[x]>maxC){maxC=counts[x];modeVal=x;}});
  return modeVal;
}
export function anomalyLevel(key,v){
  if(v===null||v===undefined)return'neutral';
  const n=parseFloat(v);if(isNaN(n))return'neutral';
  switch(key){
    case'sbp':return n>=160||n<80?'red':n>=140||n<90?'orange':'green';
    case'dbp':return n>=100||n<55?'red':n>=90||n<60?'orange':'green';
    case'heartbeat':return n>120||n<50?'red':n>100||n<60?'orange':'green';
    /* 額溫（點測體溫）沿用原體溫閾值 */
    case'body_temp':return n>37.5||n<35?'red':'neutral';
    /* 血氧 SpO2：>=95 正常、90-94 需觀察、<90 低血氧（WHO / ATS） */
    case'spo2':return n<90?'red':n<95?'orange':'green';
    /* 膚溫 temp 為穿戴裝置連續量測，正常範圍受環境影響大，不設告警 */
    default:return'neutral';
  }
}
/* 單次量測（FORA 血壓計、血氧機、額溫槍）的欄位；連續量測是胸帶每分鐘的欄位 */
export const SPOT_KEYS=['sbp','dbp','pulse','spo2','body_temp'];
const CONT_KEYS=['heartbeat','temp','breath','step','calorie','action'];
const has=v=>v!==null&&v!==undefined&&v!==''&&!isNaN(parseFloat(v));
export function hasSpot(r){return SPOT_KEYS.some(k=>has(r[k]));}
/* 胸帶（corpox_multi）每分鐘摘要帶 heartbeat_samples。樣本太少時裝置回報的是預設值
   （實測心跳固定 70、膚溫約 24℃，多半是沒戴好或殘留綁定自動重連），整分鐘的連續量測都不採用。
   沒有這個欄位的舊資料不受影響。 */
export const MIN_HB_SAMPLES=20;
export function lowSamples(r){return has(r.heartbeat_samples)&&Number(r.heartbeat_samples)<MIN_HB_SAMPLES;}
/* 無效量測：沒有可信的心跳、也沒有任何單次量測，不當正式數值。 */
export function isInvalidRow(r){return (!has(r.heartbeat)||lowSamples(r))&&!hasSpot(r);}
export function dropInvalid(rows){return (rows||[]).filter(r=>!isInvalidRow(r));}
/* 暖機過濾：每個連續量測段落前 2 分鐘，若該分鐘有心跳的原始筆數 < 55 則視為不穩定。
   只看胸帶資料：單筆 FORA 量測不會開新段落；暖機分鐘只清掉連續量測欄位，
   同一分鐘的血壓、血氧、額溫照常保留。 */
export function filterWarmupMinutes(minuteRows,warmupMin=2,stableCount=55){
  if(!minuteRows||!minuteRows.length)return [];
  const gapMs=5*60*1000;const warmMs=warmupMin*60*1000;
  const result=[];let sessionT=null,lastT=null;
  minuteRows.forEach(row=>{
    const hbN=row.hbCount??(has(row.heartbeat)?row.count:0);
    // 沒有心跳的分鐘不影響段落判斷，原樣交給呼叫端（無效列由 dropInvalid 決定去留）
    if(!hbN){result.push(row);return;}
    const t=new Date(row.time).getTime();
    if(sessionT===null||(t-lastT)>gapMs)sessionT=t;
    lastT=t;
    if((t-sessionT)>=warmMs||hbN>=stableCount){result.push(row);return;}
    if(!hasSpot(row))return;
    const kept={...row};CONT_KEYS.forEach(k=>{kept[k]=null;});
    result.push(kept);
  });
  return result;
}
export function aggregateToMinutes(rows){
  const buckets={};
  // 直接字串切片取 HH:MM，避免每行建立 Date 物件（快 40-60%）
  rows.forEach(r=>{
    if(lowSamples(r)){r={...r};CONT_KEYS.forEach(k=>{r[k]=null;});}
    const key=r.date_minute.slice(0,16);if(!buckets[key])buckets[key]={time:key+':00',rows:[]};buckets[key].rows.push(r);});
  const af=(arr,f)=>{const n=arr.map(r=>parseFloat(r[f])).filter(v=>!isNaN(v));if(!n.length)return null;return Math.round(n.reduce((a,b)=>a+b,0)/n.length*10)/10;};
  return Object.values(buckets).map(b=>({time:b.time,count:b.rows.length,hbCount:b.rows.filter(r=>has(r.heartbeat)).length,heartbeat:af(b.rows,'heartbeat'),temp:af(b.rows,'temp'),body_temp:af(b.rows,'body_temp'),spo2:af(b.rows,'spo2'),breath:af(b.rows,'breath'),sbp:af(b.rows,'sbp'),dbp:af(b.rows,'dbp'),pulse:af(b.rows,'pulse'),step:af(b.rows,'step'),calorie:af(b.rows,'calorie'),action:modeOf(b.rows.map(r=>r.action))}));
}
