/* ── HF Mock Data — structure matches real GetPhysiDataList API response ── */

// userFormKeyno 為 GetPhysiDataList API 的個案表單號，請依實際填入
export const HF_MOCK_PATIENTS = [
  { id: 'HF001', userFormKeyno: '0000030658', idno: 'A128288236', name: '謝小易', alias: '謝小易', gender: 'M', age: '72', room: '301-A', ward: '心臟科', status: '例行追蹤' },
  { id: 'HF002', userFormKeyno: '0000030659', idno: 'B209374851', name: '林大明', alias: '林大明', gender: 'M', age: '68', room: '302-B', ward: '心臟科', status: '積極治療' },
  { id: 'HF003', userFormKeyno: '0000030660', idno: 'C317456920', name: '王美珍', alias: '王美珍', gender: 'F', age: '75', room: '303-C', ward: '心臟科', status: '例行追蹤' },
]

function _date(offset) {
  const d = new Date()
  d.setDate(d.getDate() - offset)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function _ts(offset, hh, mm) {
  const d = new Date()
  d.setDate(d.getDate() - offset)
  d.setHours(Number(hh), Number(mm), 0, 0)
  return Math.floor(d.getTime() / 1000)
}

// physicalResponse.data (生理量測)
export const HF_MOCK_VITALS = {
  'HF001': [
    { ts: `${_date(0)}T08:10`, sbp: 138, dbp: 88, temp: 36.9 }, { ts: `${_date(0)}T14:00`, sbp: 142, dbp: 91, temp: 37.1 }, { ts: `${_date(0)}T20:30`, sbp: 135, dbp: 85, temp: 36.8 },
    { ts: `${_date(1)}T08:05`, sbp: 140, dbp: 90, temp: 36.7 }, { ts: `${_date(1)}T14:10`, sbp: 145, dbp: 93, temp: 37.0 }, { ts: `${_date(1)}T20:00`, sbp: 138, dbp: 87, temp: 36.9 },
    { ts: `${_date(2)}T08:15`, sbp: 136, dbp: 86, temp: 36.8 }, { ts: `${_date(2)}T14:20`, sbp: 141, dbp: 89, temp: 37.2 },
    { ts: `${_date(3)}T09:00`, sbp: 143, dbp: 92, temp: 37.0 }, { ts: `${_date(3)}T15:00`, sbp: 139, dbp: 88, temp: 36.9 },
    { ts: `${_date(4)}T08:30`, sbp: 137, dbp: 85, temp: 36.7 }, { ts: `${_date(4)}T14:30`, sbp: 140, dbp: 89, temp: 37.1 },
    { ts: `${_date(5)}T08:00`, sbp: 144, dbp: 91, temp: 37.0 }, { ts: `${_date(5)}T14:00`, sbp: 141, dbp: 90, temp: 36.8 },
    { ts: `${_date(6)}T08:20`, sbp: 139, dbp: 87, temp: 36.9 }, { ts: `${_date(6)}T14:10`, sbp: 142, dbp: 90, temp: 37.1 },
  ],
  'HF002': [
    { ts: `${_date(0)}T07:50`, sbp: 125, dbp: 78, temp: 36.5 }, { ts: `${_date(0)}T13:30`, sbp: 128, dbp: 80, temp: 36.7 }, { ts: `${_date(0)}T19:45`, sbp: 122, dbp: 76, temp: 36.6 },
    { ts: `${_date(1)}T08:10`, sbp: 130, dbp: 82, temp: 36.8 }, { ts: `${_date(1)}T14:00`, sbp: 127, dbp: 79, temp: 36.6 },
    { ts: `${_date(2)}T08:00`, sbp: 124, dbp: 77, temp: 36.5 }, { ts: `${_date(2)}T14:15`, sbp: 129, dbp: 81, temp: 36.9 },
    { ts: `${_date(3)}T09:10`, sbp: 126, dbp: 78, temp: 36.7 }, { ts: `${_date(4)}T08:00`, sbp: 131, dbp: 83, temp: 36.8 },
    { ts: `${_date(5)}T09:00`, sbp: 123, dbp: 76, temp: 36.5 }, { ts: `${_date(6)}T08:30`, sbp: 128, dbp: 80, temp: 36.6 },
  ],
  'HF003': [
    { ts: `${_date(0)}T08:30`, sbp: 152, dbp: 95, temp: 37.3 }, { ts: `${_date(0)}T14:00`, sbp: 158, dbp: 99, temp: 37.5 }, { ts: `${_date(0)}T21:00`, sbp: 150, dbp: 94, temp: 37.2 },
    { ts: `${_date(1)}T08:15`, sbp: 155, dbp: 97, temp: 37.4 }, { ts: `${_date(1)}T13:50`, sbp: 160, dbp: 100, temp: 37.6 },
    { ts: `${_date(2)}T08:00`, sbp: 153, dbp: 96, temp: 37.3 }, { ts: `${_date(2)}T14:30`, sbp: 156, dbp: 98, temp: 37.4 },
    { ts: `${_date(3)}T08:45`, sbp: 154, dbp: 97, temp: 37.2 }, { ts: `${_date(4)}T09:00`, sbp: 157, dbp: 99, temp: 37.5 },
    { ts: `${_date(5)}T08:00`, sbp: 151, dbp: 95, temp: 37.3 }, { ts: `${_date(6)}T08:30`, sbp: 155, dbp: 98, temp: 37.4 },
  ],
}

// physicalResponse.inoutdata (每日攝入排出彙總，後端已計算好)
// dripW=當日點滴量(cc), intake=當日總攝入量(g)含點滴
// urineC=小便次數, urineW=總尿量(g), fecesC=排便次數, fecesW=總排便量(g)
// output=urineW+fecesW, diff=intake-output
export const HF_MOCK_INOUTDATA = {
  'HF001': [
    { evalDate: _date(0), dripW: 0,   intake: 300, output: 775, diff: -475, urineW: 303, urineC: 3, fecesW: 472, fecesC: 2 },
    { evalDate: _date(1), dripW: 130, intake: 284, output: 337, diff:  -53, urineW: 81,  urineC: 1, fecesW: 256, fecesC: 1 },
    { evalDate: _date(2), dripW: 250, intake: 625, output: 430, diff:  195, urineW: 220, urineC: 2, fecesW: 210, fecesC: 1 },
    { evalDate: _date(3), dripW: 130, intake: 485, output: 180, diff:  305, urineW: 180, urineC: 2, fecesW: 0,   fecesC: 0 },
    { evalDate: _date(4), dripW: 0,   intake: 300, output: 340, diff:  -40, urineW: 155, urineC: 2, fecesW: 185, fecesC: 1 },
  ],
  'HF002': [
    { evalDate: _date(0), dripW: 200, intake: 800, output: 280, diff:  520, urineW: 280, urineC: 2, fecesW: 0,   fecesC: 0 },
    { evalDate: _date(1), dripW: 200, intake: 600, output: 265, diff:  335, urineW: 265, urineC: 2, fecesW: 0,   fecesC: 0 },
    { evalDate: _date(2), dripW: 0,   intake: 200, output: 340, diff: -140, urineW: 145, urineC: 1, fecesW: 195, fecesC: 1 },
    { evalDate: _date(3), dripW: 0,   intake: 185, output: 110, diff:   75, urineW: 110, urineC: 1, fecesW: 0,   fecesC: 0 },
  ],
  'HF003': [
    { evalDate: _date(0), dripW: 500, intake: 770, output: 790, diff:  -20, urineW: 790, urineC: 3, fecesW: 0,   fecesC: 0 },
    { evalDate: _date(1), dripW: 500, intake: 630, output: 880, diff: -250, urineW: 640, urineC: 2, fecesW: 240, fecesC: 1 },
    { evalDate: _date(2), dripW: 500, intake: 640, output: 310, diff:  330, urineW: 310, urineC: 1, fecesW: 0,   fecesC: 0 },
    { evalDate: _date(3), dripW: 500, intake: 500, output: 300, diff:  200, urineW: 300, urineC: 1, fecesW: 0,   fecesC: 0 },
  ],
}

// physicalResponse.behaviorData (行為量測明細)
// type: 'pre_meal' | 'post_meal' | 'urine' | 'feces' | 'drip'
// 淨重 = weight - containerWeight（容器重量基準：尿 81g，大便 167g）
// drip 的 containerWeight=0，weight 直接視為 cc 數
export const HF_MOCK_BEHAVIOR = {
  'HF001': [
    // 今天
    { keyno: '1001', ts: _ts(0,  7, 30), type: 'pre_meal', weight: 120,   containerWeight: 0,   date: _date(0), time: '07:30', deleteFlag: false },
    { keyno: '1002', ts: _ts(0,  8, 15), type: 'urine',    weight: 191,   containerWeight: 81,  date: _date(0), time: '08:15', deleteFlag: false },
    { keyno: '1003', ts: _ts(0, 11,  0), type: 'pre_meal', weight: 180,   containerWeight: 0,   date: _date(0), time: '11:00', deleteFlag: false },
    { keyno: '1004', ts: _ts(0, 11, 20), type: 'urine',    weight: 176,   containerWeight: 81,  date: _date(0), time: '11:20', deleteFlag: false },
    { keyno: '1005', ts: _ts(0, 14, 30), type: 'feces',    weight: 494,   containerWeight: 167, date: _date(0), time: '14:30', deleteFlag: false },
    { keyno: '1006', ts: _ts(0, 17,  0), type: 'urine',    weight: 179,   containerWeight: 81,  date: _date(0), time: '17:00', deleteFlag: false },
    { keyno: '1007', ts: _ts(0, 18,  0), type: 'feces',    weight: 312,   containerWeight: 167, date: _date(0), time: '18:00', deleteFlag: false },
    // 昨天（對應截圖數值）
    { keyno: '1008', ts: _ts(1, 11, 13), type: 'pre_meal', weight: 153.5, containerWeight: 0,   date: _date(1), time: '11:13', deleteFlag: false },
    { keyno: '1009', ts: _ts(1, 11, 16), type: 'urine',    weight: 162,   containerWeight: 81,  date: _date(1), time: '11:16', deleteFlag: false },
    { keyno: '1010', ts: _ts(1, 11, 17), type: 'feces',    weight: 423,   containerWeight: 167, date: _date(1), time: '11:17', deleteFlag: false },
    { keyno: '1011', ts: _ts(1, 11, 50), type: 'drip',     weight: 130,   containerWeight: 0,   date: _date(1), time: '11:50', deleteFlag: false },
    // 前天
    { keyno: '1012', ts: _ts(2,  8,  0), type: 'pre_meal', weight: 200,   containerWeight: 0,   date: _date(2), time: '08:00', deleteFlag: false },
    { keyno: '1013', ts: _ts(2,  9, 30), type: 'urine',    weight: 201,   containerWeight: 81,  date: _date(2), time: '09:30', deleteFlag: false },
    { keyno: '1014', ts: _ts(2, 12,  0), type: 'pre_meal', weight: 175,   containerWeight: 0,   date: _date(2), time: '12:00', deleteFlag: false },
    { keyno: '1015', ts: _ts(2, 14,  0), type: 'urine',    weight: 181,   containerWeight: 81,  date: _date(2), time: '14:00', deleteFlag: false },
    { keyno: '1016', ts: _ts(2, 14, 30), type: 'drip',     weight: 250,   containerWeight: 0,   date: _date(2), time: '14:30', deleteFlag: false },
    { keyno: '1017', ts: _ts(2, 16, 45), type: 'feces',    weight: 377,   containerWeight: 167, date: _date(2), time: '16:45', deleteFlag: false },
    // 3 天前
    { keyno: '1018', ts: _ts(3,  8, 10), type: 'pre_meal', weight: 165,   containerWeight: 0,   date: _date(3), time: '08:10', deleteFlag: false },
    { keyno: '1019', ts: _ts(3,  9,  0), type: 'urine',    weight: 169,   containerWeight: 81,  date: _date(3), time: '09:00', deleteFlag: false },
    { keyno: '1020', ts: _ts(3, 12, 30), type: 'pre_meal', weight: 190,   containerWeight: 0,   date: _date(3), time: '12:30', deleteFlag: false },
    { keyno: '1021', ts: _ts(3, 13,  0), type: 'urine',    weight: 173,   containerWeight: 81,  date: _date(3), time: '13:00', deleteFlag: false },
    { keyno: '1022', ts: _ts(3, 15,  0), type: 'drip',     weight: 130,   containerWeight: 0,   date: _date(3), time: '15:00', deleteFlag: false },
    // 4 天前
    { keyno: '1023', ts: _ts(4,  8,  0), type: 'pre_meal', weight: 140,   containerWeight: 0,   date: _date(4), time: '08:00', deleteFlag: false },
    { keyno: '1024', ts: _ts(4, 10,  0), type: 'urine',    weight: 156,   containerWeight: 81,  date: _date(4), time: '10:00', deleteFlag: false },
    { keyno: '1025', ts: _ts(4, 12,  0), type: 'pre_meal', weight: 160,   containerWeight: 0,   date: _date(4), time: '12:00', deleteFlag: false },
    { keyno: '1026', ts: _ts(4, 14,  0), type: 'urine',    weight: 161,   containerWeight: 81,  date: _date(4), time: '14:00', deleteFlag: false },
    { keyno: '1027', ts: _ts(4, 14, 30), type: 'feces',    weight: 352,   containerWeight: 167, date: _date(4), time: '14:30', deleteFlag: false },
  ],
  'HF002': [
    { keyno: '2001', ts: _ts(0,  7,  0), type: 'pre_meal', weight: 200, containerWeight: 0,   date: _date(0), time: '07:00', deleteFlag: false },
    { keyno: '2002', ts: _ts(0,  9,  0), type: 'urine',    weight: 231, containerWeight: 81,  date: _date(0), time: '09:00', deleteFlag: false },
    { keyno: '2003', ts: _ts(0, 12,  0), type: 'pre_meal', weight: 220, containerWeight: 0,   date: _date(0), time: '12:00', deleteFlag: false },
    { keyno: '2004', ts: _ts(0, 14,  0), type: 'urine',    weight: 211, containerWeight: 81,  date: _date(0), time: '14:00', deleteFlag: false },
    { keyno: '2005', ts: _ts(0, 15,  0), type: 'drip',     weight: 200, containerWeight: 0,   date: _date(0), time: '15:00', deleteFlag: false },
    { keyno: '2006', ts: _ts(0, 18,  0), type: 'pre_meal', weight: 180, containerWeight: 0,   date: _date(0), time: '18:00', deleteFlag: false },
    { keyno: '2007', ts: _ts(1,  7, 30), type: 'pre_meal', weight: 190, containerWeight: 0,   date: _date(1), time: '07:30', deleteFlag: false },
    { keyno: '2008', ts: _ts(1, 10,  0), type: 'urine',    weight: 221, containerWeight: 81,  date: _date(1), time: '10:00', deleteFlag: false },
    { keyno: '2009', ts: _ts(1, 12,  0), type: 'pre_meal', weight: 210, containerWeight: 0,   date: _date(1), time: '12:00', deleteFlag: false },
    { keyno: '2010', ts: _ts(1, 14,  0), type: 'drip',     weight: 200, containerWeight: 0,   date: _date(1), time: '14:00', deleteFlag: false },
    { keyno: '2011', ts: _ts(1, 15,  0), type: 'urine',    weight: 206, containerWeight: 81,  date: _date(1), time: '15:00', deleteFlag: false },
    { keyno: '2012', ts: _ts(2,  8,  0), type: 'pre_meal', weight: 200, containerWeight: 0,   date: _date(2), time: '08:00', deleteFlag: false },
    { keyno: '2013', ts: _ts(2, 10, 30), type: 'urine',    weight: 226, containerWeight: 81,  date: _date(2), time: '10:30', deleteFlag: false },
    { keyno: '2014', ts: _ts(2, 12, 30), type: 'feces',    weight: 362, containerWeight: 167, date: _date(2), time: '12:30', deleteFlag: false },
    { keyno: '2015', ts: _ts(3,  8,  0), type: 'pre_meal', weight: 185, containerWeight: 0,   date: _date(3), time: '08:00', deleteFlag: false },
    { keyno: '2016', ts: _ts(3, 10,  0), type: 'urine',    weight: 191, containerWeight: 81,  date: _date(3), time: '10:00', deleteFlag: false },
  ],
  'HF003': [
    { keyno: '3001', ts: _ts(0,  6,  0), type: 'drip',     weight: 500, containerWeight: 0,   date: _date(0), time: '06:00', deleteFlag: false },
    { keyno: '3002', ts: _ts(0,  8, 30), type: 'urine',    weight: 401, containerWeight: 81,  date: _date(0), time: '08:30', deleteFlag: false },
    { keyno: '3003', ts: _ts(0, 12,  0), type: 'pre_meal', weight: 150, containerWeight: 0,   date: _date(0), time: '12:00', deleteFlag: false },
    { keyno: '3004', ts: _ts(0, 13,  0), type: 'urine',    weight: 361, containerWeight: 81,  date: _date(0), time: '13:00', deleteFlag: false },
    { keyno: '3005', ts: _ts(0, 18,  0), type: 'pre_meal', weight: 120, containerWeight: 0,   date: _date(0), time: '18:00', deleteFlag: false },
    { keyno: '3006', ts: _ts(0, 20,  0), type: 'urine',    weight: 351, containerWeight: 81,  date: _date(0), time: '20:00', deleteFlag: false },
    { keyno: '3007', ts: _ts(1,  6, 30), type: 'drip',     weight: 500, containerWeight: 0,   date: _date(1), time: '06:30', deleteFlag: false },
    { keyno: '3008', ts: _ts(1,  9,  0), type: 'urine',    weight: 431, containerWeight: 81,  date: _date(1), time: '09:00', deleteFlag: false },
    { keyno: '3009', ts: _ts(1, 12,  0), type: 'pre_meal', weight: 130, containerWeight: 0,   date: _date(1), time: '12:00', deleteFlag: false },
    { keyno: '3010', ts: _ts(1, 14,  0), type: 'urine',    weight: 371, containerWeight: 81,  date: _date(1), time: '14:00', deleteFlag: false },
    { keyno: '3011', ts: _ts(1, 16,  0), type: 'feces',    weight: 407, containerWeight: 167, date: _date(1), time: '16:00', deleteFlag: false },
    { keyno: '3012', ts: _ts(2,  7,  0), type: 'drip',     weight: 500, containerWeight: 0,   date: _date(2), time: '07:00', deleteFlag: false },
    { keyno: '3013', ts: _ts(2,  9, 30), type: 'urine',    weight: 391, containerWeight: 81,  date: _date(2), time: '09:30', deleteFlag: false },
    { keyno: '3014', ts: _ts(2, 12, 30), type: 'pre_meal', weight: 140, containerWeight: 0,   date: _date(2), time: '12:30', deleteFlag: false },
    { keyno: '3015', ts: _ts(3,  7,  0), type: 'drip',     weight: 500, containerWeight: 0,   date: _date(3), time: '07:00', deleteFlag: false },
    { keyno: '3016', ts: _ts(3,  9,  0), type: 'urine',    weight: 381, containerWeight: 81,  date: _date(3), time: '09:00', deleteFlag: false },
  ],
}
