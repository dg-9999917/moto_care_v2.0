import { useState, useEffect, useRef } from 'react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer,
} from 'recharts';
import { getConsumableStats, getConsumableSummary, getConsumableExport } from '../api';

const LINE_COLORS = [
  '#2563eb', '#16a34a', '#dc2626', '#d97706', '#7c3aed',
  '#0891b2', '#be185d', '#65a30d', '#ea580c', '#4f46e5',
];

// ── 날짜 헬퍼 ────────────────────────────────────────────────────
function addDays(dateStr, n) {
  const d = new Date(dateStr);
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}
function today() { return new Date().toISOString().slice(0, 10); }

// 해당 날짜가 속한 주의 월요일 반환
function getMonday(dateStr) {
  const d = new Date(dateStr + 'T00:00:00');
  const dow = d.getDay(); // 0=일
  d.setDate(d.getDate() - (dow === 0 ? 6 : dow - 1));
  return d.toISOString().slice(0, 10);
}

// ── 집계 단위 결정 ────────────────────────────────────────────────
// 35일 이하 → 일별 / 100일 이하 → 주별 / 초과 → 월별
function autoBucket(from, to) {
  if (!from || !to) return 'day';
  const days = Math.round((new Date(to) - new Date(from)) / 86400000);
  if (days <= 35)  return 'day';
  if (days <= 100) return 'week';
  return 'month';
}

function bucketKey(dateStr, unit) {
  if (unit === 'month') return dateStr.slice(0, 7);          // YYYY-MM
  if (unit === 'week')  return getMonday(dateStr);            // 해당 주 월요일
  return dateStr;                                              // YYYY-MM-DD
}

// X축 눈금 레이블 포맷
function fmtTick(str, unit) {
  if (unit === 'month') return str;                           // YYYY-MM
  return str.slice(5).replace('-', '/');                      // MM/DD
}

// ── 집계 로직 ────────────────────────────────────────────────────
// raw: [{replaced_at, consumable_name, count}]
function groupByBucket(raw, unit) {
  const map = {};
  for (const row of raw) {
    const key = bucketKey(row.replaced_at, unit);
    if (!map[key]) map[key] = {};
    map[key][row.consumable_name] = (map[key][row.consumable_name] || 0) + row.count;
  }
  return map;
}

function buildDailyData(raw, names, unit) {
  const buckets = groupByBucket(raw, unit);
  return Object.keys(buckets).sort().map(key => {
    const row = { date: key };
    names.forEach(n => { row[n] = buckets[key][n] || 0; });
    return row;
  });
}

function buildCumulativeData(dailyRows, names) {
  const totals = {};
  names.forEach(n => (totals[n] = 0));
  return dailyRows.map(row => {
    const cum = { date: row.date };
    names.forEach(n => {
      totals[n] += row[n] || 0;
      cum[n] = totals[n];
    });
    return cum;
  });
}

const PERIOD_PRESETS = [
  { label: '1주일', days: 7 },
  { label: '1달',   days: 30 },
  { label: '3달',   days: 90 },
  { label: '1년',   days: 365 },
];

