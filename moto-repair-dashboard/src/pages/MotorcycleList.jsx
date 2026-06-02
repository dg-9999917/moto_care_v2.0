import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getMotorcycles, deleteMotorcycle } from '../api';
import { fmtPhone } from '../utils/format';

function ConfirmDialog({ target, onConfirm, onCancel, deleting }) {
  return (
    <div className="dialog-overlay" onClick={onCancel}>
      <div className="dialog" onClick={e => e.stopPropagation()}>
        <div className="dialog-icon">🗑️</div>
        <div className="dialog-title">오토바이를 삭제하시겠습니까?</div>
        <div className="dialog-body">
          <strong>{target.license_plate}</strong> ({target.model_name})<br />
          방문 이력, 수리 내역, 소모품 기록이 모두 함께 삭제됩니다.<br />
          이 작업은 되돌릴 수 없습니다.
        </div>
        <div className="dialog-actions">
          <button className="btn btn-ghost" onClick={onCancel} disabled={deleting}>
            취소
          </button>
          <button className="btn btn-danger" onClick={onConfirm} disabled={deleting}>
            {deleting ? '삭제 중...' : '삭제'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function MotorcycleList() {
  const [allList, setAllList]   = useState([]);
  const [q, setQ]               = useState('');
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState(null);
  const [confirm, setConfirm]   = useState(null);
  const [deleting, setDeleting] = useState(false);
  const navigate = useNavigate();

  const list = q.trim()
    ? allList.filter(m =>
        [m.license_plate, m.model_name, m.owner_name, m.contact]
          .some(v => v && v.toLowerCase().includes(q.toLowerCase()))
      )
    : allList;

  useEffect(() => {
    getMotorcycles()
      .then(setAllList)
      .catch(() => setError('데이터를 불러오지 못했습니다. 백엔드 서버를 확인해 주세요.'))
      .finally(() => setLoading(false));
  }, []);

  const handleDeleteClick = (e, m) => {
    e.stopPropagation();
    setConfirm({ id: m.id, license_plate: m.license_plate, model_name: m.model_name });
  };

  const handleDeleteConfirm = async () => {
    setDeleting(true);
    try {
      await deleteMotorcycle(confirm.id);
      setList(prev => prev.filter(m => m.id !== confirm.id));
      setConfirm(null);
    } catch {
      setError('삭제에 실패했습니다.');
      setConfirm(null);
    } finally {
      setDeleting(false);
    }
  };

  if (loading) return (
    <div className="loading"><div className="spinner" /><p>불러오는 중...</p></div>
  );

  if (error) return <div className="alert alert-error">{error}</div>;

  return (
    <div>
      {confirm && (
        <ConfirmDialog
          target={confirm}
          onConfirm={handleDeleteConfirm}
          onCancel={() => setConfirm(null)}
          deleting={deleting}
        />
      )}

      <div className="page-header">
        <div>
          <h1 className="page-title">오토바이 목록</h1>
          <p className="page-sub">총 {allList.length}대 등록됨</p>
        </div>
        <button className="btn btn-primary" onClick={() => navigate('/motorcycles/register')}>
          + 오토바이 등록
        </button>
      </div>

      <div style={{ marginBottom: 16 }}>
        <input
          className="form-input"
          style={{ maxWidth: 320 }}
          placeholder="번호판 · 모델 · 소유자 검색..."
          value={q}
          onChange={e => setQ(e.target.value)}
        />
      </div>

      <div className="stats-row">
        <div className="stat-card">
          <div className="stat-value">{list.length}</div>
          <div className="stat-label">등록된 오토바이</div>
        </div>
        <div className="stat-card">
          <div className="stat-value" style={{ color: '#2563eb' }}>
            {new Set(list.map(m => m.model_name.split(' ')[0])).size}
          </div>
          <div className="stat-label">브랜드 수</div>
        </div>
        <div className="stat-card">
          <div className="stat-value" style={{ color: '#16a34a' }}>
            {list.length > 0 ? list[0].created_at.slice(0, 10) : '-'}
          </div>
          <div className="stat-label">최근 등록일</div>
        </div>
      </div>

      {list.length === 0 ? (
        <div className="empty">
          <p style={{ fontSize: 32, marginBottom: 12 }}>🏍</p>
          <p>등록된 오토바이가 없습니다.</p>
          <button
            className="btn btn-primary"
            style={{ marginTop: 16 }}
            onClick={() => navigate('/motorcycles/register')}
          >
            첫 번째 오토바이 등록하기
          </button>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th style={{ width: 60 }}>ID</th>
                <th>번호판</th>
                <th>모델명</th>
                <th>소유자</th>
                <th>연락처</th>
                <th>등록일</th>
                <th style={{ width: 120 }}></th>
              </tr>
            </thead>
            <tbody>
              {list.map(m => (
                <tr
                  key={m.id}
                  className="row-link"
                  onClick={() => navigate(`/motorcycles/${m.id}`)}
                >
                  <td><span className="id-badge">#{m.id}</span></td>
                  <td>
                    <strong style={{ fontFamily: 'monospace', fontSize: 13 }}>
                      {m.license_plate}
                    </strong>
                  </td>
                  <td>{m.model_name}</td>
                  <td>{m.owner_name}</td>
                  <td style={{ color: '#64748b' }}>{fmtPhone(m.contact)}</td>
                  <td style={{ color: '#94a3b8', fontSize: 13 }}>
                    {m.created_at.slice(0, 10)}
                  </td>
                  <td onClick={e => e.stopPropagation()}>
                    <button
                      className="btn btn-danger"
                      style={{ padding: '5px 10px', fontSize: 12 }}
                      onClick={e => handleDeleteClick(e, m)}
                    >
                      삭제
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
