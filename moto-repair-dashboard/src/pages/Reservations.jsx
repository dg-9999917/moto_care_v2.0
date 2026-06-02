import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { getReservations, updateReservationStatus } from '../api';

const STATUS_LABELS = {
  requested:   { text: '요청',   cls: 'badge-yellow' },
  in_progress: { text: '수리중', cls: 'badge-blue'   },
  completed:   { text: '완료',   cls: 'badge-green'  },
  cancelled:   { text: '취소',   cls: 'badge-gray'   },
};

const FILTERS = [
  { value: '',            label: '전체' },
  { value: 'requested',   label: '요청' },
  { value: 'in_progress', label: '수리중' },
  { value: 'completed',   label: '완료' },
  { value: 'cancelled',   label: '취소' },
];

function fmtDatetime(str) {
  if (!str) return '-';
  const [date, time] = str.split(' ');
  return time ? `${date} ${time.slice(0, 5)}` : date;
}

export default function Reservations() {
  const location = useLocation();
  const [list, setList]         = useState([]);
  const [filter, setFilter]     = useState(location.state?.filter || 'requested');
  const [loading, setLoading]   = useState(true);
  const [updating, setUpdating] = useState(null);
  const navigate = useNavigate();

  const fetchList = useCallback(() => {
    getReservations(filter)
      .then(data => { setList(data); setLoading(false); })
      .catch(() => setLoading(false));
  }, [filter]);

  useEffect(() => {
    setLoading(true);
    fetchList();
    const timer = setInterval(fetchList, 5000);
    return () => clearInterval(timer);
  }, [fetchList]);

  // 단순 상태 변경 (취소, 수리 완료 등)
  const handleStatus = async (id, status) => {
    setUpdating(id);
    try {
      const updated = await updateReservationStatus(id, status);
      setList(prev =>
        filter && updated.status !== filter
          ? prev.filter(r => r.id !== id)
          : prev.map(r => r.id === id ? { ...r, ...updated } : r)
      );
    } finally {
      setUpdating(null);
    }
  };

  // 수리 시작: in_progress 로 전환 후 수리 입력 화면으로 이동
  const handleStartRepair = async (r) => {
    setUpdating(r.id);
    try {
      await updateReservationStatus(r.id, 'in_progress');
    } catch (_) {
      // 전환 실패해도 화면 이동은 허용
    } finally {
      setUpdating(null);
    }
    navigate(`/repairs/start/${r.motorcycle_id}?reservation_id=${r.id}`);
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">예약 요청</h1>
          <p className="page-sub">QR 스캔으로 접수된 예약 · 5초마다 자동 새로고침</p>
        </div>
        <button className="btn btn-ghost" onClick={fetchList}>↻ 새로고침</button>
      </div>

      {/* 필터 탭 */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 20, flexWrap: 'wrap' }}>
        {FILTERS.map(opt => (
          <button key={opt.value}
            className={`btn ${filter === opt.value ? 'btn-primary' : 'btn-ghost'}`}
            style={{ fontSize: 13, padding: '6px 16px' }}
            onClick={() => setFilter(opt.value)}>
            {opt.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="loading"><div className="spinner" /><p>불러오는 중...</p></div>
      ) : list.length === 0 ? (
        <div className="empty">
          <p style={{ fontSize: 32, marginBottom: 12 }}>📋</p>
          <p>해당 상태의 예약이 없습니다.</p>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th style={{ width: 60 }}>ID</th>
                <th>차량</th>
                <th>예약 항목</th>
                <th>요청 시각</th>
                <th>시작 / 완료</th>
                <th style={{ width: 80 }}>상태</th>
                <th style={{ width: 220 }}>액션</th>
              </tr>
            </thead>
            <tbody>
              {list.map(r => {
                const si = STATUS_LABELS[r.status] || { text: r.status, cls: 'badge-gray' };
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
                      {fmtDatetime(r.created_at)}
                    </td>
                    <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      {r.started_at && (
                        <div>▶ {fmtDatetime(r.started_at)}</div>
                      )}
                      {r.completed_at && (
                        <div style={{ color: '#16a34a' }}>✓ {fmtDatetime(r.completed_at)}</div>
                      )}
                      {!r.started_at && !r.completed_at && '-'}
                    </td>
                    <td><span className={`badge ${si.cls}`}>{si.text}</span></td>
                    <td>
                      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                        {/* requested: [수리 시작] [취소] */}
                        {r.status === 'requested' && <>
                          <button className="btn btn-primary"
                            style={{ padding: '5px 10px', fontSize: 12 }}
                            disabled={busy}
                            onClick={() => handleStartRepair(r)}>
                            🔧 수리 시작
                          </button>
                          <button className="btn btn-ghost"
                            style={{ padding: '5px 8px', fontSize: 12, color: '#dc2626' }}
                            disabled={busy}
                            onClick={() => handleStatus(r.id, 'cancelled')}>
                            취소
                          </button>
                        </>}

                        {/* in_progress: [수리 완료] [취소] */}
                        {r.status === 'in_progress' && <>
                          <button className="btn btn-primary"
                            style={{ padding: '5px 10px', fontSize: 12, background: '#16a34a' }}
                            disabled={busy}
                            onClick={() => handleStatus(r.id, 'completed')}>
                            ✅ 수리 완료
                          </button>
                          <button className="btn btn-ghost"
                            style={{ padding: '5px 8px', fontSize: 12, color: '#dc2626' }}
                            disabled={busy}
                            onClick={() => handleStatus(r.id, 'cancelled')}>
                            취소
                          </button>
                        </>}

                        {/* completed + visit_id 있음: [추가 수리] */}
                        {r.status === 'completed' && r.visit_id && (
                          <button className="btn btn-ghost"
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
