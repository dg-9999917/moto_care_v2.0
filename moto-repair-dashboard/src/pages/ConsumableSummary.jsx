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

function addDays(dateStr, n) {
  const d = new Date(dateStr);
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

function today() { return new Date().toISOString().slice(0, 10); }

const PERIOD_PRESETS = [
  { label: '1주일', days: 7 },
  { label: '1달',   days: 30 },
  { label: '3달',   days: 90 },
  { label: '1년',   days: 365 },
];

function downloadCsv(data, filename) {
  const headers = ['날짜', '오토바이ID', '번호판', '소유자', '연락처', '소모품종류', '주행거리(km)', '메모', '누적수리비(원)'];
  const rows = data.map(r => [
    r.replaced_at,
    r.motorcycle_id,
    r.license_plate,
    r.owner_name,
    r.contact,
    r.consumable_name,
    r.mileage_at_replacement + 'km',
    r.memo ?? '',
    '₩' + Number(r.total_repair_cost).toLocaleString('ko-KR'),
  ]);
  const csv = [headers, ...rows]
    .map(row => row.map(c => '"' + String(c ?? '').replace(/"/g, '""') + '"').join(','))
    .join('\r\n');
  const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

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
    : selected.length === options.length
      ? '전체 선택됨'
      : `${selected.length}개 선택`;

  return (
    <div className="multiselect" ref={ref}>
      <button
        type="button"
        className={`multiselect-trigger${open ? ' open' : ''}`}
        onClick={() => setOpen(v => !v)}
      >
        {label}
        <span style={{ fontSize: 10, marginLeft: 2 }}>▾</span>
      </button>
      {open && (
        <div className="multiselect-dropdown">
          <div
            className="multiselect-option"
            onClick={() => onChange(selected.length === options.length ? [] : [...options])}
          >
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

function buildChartData(raw, names) {
  const dates = [...new Set(raw.map(r => r.replaced_at))].sort();
  return dates.map(date => {
    const row = { date };
    names.forEach(name => {
      const found = raw.find(r => r.replaced_at === date && r.consumable_name === name);
      row[name] = found ? found.count : 0;
    });
    return row;
  });
}

export default function ConsumableSummary() {
  const t = today();
  const [from, setFrom]           = useState(addDays(t, -30));
  const [to, setTo]               = useState(t);
  const [activePeriod, setActivePeriod] = useState(1);
  const [allNames, setAllNames]   = useState([]);
  const [selectedNames, setSelectedNames] = useState([]);
  const [chartData, setChartData] = useState([]);
  const [loading, setLoading]     = useState(false);
  const [csvLoading, setCsvLoading] = useState(false);
  const [searched, setSearched]   = useState(false);
  const [searchedParams, setSearchedParams] = useState(null);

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
      const usedNames = selectedNames.length > 0 ? selectedNames : allNames;
      setChartData(buildChartData(raw, usedNames.filter(n =>
        raw.some(r => r.consumable_name === n)
      )));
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

  const displayNames = chartData.length > 0
    ? Object.keys(chartData[0]).filter(k => k !== 'date')
    : [];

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
            <button
              key={p.label}
              type="button"
              className={`btn-period${activePeriod === i ? ' active' : ''}`}
              onClick={() => applyPreset(p.days, i)}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="filter-sep" />

        <div className="filter-date-range">
          <input type="date" value={from} onChange={e => { setFrom(e.target.value); setActivePeriod(null); }} />
          <span>~</span>
          <input type="date" value={to}   onChange={e => { setTo(e.target.value);   setActivePeriod(null); }} />
        </div>

        <div className="filter-sep" />

        <MultiSelect
          options={allNames}
          selected={selectedNames}
          onChange={setSelectedNames}
          placeholder="소모품 선택"
        />

        <button
          className="btn btn-primary"
          style={{ marginLeft: 'auto' }}
          onClick={handleSearch}
          disabled={loading || !from || !to}
        >
          {loading ? '조회 중...' : '🔍 조회'}
        </button>
      </div>

      {/* 차트 */}
      <div className="chart-wrap">
        {!searched ? (
          <div className="chart-empty">기간과 소모품을 선택한 뒤 조회 버튼을 누르세요.</div>
        ) : loading ? (
          <div className="chart-empty">
            <div className="spinner" style={{ display: 'inline-block' }} />
          </div>
        ) : chartData.length === 0 ? (
          <div className="chart-empty">선택한 기간에 교체 기록이 없습니다.</div>
        ) : (
          <ResponsiveContainer width="100%" height={340}>
            <LineChart data={chartData} margin={{ top: 8, right: 24, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="date" tick={{ fontSize: 12, fill: '#64748b' }} tickLine={false} />
              <YAxis
                allowDecimals={false}
                tick={{ fontSize: 12, fill: '#64748b' }}
                tickLine={false}
                axisLine={false}
                width={32}
              />
              <Tooltip
                contentStyle={{ borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 13 }}
                formatter={(value, name) => [`${value}건`, name]}
              />
              <Legend wrapperStyle={{ fontSize: 13, paddingTop: 12 }} />
              {displayNames.map((name, i) => (
                <Line
                  key={name}
                  type="monotone"
                  dataKey={name}
                  stroke={LINE_COLORS[i % LINE_COLORS.length]}
                  strokeWidth={2}
                  dot={{ r: 4 }}
                  activeDot={{ r: 6 }}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* CSV 다운로드 */}
      {searched && !loading && (
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button
            className="btn btn-ghost"
            onClick={handleCsvDownload}
            disabled={csvLoading}
          >
            {csvLoading ? '준비 중...' : '⬇ CSV 다운로드'}
          </button>
        </div>
      )}
    </div>
  );
}