// ── 멀티셀렉트 컴포넌트 ──────────────────────────────────────────
function MultiSelect({ options, selected, onChange, placeholder }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const toggle = (val) =>
    onChange(selected.includes(val) ? selected.filter(v => v !== val) : [...selected, val]);

  const label = selected.length === 0
    ? placeholder
    : selected.length === options.length ? '전체 선택됨' : `${selected.length}개 선택`;

  return (
    <div className="multiselect" ref={ref}>
      <button type="button" className={`multiselect-trigger${open ? ' open' : ''}`}
        onClick={() => setOpen(v => !v)}>
        {label}<span style={{ fontSize: 10, marginLeft: 2 }}>▾</span>
      </button>
      {open && (
        <div className="multiselect-dropdown">
          <div className="multiselect-option"
            onClick={() => onChange(selected.length === options.length ? [] : [...options])}>
            <input type="checkbox" readOnly checked={selected.length === options.length} />
            <span style={{ fontWeight: 500 }}>전체</span>
          </div>
          {options.map(opt => (
            <div key={opt} className="multiselect-option" onClick={() => toggle(opt)}>
              <input type="checkbox" readOnly checked={selected.includes(opt)} />
              <span>{opt}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── 메인 컴포넌트 ────────────────────────────────────────────────
export default function ConsumableSummary() {
  const t = today();
  const [from, setFrom]           = useState(addDays(t, -30));
  const [to, setTo]               = useState(t);
  const [activePeriod, setActivePeriod] = useState(1);
  const [allNames, setAllNames]   = useState([]);
  const [selectedNames, setSelectedNames] = useState([]);
  const [loading, setLoading]     = useState(false);
  const [csvLoading, setCsvLoading] = useState(false);
  const [searched, setSearched]   = useState(false);
  const [searchedParams, setSearchedParams] = useState(null);

  // 그래프 상태
  const [dailyData, setDailyData]           = useState([]);
  const [cumulativeData, setCumulativeData] = useState([]);
  const [activeNames, setActiveNames]       = useState([]);
  const [bucket, setBucket]                 = useState('day');
  const [chartMode, setChartMode]           = useState('daily'); // 'daily' | 'cumulative'

  useEffect(() => {
    getConsumableSummary().then(rows => {
      const names = [...new Set(rows.map(r => r.consumable_name))].sort();
      setAllNames(names);
      setSelectedNames(names);
    });
  }, []);

  const applyPreset = (days, idx) => {
    setFrom(addDays(t, -days));
    setTo(t);
    setActivePeriod(idx);
  };

  const handleSearch = async () => {
    if (!from || !to) return;
    setLoading(true);
    setSearched(true);
    const names = selectedNames.length === allNames.length ? [] : selectedNames;
    setSearchedParams({ from, to, names });
    try {
      const raw = await getConsumableStats(from, to, names);
      const unit = autoBucket(from, to);
      setBucket(unit);

      const usedNames = (selectedNames.length > 0 ? selectedNames : allNames)
        .filter(n => raw.some(r => r.consumable_name === n));
      setActiveNames(usedNames);

      const daily = buildDailyData(raw, usedNames, unit);
      setDailyData(daily);
      setCumulativeData(buildCumulativeData(daily, usedNames));
    } finally {
      setLoading(false);
    }
  };

  const handleCsvDownload = async () => {
    if (!searchedParams) return;
    setCsvLoading(true);
    try {
      const res = await getConsumableExport(
        searchedParams.from,
        searchedParams.to,
        searchedParams.names,
      );
      if (!res.ok) { alert('다운로드 실패'); return; }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `consumables_${searchedParams.from}_${searchedParams.to}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setCsvLoading(false);
    }
  };

  const chartData = chartMode === 'daily' ? dailyData : cumulativeData;
  const hasData   = chartData.length > 0;

  const bucketLabel = { day: '일별', week: '주별', month: '월별' }[bucket];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">소모품 현황</h1>
          <p className="page-sub">기간별 소모품 교체 건수 추이</p>
        </div>
      </div>

      {/* 필터 바 */}
      <div className="filter-bar">
        <div className="filter-period-group">
          {PERIOD_PRESETS.map((p, i) => (
            <button key={p.label} type="button"
              className={`btn-period${activePeriod === i ? ' active' : ''}`}
              onClick={() => applyPreset(p.days, i)}>
              {p.label}
            </button>
          ))}
        </div>

        <div className="filter-sep" />

        <div className="filter-date-range">
          <input type="date" value={from}
            onChange={e => { setFrom(e.target.value); setActivePeriod(null); }} />
          <span>~</span>
          <input type="date" value={to}
            onChange={e => { setTo(e.target.value); setActivePeriod(null); }} />
        </div>

        <div className="filter-sep" />

        <MultiSelect options={allNames} selected={selectedNames}
          onChange={setSelectedNames} placeholder="소모품 선택" />

        <button className="btn btn-primary" style={{ marginLeft: 'auto' }}
          onClick={handleSearch} disabled={loading || !from || !to}>
          {loading ? '조회 중...' : '🔍 조회'}
        </button>
      </div>

      {/* 그래프 모드 토글 */}
      {searched && !loading && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '12px 0 4px' }}>
          <div style={{ display: 'flex', background: '#f1f5f9', borderRadius: 8, padding: 3 }}>
            {[
              { key: 'daily',      label: '일자별' },
              { key: 'cumulative', label: '누적' },
            ].map(({ key, label }) => (
              <button key={key}
                onClick={() => setChartMode(key)}
                style={{
                  padding: '5px 16px', fontSize: 13, fontWeight: chartMode === key ? 700 : 400,
                  border: 'none', borderRadius: 6, cursor: 'pointer', transition: 'all .15s',
                  background: chartMode === key ? '#fff' : 'transparent',
                  color: chartMode === key ? '#2563eb' : '#64748b',
                  boxShadow: chartMode === key ? '0 1px 4px rgba(0,0,0,.1)' : 'none',
                }}>
                {label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 차트 */}
      <div className="chart-wrap" style={{ position: 'relative' }}>
        {!searched ? (
          <div className="chart-empty">기간과 소모품을 선택한 뒤 조회 버튼을 누르세요.</div>
        ) : loading ? (
          <div className="chart-empty"><div className="spinner" style={{ display: 'inline-block' }} /></div>
        ) : !hasData ? (
          <div className="chart-empty">선택한 기간에 교체 기록이 없습니다.</div>
        ) : (
          <>
            <ResponsiveContainer width="100%" height={340}>
              <LineChart data={chartData} margin={{ top: 8, right: 24, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis
                  dataKey="date"
                  tickFormatter={str => fmtTick(str, bucket)}
                  tick={{ fontSize: 12, fill: '#64748b' }}
                  tickLine={false}
                  interval="preserveStartEnd"
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 12, fill: '#64748b' }}
                  tickLine={false}
                  axisLine={false}
                  width={36}
                />
                <Tooltip
                  contentStyle={{ borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 13 }}
                  labelFormatter={str => `${fmtTick(str, bucket)}${bucket === 'week' ? ' 주' : ''}`}
                  formatter={(value, name) => [
                    `${value}건${chartMode === 'cumulative' ? ' (누적)' : ''}`,
                    name,
                  ]}
                />
                <Legend wrapperStyle={{ fontSize: 13, paddingTop: 12 }} />
                {activeNames.map((name, i) => (
                  <Line key={name} type="monotone" dataKey={name}
                    stroke={LINE_COLORS[i % LINE_COLORS.length]}
                    strokeWidth={2}
                    dot={chartData.length <= 60 ? { r: 3 } : false}
                    activeDot={{ r: 5 }}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
            <div style={{
              position: 'absolute', bottom: 8, right: 8,
              fontSize: 11, color: '#cbd5e1', userSelect: 'none',
            }}>
              집계 단위: {bucketLabel}
            </div>
          </>
        )}
      </div>

      {/* CSV 다운로드 */}
      {searched && !loading && (
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}>
          <button className="btn btn-ghost" onClick={handleCsvDownload} disabled={csvLoading}>
            {csvLoading ? '준비 중...' : '⬇ CSV 다운로드'}
          </button>
        </div>
      )}
    </div>
  );
}
