import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { getReservations, updateReservationStatus } from '../api';

function fmtDatetime(str) {
  if (!str) return '-';
  const [date, time] = str.split(' ');
  return time ? `${date} ${time.slice(0, 5)}` : date;
}

const TABS = [
  { value: 'in_progress', label: '수리중' },
  { value: 'completed',   label: '완료'   },
];

export default function RepairStatus() {
  const location = useLocation();
  const [tab, setTab]         = useState(location.state?.tab || 'in_progress');
  const [list, setList]       = useState([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(null);
  const navigate = useNavigate();

  const fetchList = useCallback(() => {
    getReservations(tab)
      .then(data => { setList(data); setLoading(false); })
      .catch(() => setLoading(false));
  }, [tab]);

  useEffect(() => {
    setLoading(true);
    fetchList();
    const timer = setInterval(fetchList, 5000);
    return () => clearInterval(timer);
  }, [fetchList]);

  const handleComplete = async (id) => {
    setUpdating(id);
    try {
      await updateReservationStatus(id, 'completed');
      setList(prev => prev.filter(r => r.id !== id));
    } finally {
      setUpdating(null);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">수리 현황</h1>
          <p className="page-sub">진행 중이거나 완료된 수리 목록 · 5초마다 자동 새로고침</p>
        </div>
        <button className="btn btn-ghost" onClick={fetchList}>↻ 새로고침</button>
      </div>

      {/* 탭 */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
        {TABS.map(t => (
          <button
            key={t.value}
            className={`btn ${tab === t.value ? 'btn-primary' : 'btn-ghost'}`}
            style={{ fontSize: 13, padding: '6px 16px' }}
            onClick={() => setTab(t.value)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="loading"><div className="spinner" /><p>불러오는 중...</p></div>
      ) : list.length === 0 ? (
        <div className="empty">
          <p style={{ fontSize: 32, marginBottom: 12 }}>🔧</p>
          <p>{tab === 'in_progress' ? '수리 중인 차량이 없습니다.' : '완료된 수리가 없습니다.'}</p>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th style={{ width: 60 }}>ID</th>
                <th>차량</th>
                <th>항목</th>
                <th>{tab === 'in_progress' ? '시작 시각' : '완료 시각'}</th>
                <th style={{ width: 220 }}>액션</th>
              </tr>
            </thead>
            <tbody>
              {list.map(r => {
                const busy = updating === r.id;
                return (
                  <tr key={r.id}>
                    <td><span className="id-badge">#{r.id}</span></td>
                    <td>
                      <strong
                        style={{ fontFamily: 'monospace', fontSize: 13, cursor: 'pointer', color: '#2563eb' }}
                        onClick={() => navigate(`/motorcycles/${r.motorcycle_id}`)}>
                        {r.license_plate}
                      </strong>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                        {r.model_name} · {r.owner_name}
                      </div>
                    </td>
                    <td><strong>{r.item}</strong></td>
                    <td style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                      {tab === 'in_progress'
                        ? fmtDatetime(r.started_at)
                        : fmtDatetime(r.completed_at)}
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                        {tab === 'in_progress' && <>
                          <button
                            className="btn btn-ghost"
                            style={{ padding: '5px 10px', fontSize: 12, color: '#2563eb' }}
                            disabled={busy}
                            onClick={() => navigate(`/repairs/start/${r.motorcycle_id}?reservation_id=${r.id}`)}>
                            🔧 수리 입력
                          </button>
                          <button
                            className="btn btn-primary"
                            style={{ padding: '5px 10px', fontSize: 12, background: '#16a34a' }}
                            disabled={busy}
                            onClick={() => handleComplete(r.id)}>
                            ✅ 수리 완료
                          </button>
                        </>}

                        {tab === 'completed' && r.visit_id && (
                          <button
                            className="btn btn-ghost"
                            style={{ padding: '5px 10px', fontSize: 12, color: '#2563eb' }}
                            disabled={busy}
                            onClick={() => navigate(`/repairs/start/${r.motorcycle_id}?extra=1`)}>
                            ✏️ 추가 수리
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
