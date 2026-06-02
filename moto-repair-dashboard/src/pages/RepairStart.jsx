import { useState, useEffect } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import { getMotorcycle, getRepairItems, getVisitsByMotorcycle, createVisitFull } from '../api';
import { fmtNum, onNumChange, parseNum } from '../utils/format';

const todayStr = () => new Date().toISOString().slice(0, 10);

export default function RepairStart() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const reservationId = searchParams.get('reservation_id') ? Number(searchParams.get('reservation_id')) : null;
  const isExtra = searchParams.get('extra') === '1';
  const navigate = useNavigate();

  const [moto, setMoto]               = useState(null);
  const [repairItems, setRepairItems] = useState([]);
  const [mileage, setMileage]         = useState('');
  const [memo, setMemo]               = useState('');
  const [repairs, setRepairs]         = useState([{ repair_item: '', cost: '' }]);
  const [consumables, setConsumables] = useState([]);
  const [loading, setLoading]         = useState(true);
  const [saving, setSaving]           = useState(false);
  const [error, setError]             = useState(null);

  useEffect(() => {
    const fetches = [getMotorcycle(id), getRepairItems()];
    if (isExtra) fetches.push(getVisitsByMotorcycle(id));

    Promise.all(fetches)
      .then(([m, items, visits]) => {
        setMoto(m);
        setRepairItems(items);
        if (isExtra) {
          const lastVisit = visits?.[0];
          if (lastVisit?.mileage != null) setMileage(fmtNum(lastVisit.mileage));
          setMemo('추가 수리');
        }
      })
      .catch(() => setError('데이터를 불러오지 못했습니다.'))
      .finally(() => setLoading(false));
  }, [id]);

  const addRepair    = () => setRepairs(r => [...r, { repair_item: '', cost: '' }]);
  const removeRepair = (i) => setRepairs(r => r.filter((_, j) => j !== i));
  const updateRepair = (i, key, val) =>
    setRepairs(r => r.map((item, j) =>
      j === i ? { ...item, [key]: key === 'cost' ? onNumChange(val) : val } : item
    ));

  const addConsumable = () =>
    setConsumables(c => [...c, { consumable_name: '', replaced_at: todayStr(), mileage_at_replacement: '', memo: '' }]);
  const removeConsumable = (i) => setConsumables(c => c.filter((_, j) => j !== i));
  const updateConsumable = (i, key, val) =>
    setConsumables(c => c.map((item, j) =>
      j === i ? { ...item, [key]: key === 'mileage_at_replacement' ? onNumChange(val) : val } : item
    ));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError(null);

    const validRepairs = repairs.filter(r => r.repair_item && r.cost !== '');
    const validConsumables = consumables.filter(
      c => c.consumable_name && c.replaced_at && c.mileage_at_replacement !== ''
    );

    try {
      await createVisitFull({
        motorcycle_id: Number(id),
        mileage:       parseNum(mileage),
        memo:          memo || undefined,
        reservation_id: reservationId,
        repairs: validRepairs.map(r => ({
          repair_item: r.repair_item,
          cost: parseNum(r.cost) ?? 0,
        })),
        consumables: validConsumables.map(c => ({
          consumable_name:        c.consumable_name,
          replaced_at:            c.replaced_at,
          mileage_at_replacement: parseNum(c.mileage_at_replacement) ?? 0,
          memo:                   c.memo || null,
        })),
      });
      if (reservationId) {
        navigate('/reservations', { state: { filter: 'in_progress' } });
      } else {
        navigate('/motorcycles');
      }
    } catch (err) {
      setError(err?.error || '저장에 실패했습니다.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="loading"><div className="spinner" /><p>불러오는 중...</p></div>;
  if (error && !moto) return <div className="alert alert-error">{error}</div>;

  return (
    <div>
      <button className="btn btn-ghost" style={{ marginBottom: 20 }}
        onClick={() => navigate(`/motorcycles/${id}`)}>
        ← 상세로 돌아가기
      </button>

      <div className="page-header">
        <div>
          <h1 className="page-title">{isExtra ? '추가 수리 입력' : '수리 시작'}</h1>
          {moto && <p className="page-sub">{moto.license_plate} · {moto.model_name} · {moto.owner_name}</p>}
          {reservationId && (
            <p className="page-sub" style={{ color: '#2563eb', fontWeight: 600 }}>
              예약 #{reservationId} 연결됨
            </p>
          )}
        </div>
      </div>

      {isExtra && (
        <div style={{
          background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 10,
          padding: '12px 16px', marginBottom: 20, fontSize: 14, color: '#92400e', lineHeight: 1.6,
        }}>
          ✏️ <strong>추가 수리 입력</strong> — 이전 방문에서 빠뜨린 항목을 <strong>새 방문</strong>으로 추가 기록합니다.
          {moto && <> 차량: <strong>{moto.license_plate}</strong> ({moto.owner_name})</>}
          <div style={{ marginTop: 4, fontSize: 13, color: '#a16207' }}>
            기존 수리 내역은 변경되지 않으며, 저장하면 이 차량에 새 방문 이력이 추가됩니다.
          </div>
        </div>
      )}

      {error && <div className="alert alert-error" style={{ marginBottom: 16 }}>{error}</div>}

      <form onSubmit={handleSubmit}>
        {/* 방문 정보 */}
        <div className="form-wrap" style={{ marginBottom: 20 }}>
          <h3 style={{ fontWeight: 700, marginBottom: 16 }}>방문 정보</h3>
          <div className="form-group">
            <label className="form-label">주행거리 (km)</label>
            <input className="form-input" type="text" inputMode="numeric" value={mileage}
              onChange={e => setMileage(onNumChange(e.target.value))}
              placeholder="예: 15,000" />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">메모</label>
            <textarea className="form-input" value={memo} onChange={e => setMemo(e.target.value)}
              placeholder="방문 메모 (선택)" rows={2} />
          </div>
        </div>

        {/* 수리 항목 */}
        <div className="form-wrap" style={{ marginBottom: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <h3 style={{ fontWeight: 700 }}>🔧 수리 항목</h3>
            <button type="button" className="btn btn-ghost" style={{ fontSize: 13 }} onClick={addRepair}>
              + 항목 추가
            </button>
          </div>
          {repairs.map((r, i) => (
            <div key={i} style={{ display: 'flex', gap: 8, marginBottom: 10, alignItems: 'center' }}>
              <select className="form-input" style={{ flex: 2 }} value={r.repair_item}
                onChange={e => updateRepair(i, 'repair_item', e.target.value)}>
                <option value="">항목 선택</option>
                {repairItems.map(item => (
                  <option key={item.id} value={item.name}>{item.name}</option>
                ))}
              </select>
              <input className="form-input" style={{ flex: 1 }} type="text" inputMode="numeric"
                value={r.cost} onChange={e => updateRepair(i, 'cost', e.target.value)}
                placeholder="비용 (원)" />
              <button type="button" className="btn btn-danger"
                style={{ padding: '8px 12px', flexShrink: 0 }}
                onClick={() => removeRepair(i)} disabled={repairs.length === 1}>✕</button>
            </div>
          ))}
        </div>

        {/* 소모품 */}
        <div className="form-wrap" style={{ marginBottom: 20 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <h3 style={{ fontWeight: 700 }}>🔩 소모품 교체</h3>
            <button type="button" className="btn btn-ghost" style={{ fontSize: 13 }} onClick={addConsumable}>
              + 항목 추가
            </button>
          </div>
          {consumables.length === 0 && (
            <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>소모품 교체 항목 없음</p>
          )}
          {consumables.map((c, i) => (
            <div key={i} style={{
              background: '#f8fafc', border: '1px solid #e2e8f0',
              borderRadius: 10, padding: '12px 14px', marginBottom: 10,
            }}>
              <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
                <input className="form-input" style={{ flex: 1 }} value={c.consumable_name}
                  onChange={e => updateConsumable(i, 'consumable_name', e.target.value)}
                  placeholder="소모품명 (예: 엔진오일)" />
                <button type="button" className="btn btn-danger"
                  style={{ padding: '8px 12px', flexShrink: 0 }}
                  onClick={() => removeConsumable(i)}>✕</button>
              </div>
              <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
                <input className="form-input" style={{ flex: 1 }} type="date"
                  value={c.replaced_at}
                  onChange={e => updateConsumable(i, 'replaced_at', e.target.value)} />
                <input className="form-input" style={{ flex: 1 }} type="text" inputMode="numeric"
                  value={c.mileage_at_replacement}
                  onChange={e => updateConsumable(i, 'mileage_at_replacement', e.target.value)}
                  placeholder="교체 주행거리 (km)" />
              </div>
              <input className="form-input" value={c.memo}
                onChange={e => updateConsumable(i, 'memo', e.target.value)}
                placeholder="메모 (선택)" />
            </div>
          ))}
        </div>

        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? '저장 중...' : '💾 수리 저장'}
          </button>
          <button type="button" className="btn btn-ghost"
            onClick={() => navigate(`/motorcycles/${id}`)}>
            취소
          </button>
        </div>
      </form>
    </div>
  );
}
