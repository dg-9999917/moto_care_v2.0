import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { getRequests, resolveRequest } from '../api';

function fmtDatetime(str) {
  if (!str) return '-';
  const [date, time] = str.split(' ');
  return time ? `${date} ${time.slice(0, 5)}` : date;
}

const TYPE_LABEL = {
  new_registration:  { text: '신규 등록 요청',        cls: 'badge-yellow' },
  consumable_update: { text: '소모품 업데이트 요청',   cls: 'badge-blue'   },
};

export default function Requests() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading]   = useState(true);
  const [resolving, setResolving] = useState(null);
  const navigate = useNavigate();

  const fetchRequests = useCallback(() => {
    getRequests()
      .then(setRequests)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    fetchRequests();
    const timer = setInterval(fetchRequests, 5000);
    return () => clearInterval(timer);
  }, [fetchRequests]);

  const handleResolve = async (id) => {
    setResolving(id);
    try {
      await resolveRequest(id);
      setRequests(prev => prev.filter(r => r.id !== id));
    } finally {
      setResolving(null);
    }
  };

  if (loading) return (
    <div className="loading"><div className="spinner" /><p>불러오는 중...</p></div>
  );

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">요청 목록</h1>
          <p className="page-sub">QR 스캔으로 접수된 미처리 요청 · 5초마다 자동 새로고침</p>
        </div>
        <button className="btn btn-ghost" onClick={fetchRequests}>↻ 새로고침</button>
      </div>

      {requests.length === 0 ? (
        <div className="empty">
          <p style={{ fontSize: 32, marginBottom: 12 }}>✅</p>
          <p>미처리 요청이 없습니다.</p>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th style={{ width: 60 }}>ID</th>
                <th>종류</th>
                <th>오토바이 정보</th>
                <th>메모</th>
                <th>접수 시각</th>
                <th style={{ width: 200 }}>액션</th>
              </tr>
            </thead>
            <tbody>
              {requests.map(r => {
                const typeInfo = TYPE_LABEL[r.type] || { text: r.type, cls: 'badge-gray' };
                const isNew = r.type === 'new_registration';
                return (
                  <tr key={r.id}>
                    <td><span className="id-badge">#{r.id}</span></td>
                    <td>
                      <span className={`badge ${typeInfo.cls}`}>{typeInfo.text}</span>
                    </td>
                    <td>
                      {r.license_plate ? (
                        <div>
                          <strong style={{ fontFamily: 'monospace', fontSize: 13 }}>{r.license_plate}</strong>
                          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                            {r.model_name} · {r.owner_name}
                          </div>
                        </div>
                      ) : (
                        <span style={{ color: 'var(--text-light)', fontSize: 13 }}>미등록</span>
                      )}
                    </td>
                    <td style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                      {r.note || '-'}
                    </td>
                    <td style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                      {fmtDatetime(r.created_at)}
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          className="btn btn-ghost"
                          style={{ padding: '5px 10px', fontSize: 12 }}
                          onClick={() => navigate(isNew ? '/motorcycles/register' : '/consumables/manage')}
                        >
                          {isNew ? '➕ 등록 페이지' : '🔧 소모품 관리'}
                        </button>
                        <button
                          className="btn btn-primary"
                          style={{ padding: '5px 10px', fontSize: 12 }}
                          disabled={resolving === r.id}
                          onClick={() => handleResolve(r.id)}
                        >
                          {resolving === r.id ? '처리 중...' : '✓ 처리완료'}
                        </button>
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
