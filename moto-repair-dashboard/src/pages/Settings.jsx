import { useState, useEffect } from 'react';
import {
  getRepairItems, addRepairItem, deleteRepairItem, toggleRepairItem,
  getReservationItems, addReservationItem, deleteReservationItem, toggleReservationItem,
} from '../api';

function MasterList({ title, items, loading, error, onAdd, onToggle, onDelete, toggling, deleting }) {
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
                <th style={{ width: 100 }}>상태</th>
                <th style={{ width: 80 }}></th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 ? (
                <tr><td colSpan={3} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 20 }}>
                  항목 없음
                </td></tr>
              ) : items.map(item => (
                <tr key={item.id} style={{ opacity: item.active ? 1 : 0.55 }}>
                  <td>{item.name}</td>
                  <td>
                    <button
                      onClick={() => onToggle(item.id)}
                      disabled={toggling === item.id}
                      style={{
                        padding: '4px 12px',
                        fontSize: 12,
                        fontWeight: 600,
                        borderRadius: 20,
                        border: 'none',
                        cursor: toggling === item.id ? 'default' : 'pointer',
                        background: item.active ? '#22c55e' : '#94a3b8',
                        color: '#fff',
                        transition: 'background 0.15s',
                        minWidth: 52,
                      }}
                    >
                      {toggling === item.id ? '...' : (item.active ? 'ON' : 'OFF')}
                    </button>
                  </td>
                  <td>
                    <button className="btn btn-danger" style={{ padding: '4px 10px', fontSize: 12 }}
                      disabled={deleting === item.id}
                      onClick={() => onDelete(item.id, item.name)}>
                      {deleting === item.id ? '...' : '삭제'}
                    </button>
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
  const [togR, setTogR]       = useState(null);
  const [togRv, setTogRv]     = useState(null);
  const [delR, setDelR]       = useState(null);
  const [delRv, setDelRv]     = useState(null);

  useEffect(() => {
    getRepairItems(true)
      .then(setRepairItems).catch(() => setErrR('불러오기 실패')).finally(() => setLoadR(false));
    getReservationItems(true)
      .then(setReservationItems).catch(() => setErrRv('불러오기 실패')).finally(() => setLoadRv(false));
  }, []);

  const handleAddRepair = async (name) => { const i = await addRepairItem(name); setRepairItems(p => [...p, i]); };
  const handleAddReserv = async (name) => { const i = await addReservationItem(name); setReservationItems(p => [...p, i]); };

  const handleToggleRepair = async (id) => {
    setTogR(id);
    try {
      const updated = await toggleRepairItem(id);
      setRepairItems(p => p.map(i => i.id === id ? updated : i));
    } finally { setTogR(null); }
  };

  const handleToggleReserv = async (id) => {
    setTogRv(id);
    try {
      const updated = await toggleReservationItem(id);
      setReservationItems(p => p.map(i => i.id === id ? updated : i));
    } finally { setTogRv(null); }
  };

  const handleDelRepair = async (id, name) => {
    if (!window.confirm(
      `정말 삭제하시겠습니까?\n"${name}"을(를) 드롭다운 목록에서 완전히 제거합니다.\n(이미 기록된 과거 수리/예약 내역은 그대로 유지됩니다)`
    )) return;
    setDelR(id);
    try {
      await deleteRepairItem(id);
      setRepairItems(p => p.filter(i => i.id !== id));
    } finally { setDelR(null); }
  };

  const handleDelReserv = async (id, name) => {
    if (!window.confirm(
      `정말 삭제하시겠습니까?\n"${name}"을(를) 드롭다운 목록에서 완전히 제거합니다.\n(이미 기록된 과거 수리/예약 내역은 그대로 유지됩니다)`
    )) return;
    setDelRv(id);
    try {
      await deleteReservationItem(id);
      setReservationItems(p => p.filter(i => i.id !== id));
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
        onAdd={handleAddRepair}
        onToggle={handleToggleRepair} toggling={togR}
        onDelete={handleDelRepair}   deleting={delR}
      />

      <MasterList
        title="📋 예약항목 마스터 (고객 QR 드롭다운)"
        items={reservationItems} loading={loadRv} error={errRv}
        onAdd={handleAddReserv}
        onToggle={handleToggleReserv} toggling={togRv}
        onDelete={handleDelReserv}   deleting={delRv}
      />
    </div>
  );
}
