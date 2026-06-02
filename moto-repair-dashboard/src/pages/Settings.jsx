import { useState, useEffect } from 'react';
import {
  getRepairItems, addRepairItem, deleteRepairItem,
  getReservationItems, addReservationItem, deleteReservationItem,
} from '../api';

function MasterList({ title, items, loading, error, onAdd, onDelete, deleting }) {
  const [newName, setNewName] = useState('');
  const [adding, setAdding]   = useState(false);
  const [addErr, setAddErr]   = useState(null);

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setAdding(true);
    setAddErr(null);
    try {
      await onAdd(newName.trim());
      setNewName('');
    } catch (err) {
      setAddErr(err?.error || '추가에 실패했습니다.');
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="form-wrap" style={{ marginBottom: 24 }}>
      <h3 style={{ fontWeight: 700, marginBottom: 16 }}>{title}</h3>

      {error  && <div className="alert alert-error"  style={{ marginBottom: 12 }}>{error}</div>}
      {addErr && <div className="alert alert-error"  style={{ marginBottom: 12 }}>{addErr}</div>}

      {loading ? (
        <div className="loading"><div className="spinner" /></div>
      ) : (
        <div className="table-wrap" style={{ marginBottom: 16 }}>
          <table className="table">
            <thead>
              <tr>
                <th>항목명</th>
                <th style={{ width: 80 }}>상태</th>
                <th style={{ width: 80 }}></th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 ? (
                <tr><td colSpan={3} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 20 }}>
                  항목 없음
                </td></tr>
              ) : items.map(item => (
                <tr key={item.id} style={{ opacity: item.active ? 1 : 0.45 }}>
                  <td>{item.name}</td>
                  <td>
                    <span className={`badge ${item.active ? 'badge-green' : 'badge-gray'}`}>
                      {item.active ? '활성' : '비활성'}
                    </span>
                  </td>
                  <td>
                    {item.active ? (
                      <button className="btn btn-danger" style={{ padding: '4px 10px', fontSize: 12 }}
                        disabled={deleting === item.id}
                        onClick={() => onDelete(item.id)}>
                        {deleting === item.id ? '...' : '삭제'}
                      </button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <form onSubmit={handleAdd} style={{ display: 'flex', gap: 8 }}>
        <input className="form-input" value={newName} onChange={e => setNewName(e.target.value)}
          placeholder="새 항목명 입력" style={{ flex: 1 }} disabled={adding} />
        <button type="submit" className="btn btn-primary" disabled={adding || !newName.trim()}>
          {adding ? '추가 중...' : '+ 추가'}
        </button>
      </form>
    </div>
  );
}

export default function Settings() {
  const [repairItems, setRepairItems]         = useState([]);
  const [reservationItems, setReservationItems] = useState([]);
  const [loadR, setLoadR]     = useState(true);
  const [loadRv, setLoadRv]   = useState(true);
  const [errR, setErrR]       = useState(null);
  const [errRv, setErrRv]     = useState(null);
  const [delR, setDelR]       = useState(null);
  const [delRv, setDelRv]     = useState(null);

  useEffect(() => {
    getRepairItems(true)
      .then(setRepairItems).catch(() => setErrR('불러오기 실패')).finally(() => setLoadR(false));
    getReservationItems(true)
      .then(setReservationItems).catch(() => setErrRv('불러오기 실패')).finally(() => setLoadRv(false));
  }, []);

  const handleAddRepair    = async (name) => { const i = await addRepairItem(name); setRepairItems(p => [...p, i]); };
  const handleAddReserv    = async (name) => { const i = await addReservationItem(name); setReservationItems(p => [...p, i]); };

  const handleDelRepair = async (id) => {
    setDelR(id);
    try {
      await deleteRepairItem(id);
      setRepairItems(p => p.map(i => i.id === id ? { ...i, active: 0 } : i));
    } finally { setDelR(null); }
  };

  const handleDelReserv = async (id) => {
    setDelRv(id);
    try {
      await deleteReservationItem(id);
      setReservationItems(p => p.map(i => i.id === id ? { ...i, active: 0 } : i));
    } finally { setDelRv(null); }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">시스템 설정</h1>
          <p className="page-sub">수리 항목 · 예약 항목 마스터 관리</p>
        </div>
      </div>

      <MasterList
        title="🔧 수리항목 마스터 (직원 드롭다운)"
        items={repairItems} loading={loadR} error={errR}
        onAdd={handleAddRepair} onDelete={handleDelRepair} deleting={delR}
      />

      <MasterList
        title="📋 예약항목 마스터 (고객 QR 드롭다운)"
        items={reservationItems} loading={loadRv} error={errRv}
        onAdd={handleAddReserv} onDelete={handleDelReserv} deleting={delRv}
      />
    </div>
  );
}
