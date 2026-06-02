import { useState, useEffect } from 'react';
import { getRepairsReport, getRepairsReportExport } from '../api';

function today() { return new Date().toISOString().slice(0, 10); }
function daysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return d.toISOString().slice(0, 10);
}

const PRESETS = [
  { label: '1주일', days: 7 },
  { label: '1달',   days: 30 },
  { label: '3달',   days: 90 },
  { label: '1년',   days: 365 },
];

export default function RepairsReport() {
  const [preset,    setPreset]    = useState('30');
  const [from,      setFrom]      = useState(daysAgo(30));
  const [to,        setTo]        = useState(today());
  const [rows,      setRows]      = useState([]);
  const [loading,   setLoading]   = useState(false);
  const [error,     setError]     = useState(null);
  const [exporting, setExporting] = useState(false);

  const applyPreset = (days) => {
    setPreset(String(days));
    setFrom(daysAgo(days));
    setTo(today());
  };

  useEffect(() => {
    if (!from || !to || from > to) return;
    setLoading(true);
    setError(null);
    getRepairsReport(from, to)
      .then(setRows)
      .catch(() => setError('데이터를 불러오지 못했습니다.'))
      .finally(() => setLoading(false));
  }, [from, to]);

  const totalVisits = new Set(rows.map(r => r.visit_id)).size;
  const totalCost   = rows.reduce((s, r) => s + (r.cost || 0), 0);

  const handleExport = async () => {
    setExporting(true);
    try {
      const res = await getRepairsReportExport(from, to);
      const blob = await res.blob();
      const url  = URL.createObjectURL(blob);
      const a    = document.createElement('a');
      a.href     = url;
      a.download = `repairs-report-${from}-${to}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">수리 상세 내역</h1>
          <p className="page-sub">기간별 수리 항목 상세 조회 및 CSV 내보내기</p>
        </div>
      </div>

      {/* 기간 프리셋 + 직접 입력 */}
      <div className="form-wrap" style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          {PRESETS.map(p => (
            <button key={p.days}
              className={`btn ${preset === String(p.days) ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => applyPreset(p.days)}>
              {p.label}
            </button>
          ))}
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginLeft: 8 }}>
            <input className="form-input" type="date" value={from} style={{ width: 140 }}
              onChange={e => { setPreset(''); setFrom(e.target.value); }} />
            <span style={{ color: 'var(--text-muted)' }}>~</span>
            <input className="form-input" type="date" value={to} style={{ width: 140 }}
              onChange={e => { setPreset(''); setTo(e.target.value); }} />
          </div>
        </div>
      </div>

      {error && <div className="alert alert-error" style={{ marginBottom: 16 }}>{error}</div>}

      {/* 수리 내역 테이블 */}
      <div className="table-wrap" style={{ marginBottom: 12 }}>
        {loading ? (
          <div className="loading"><div className="spinner" /><p>불러오는 중...</p></div>
        ) : (
          <table className="table" style={{ fontSize: 13 }}>
            <thead>
              <tr>
                <th style={{ whiteSpace: 'nowrap' }}>날짜</th>
                <th>번호판</th>
                <th>모델</th>
                <th>소유자</th>
                <th>연락처</th>
                <th style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>주행거리</th>
                <th>수리항목</th>
                <th style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>금액</th>
                <th>메모</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={9} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 28 }}>
                    해당 기간에 수리 내역이 없습니다.
                  </td>
                </tr>
              ) : rows.map(r => (
                <tr key={r.repair_id}>
                  <td style={{ whiteSpace: 'nowrap', color: 'var(--text-muted)', fontSize: 12 }}>
                    {r.visited_at?.slice(0, 10)}
                  </td>
                  <td style={{ fontWeight: 600 }}>{r.license_plate}</td>
                  <td>{r.model_name}</td>
                  <td>{r.owner_name}</td>
                  <td style={{ fontSize: 12 }}>{r.contact}</td>
                  <td style={{ textAlign: 'right', fontSize: 12 }}>
                    {r.mileage != null ? r.mileage.toLocaleString() + 'km' : '-'}
                  </td>
                  <td>{r.repair_item}</td>
                  <td style={{ textAlign: 'right', fontWeight: 600, whiteSpace: 'nowrap' }}>
                    {r.cost.toLocaleString()}원
                  </td>
                  <td style={{ color: 'var(--text-muted)', fontSize: 12, maxWidth: 180,
                    overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {r.visit_memo || ''}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* 합계 + CSV */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        {!loading && rows.length > 0 ? (
          <div style={{
            display: 'flex', gap: 24, padding: '10px 16px',
            background: '#f1f5f9', borderRadius: 10, border: '1px solid #e2e8f0', fontSize: 14,
          }}>
            <span>총 수리 건수: <strong>{totalVisits}건</strong></span>
            <span>총 금액 합계: <strong>{totalCost.toLocaleString()}원</strong></span>
          </div>
        ) : <div />}

        <button className="btn btn-ghost" onClick={handleExport}
          disabled={exporting || loading || rows.length === 0}>
          {exporting ? '내보내는 중...' : '📥 CSV 다운로드'}
        </button>
      </div>
    </div>
  );
}
