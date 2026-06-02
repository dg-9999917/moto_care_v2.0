import { useState, useEffect } from 'react';
import { getMotorcycles, getConsumablesByMoto, addConsumable, deleteConsumable } from '../api';
import QrModal from '../components/QrModal';

const km = (n) => n != null ? n.toLocaleString('ko-KR') + ' km' : '-';

const today = () => new Date().toISOString().slice(0, 10);

function ConfirmDialog({ message, onConfirm, onCancel, deleting }) {
  return (
    <div className="dialog-overlay" onClick={onCancel}>
      <div className="dialog" onClick={e => e.stopPropagation()}>
        <div className="dialog-icon">🗑️</div>
        <div className="dialog-title">삭제하시겠습니까?</div>
        <div className="dialog-body">{message}</div>
        <div className="dialog-actions">
          <button className="btn btn-ghost" onClick={onCancel} disabled={deleting}>취소</button>
          <button className="btn btn-danger" onClick={onConfirm} disabled={deleting}>
            {deleting ? '삭제 중...' : '삭제'}
          </button>
        </div>
      </div>
    </div>
  );
}

const INITIAL_FORM = {
  consumable_name: '',
  replaced_at: today(),
  mileage_at_replacement: '',
  memo: '',
};

export default function ConsumableManage() {
  const [motos, setMotos]         = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [records, setRecords]     = useState([]);
  const [loadingMoto, setLoadingMoto] = useState(true);
  const [loadingRec, setLoadingRec]   = useState(false);
  const [form, setForm]           = useState(INITIAL_FORM);
  const [saving, setSaving]       = useState(false);
  const [formError, setFormError] = useState(null);
  const [confirm, setConfirm]     = useState(null);
  const [deleting, setDeleting]   = useState(false);
  const [showQr, setShowQr]       = useState(false);

  useEffect(() => {
    getMotorcycles()
      .then(list => {
        setMotos(list);
        if (list.length > 0) setSelectedId(list[0].id);
      })
      .finally(() => setLoadingMoto(false));
  }, []);

  useEffect(() => {
    if (selectedId == null) return;
    setLoadingRec(true);
    getConsumablesByMoto(selectedId)
      .then(setRecords)
      .finally(() => setLoadingRec(false));
  }, [selectedId]);

  const selectedMoto = motos.find(m => m.id === selectedId);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError(null);
    if (!form.consumable_name.trim()) return setFormError('소모품명을 입력해 주세요.');
    if (!form.replaced_at) return setFormError('교체일을 입력해 주세요.');
    if (form.mileage_at_replacement === '') return setFormError('교체 주행거리를 입력해 주세요.');
    setSaving(true);
    try {
      const rec = await addConsumable({
        motorcycle_id: selectedId,
        consumable_name: form.consumable_name.trim(),
        replaced_at: form.replaced_at,
        mileage_at_replacement: Number(form.mileage_at_replacement),
        memo: form.memo.trim() || undefined,
      });
      setRecords(prev => [rec, ...prev]);
      setForm(INITIAL_FORM);
    } catch (err) {
      setFormError(err?.error || '저장에 실패했습니다.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteConfirm = async () => {
    setDeleting(true);
    try {
      await deleteConsumable(confirm.id);
      setRecords(prev => prev.filter(r => r.id !== confirm.id));
      setConfirm(null);
    } catch {
      setConfirm(null);
    } finally {
      setDeleting(false);
    }
  };

  if (loadingMoto) return (
    <div className="loading"><div className="spinner" /><p>불러오는 중...</p></div>
  );

  return (
    <div>
      {confirm && (
        <ConfirmDialog
          message={<><strong>{confirm.consumable_name}</strong> 기록을 삭제합니다. 이 작업은 되돌릴 수 없습니다.</>}
          onConfirm={handleDeleteConfirm}
          onCancel={() => setConfirm(null)}
          deleting={deleting}
        />
      )}
      {showQr && selectedMoto && (
        <QrModal
          motorcycleId={selectedMoto.id}
          licensePlate={selectedMoto.license_plate}
          modelName={selectedMoto.model_name}
          onClose={() => setShowQr(false)}
        />
      )}

      <div className="page-header">
        <div>
          <h1 className="page-title">소모품 관리</h1>
          <p className="page-sub">소모품 교체 이력 등록 및 관리</p>
        </div>
      </div>

      {motos.length === 0 ? (
        <div className="empty">
          <p style={{ fontSize: 32, marginBottom: 12 }}>🏍</p>
          <p>등록된 오토바이가 없습니다.</p>
        </div>
      ) : (
        <div className="manage-layout">
          {/* 오토바이 선택 패널 */}
          <div className="moto-select-panel">
            <div className="moto-select-panel-header">오토바이 선택</div>
            {motos.map(m => (
              <div
                key={m.id}
                className={`moto-select-item${selectedId === m.id ? ' selected' : ''}`}
                onClick={() => setSelectedId(m.id)}
              >
                <div className="moto-select-plate">{m.license_plate}</div>
                <div className="moto-select-model">{m.model_name}</div>
              </div>
            ))}
          </div>

          {/* 오른쪽 패널 */}
          <div>
            {selectedMoto && (
              <div className="card" style={{ marginBottom: 20 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 16 }}>{selectedMoto.license_plate}</div>
                    <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                      {selectedMoto.model_name} · {selectedMoto.owner_name}
                    </div>
                  </div>
                  <button
                    className="btn btn-ghost"
                    style={{ fontSize: 13 }}
                    onClick={() => setShowQr(true)}
                  >
                    📱 QR 코드 보기
                  </button>
                </div>
              </div>
            )}

            {/* 등록 폼 */}
            <div className="card" style={{ marginBottom: 20 }}>
              <div className="card-title">소모품 교체 등록</div>
              <form onSubmit={handleSubmit}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 16px' }}>
                  <div className="form-group">
                    <label className="form-label">소모품명 <span className="required">*</span></label>
                    <input
                      className="form-input"
                      placeholder="예: 엔진오일, 타이어"
                      value={form.consumable_name}
                      onChange={e => setForm(f => ({ ...f, consumable_name: e.target.value }))}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">교체일 <span className="required">*</span></label>
                    <input
                      type="date"
                      className="form-input"
                      value={form.replaced_at}
                      onChange={e => setForm(f => ({ ...f, replaced_at: e.target.value }))}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">교체 주행거리 (km) <span className="required">*</span></label>
                    <input
                      type="number"
                      className="form-input"
                      placeholder="예: 15000"
                      min="0"
                      value={form.mileage_at_replacement}
                      onChange={e => setForm(f => ({ ...f, mileage_at_replacement: e.target.value }))}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">메모</label>
                    <input
                      className="form-input"
                      placeholder="선택 입력"
                      value={form.memo}
                      onChange={e => setForm(f => ({ ...f, memo: e.target.value }))}
                    />
                  </div>
                </div>
                {formError && <div className="alert alert-error" style={{ marginBottom: 12 }}>{formError}</div>}
                <div className="form-actions">
                  <button type="submit" className="btn btn-primary" disabled={saving}>
                    {saving ? '저장 중...' : '+ 교체 등록'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => { setForm(INITIAL_FORM); setFormError(null); }}
                  >
                    초기화
                  </button>
                </div>
              </form>
            </div>

            {/* 이력 테이블 */}
            <div className="card-title" style={{ marginBottom: 12 }}>
              교체 이력
              <span className="badge badge-gray" style={{ marginLeft: 8, fontWeight: 500 }}>
                {records.length}건
              </span>
            </div>

            {loadingRec ? (
              <div className="loading" style={{ padding: '32px' }}>
                <div className="spinner" /><p>불러오는 중...</p>
              </div>
            ) : records.length === 0 ? (
              <div className="empty" style={{ padding: '32px' }}>교체 기록이 없습니다.</div>
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>소모품</th>
                      <th>교체일</th>
                      <th>교체 주행거리</th>
                      <th>메모</th>
                      <th style={{ width: 60 }}></th>
                    </tr>
                  </thead>
                  <tbody>
                    {records.map(r => (
                      <tr key={r.id}>
                        <td><strong>{r.consumable_name}</strong></td>
                        <td>{r.replaced_at}</td>
                        <td>{km(r.mileage_at_replacement)}</td>
                        <td style={{ color: 'var(--text-muted)', fontStyle: r.memo ? 'normal' : 'italic' }}>
                          {r.memo || '-'}
                        </td>
                        <td>
                          <button
                            className="btn btn-danger"
                            style={{ padding: '4px 8px', fontSize: 12 }}
                            onClick={() => setConfirm(r)}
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
        </div>
      )}
    </div>
  );
}
