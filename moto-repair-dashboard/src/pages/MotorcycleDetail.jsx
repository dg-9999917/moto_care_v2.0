import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import QRCode from 'qrcode';
import { getMotorcycleHistory, linkQr, unlinkQr, getQrCodes, getServerInfo, deleteRepair, deleteConsumable } from '../api';
import { fmtPhone } from '../utils/format';

const krw = (n) => '₩' + n.toLocaleString('ko-KR');
const km  = (n) => n != null ? n.toLocaleString('ko-KR') + ' km' : '-';

function fmtDatetime(str) {
  if (!str) return '-';
  const [date, time] = str.split(' ');
  return time ? `${date} ${time.slice(0, 5)}` : date;
}

function VisitCard({ visit, onDeleteRepair, onDeleteConsumable }) {
  const total = (visit.repairs || []).reduce((s, r) => s + r.cost, 0);
  return (
    <div className="visit-card">
      <div className="visit-head">
        <div className="visit-head-left">
          <span className="visit-date">{fmtDatetime(visit.visited_at)}</span>
          {visit.mileage != null && <span className="visit-km">{km(visit.mileage)}</span>}
          {visit.memo && <span className="visit-memo">"{visit.memo}"</span>}
        </div>
        {total > 0 && <span className="badge badge-blue">{krw(total)}</span>}
      </div>
      <div className="visit-body">
        {(visit.repairs || []).length === 0 ? (
          <p className="no-data">수리 내역 없음</p>
        ) : (
          <>
            {visit.repairs.map(r => (
              <div key={r.id} className="repair-row" style={{ alignItems: 'center' }}>
                <span>{r.repair_item}</span>
                <span className="repair-cost" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  {krw(r.cost)}
                  <button
                    className="btn btn-ghost"
                    style={{ padding: '2px 8px', fontSize: 11, color: '#dc2626', lineHeight: 1.4 }}
                    onClick={() => {
                      if (window.confirm(`"${r.repair_item}" 항목을 삭제하시겠습니까?`)) {
                        onDeleteRepair(r.id);
                      }
                    }}
                  >
                    삭제
                  </button>
                </span>
              </div>
            ))}
            <div className="repair-total">
              <span className="repair-total-label">합계</span>
              <span className="repair-total-value">{krw(total)}</span>
            </div>
          </>
        )}
        {(visit.consumables || []).length > 0 && (
          <div style={{ marginTop: 10, borderTop: '1px solid #f1f5f9', paddingTop: 8 }}>
            {visit.consumables.map(c => (
              <div key={c.id} style={{ display: 'flex', gap: 8, fontSize: 13, color: '#64748b', marginBottom: 4, alignItems: 'center' }}>
                <span style={{ flex: 1 }}>🔩 {c.consumable_name}</span>
                <span>{c.replaced_at}</span>
                <span>{km(c.mileage_at_replacement)}</span>
                <button
                  className="btn btn-ghost"
                  style={{ padding: '2px 8px', fontSize: 11, color: '#dc2626', lineHeight: 1.4 }}
                  onClick={() => {
                    if (window.confirm(`"${c.consumable_name}" 소모품을 삭제하시겠습니까?`)) {
                      onDeleteConsumable(c.id);
                    }
                  }}
                >
                  삭제
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function QrPickerInput({ value, onChange, disabled }) {
  const [open, setOpen]         = useState(false);
  const [list, setList]         = useState([]);
  const [fetching, setFetching] = useState(false);
  const wrapRef = useRef(null);

  const openDropdown = () => {
    setFetching(true);
    getQrCodes(0)
      .then(data => setList(data))
      .catch(() => setList([]))
      .finally(() => setFetching(false));
    setOpen(true);
  };

  useEffect(() => {
    const handler = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const filtered = value ? list.filter(q => String(q.id).startsWith(value)) : list;
  const shown    = filtered.slice(0, 5);
  const extra    = filtered.length - 5;

  return (
    <div ref={wrapRef} style={{ position: 'relative', flex: 1 }}>
      <input className="form-input" style={{ fontSize: 14, width: '100%' }}
        type="number" min="1" value={value}
        onChange={e => onChange(e.target.value)}
        onFocus={openDropdown}
        placeholder="클릭해서 목록 선택 또는 ID 직접 입력"
        disabled={disabled}
      />
      {open && (
        <div style={{
          position: 'absolute', top: 'calc(100% + 4px)', left: 0, right: 0,
          background: '#fff', border: '1px solid #e2e8f0', borderRadius: 8,
          boxShadow: '0 4px 20px rgba(0,0,0,.12)', zIndex: 200,
          maxHeight: 220, overflowY: 'auto',
        }}>
          {fetching ? (
            <div style={{ padding: '12px 16px', fontSize: 13, color: '#64748b' }}>불러오는 중...</div>
          ) : list.length === 0 ? (
            <div style={{ padding: '14px 16px', fontSize: 13, color: '#94a3b8', lineHeight: 1.7 }}>
              발급된 미연결 QR이 없습니다.<br />
              QR 발급 메뉴에서 만들 수 있어요.
            </div>
          ) : shown.length === 0 ? (
            <div style={{ padding: '12px 16px', fontSize: 13, color: '#94a3b8' }}>일치하는 QR 없음</div>
          ) : (
            <>
              {shown.map(q => (
                <div key={q.id}
                  onMouseDown={e => { e.preventDefault(); onChange(String(q.id)); setOpen(false); }}
                  style={{
                    padding: '10px 16px', cursor: 'pointer', fontSize: 14,
                    borderBottom: '1px solid #f8fafc',
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  }}
                  onMouseEnter={e => e.currentTarget.style.background = '#f8fafc'}
                  onMouseLeave={e => e.currentTarget.style.background = ''}
                >
                  <span style={{ fontFamily: 'monospace', fontWeight: 600 }}>QR #{q.id}</span>
                  <span style={{ fontSize: 12, color: '#94a3b8' }}>발급 {q.created_at?.slice(0, 10)}</span>
                </div>
              ))}
              {extra > 0 && (
                <div style={{ padding: '8px 16px', fontSize: 12, color: '#94a3b8', textAlign: 'center' }}>
                  외 {extra}개 더 있음 — ID 입력으로 좁혀보세요
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

function QrSection({ motorcycleId, licensePlate, qrCodes, onRefresh }) {
  const [qrInput, setQrInput]     = useState('');
  const [linking, setLinking]     = useState(false);
  const [linkErr, setLinkErr]     = useState(null);
  const [unlinking, setUnlinking] = useState(null);
  const [serverIp, setServerIp]   = useState(window.location.hostname || 'localhost');
  const [qrImages, setQrImages]   = useState({});

  useEffect(() => {
    getServerInfo()
      .then(({ ip }) => { if (ip) setServerIp(ip); })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (qrCodes.length === 0) { setQrImages({}); return; }
    const imgs = {};
    Promise.all(
      qrCodes.map(async q => {
        const url = `http://${serverIp}:3000/qr/${q.id}`;
        imgs[q.id] = await QRCode.toDataURL(url, {
          width: 180, margin: 2,
          color: { dark: '#0f172a', light: '#ffffff' },
        });
      })
    ).then(() => setQrImages({ ...imgs }));
  }, [qrCodes, serverIp]);

  const handleLink = async (e) => {
    e.preventDefault();
    if (!qrInput.trim()) return;
    setLinking(true);
    setLinkErr(null);
    try {
      await linkQr(Number(qrInput), motorcycleId);
      setQrInput('');
      onRefresh();
    } catch (err) {
      setLinkErr(err?.error || '연결에 실패했습니다.');
    } finally {
      setLinking(false);
    }
  };

  const handleUnlink = async (id) => {
    setUnlinking(id);
    try {
      await unlinkQr(id);
      onRefresh();
    } finally {
      setUnlinking(null);
    }
  };

  const handleDownload = (qrId, dataUrl) => {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `qr_${licensePlate || qrId}.png`;
    a.click();
  };

  const handlePrint = (qrId, dataUrl) => {
    const qrUrl = `http://${serverIp}:3000/qr/${qrId}`;
    const w = window.open('', '_blank');
    w.document.write(`<!DOCTYPE html><html><head><title>QR #${qrId}</title>
      <style>@media print{body{margin:0}}body{font-family:sans-serif;text-align:center;padding:32px}</style>
      </head><body>
        <img src="${dataUrl}" style="width:200px;height:200px;display:block;margin:0 auto;"/>
        <div style="font-size:20px;font-weight:700;font-family:monospace;margin-top:12px">${licensePlate || ''}</div>
        <div style="font-size:11px;color:#94a3b8;margin-top:6px;word-break:break-all">${qrUrl}</div>
        <script>window.onload=function(){window.print();}<\/script>
      </body></html>`);
    w.document.close();
  };

  return (
    <div className="card" style={{ marginBottom: 20 }}>
      <div style={{ fontWeight: 700, marginBottom: 12 }}>🏷 QR 코드</div>
      {qrCodes.length === 0 ? (
        <div style={{ fontSize: 14, color: 'var(--text-muted)', padding: '16px 0',
          textAlign: 'center', marginBottom: 12 }}>
          연결된 QR 없음
        </div>
      ) : (
        <div style={{ marginBottom: 12 }}>
          {qrCodes.map(q => (
            <div key={q.id} style={{ padding: '12px 0', borderBottom: '1px solid #f1f5f9' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between',
                alignItems: 'center', marginBottom: 10 }}>
                <span style={{ fontFamily: 'monospace', fontWeight: 600, fontSize: 14 }}>
                  QR #{q.id}
                </span>
                <span style={{ fontSize: 12, color: '#64748b' }}>
                  연결: {q.linked_at ? q.linked_at.slice(0, 10) : '-'}
                </span>
                <button className="btn btn-ghost" style={{ padding: '4px 10px', fontSize: 12 }}
                  disabled={unlinking === q.id}
                  onClick={() => handleUnlink(q.id)}>
                  {unlinking === q.id ? '...' : '연결 해제'}
                </button>
              </div>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 16 }}>
                {qrImages[q.id] ? (
                  <img src={qrImages[q.id]} alt={`QR #${q.id}`}
                    style={{ width: 120, height: 120, border: '1px solid #e2e8f0',
                      borderRadius: 6, flexShrink: 0 }} />
                ) : (
                  <div style={{ width: 120, height: 120, flexShrink: 0, display: 'flex',
                    alignItems: 'center', justifyContent: 'center',
                    border: '1px solid #e2e8f0', borderRadius: 6 }}>
                    <div className="spinner" />
                  </div>
                )}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 4, minWidth: 0 }}>
                  <div style={{ fontSize: 11, color: '#94a3b8', wordBreak: 'break-all' }}>
                    {`http://${serverIp}:3000/qr/${q.id}`}
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <button className="btn btn-ghost" style={{ fontSize: 12, padding: '4px 10px' }}
                      disabled={!qrImages[q.id]}
                      onClick={() => handleDownload(q.id, qrImages[q.id])}>
                      ⬇ 다운로드
                    </button>
                    <button className="btn btn-ghost" style={{ fontSize: 12, padding: '4px 10px' }}
                      disabled={!qrImages[q.id]}
                      onClick={() => handlePrint(q.id, qrImages[q.id])}>
                      🖨 인쇄
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      {linkErr && (
        <div style={{ color: '#dc2626', fontSize: 13, marginBottom: 8,
          background: '#fef2f2', borderRadius: 6, padding: '8px 12px' }}>
          {linkErr}
        </div>
      )}
      <form onSubmit={handleLink} style={{ display: 'flex', gap: 8 }}>
        <QrPickerInput value={qrInput} onChange={setQrInput} disabled={linking} />
        <button type="submit" className="btn btn-primary" style={{ fontSize: 13, flexShrink: 0 }}
          disabled={linking || !qrInput.trim()}>
          {linking ? '연결 중...' : 'QR 연결'}
        </button>
      </form>
    </div>
  );
}

export default function MotorcycleDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [data, setData]       = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState(null);

  const load = () => {
    setLoading(true);
    getMotorcycleHistory(id)
      .then(setData)
      .catch(() => setError('데이터를 불러오지 못했습니다.'))
      .finally(() => setLoading(false));
  };

  const handleDeleteRepair = (repairId) => {
    deleteRepair(repairId).then(load).catch(() => alert('삭제에 실패했습니다.'));
  };

  const handleDeleteConsumable = (consumableId) => {
    deleteConsumable(consumableId).then(load).catch(() => alert('삭제에 실패했습니다.'));
  };

  useEffect(load, [id]);

  if (loading) return <div className="loading"><div className="spinner" /><p>불러오는 중...</p></div>;
  if (error)   return <div className="alert alert-error">{error}</div>;

  const { motorcycle: m, qr_codes = [], visits = [], reservations = [] } = data;
  const totalRepairCost = visits.flatMap(v => v.repairs || []).reduce((s, r) => s + r.cost, 0);

  return (
    <div>
      <div style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
        <button className="btn btn-ghost" onClick={() => navigate('/motorcycles')}>← 목록으로</button>
        <button className="btn btn-primary" onClick={() => navigate(`/repairs/start/${m.id}`)}>
          🔧 수리 시작
        </button>
      </div>

      {/* 차량 정보 */}
      <div className="card">
        <div className="moto-header">
          <div>
            <div className="moto-title">{m.license_plate}</div>
            <div className="moto-model">{m.model_name}</div>
          </div>
        </div>
        <div className="info-grid">
          <div className="info-item"><div className="info-label">DB ID</div>
            <div className="info-value"><span className="id-badge">#{m.id}</span></div></div>
          <div className="info-item"><div className="info-label">소유자</div>
            <div className="info-value">{m.owner_name}</div></div>
          <div className="info-item"><div className="info-label">연락처</div>
            <div className="info-value">{fmtPhone(m.contact)}</div></div>
          <div className="info-item"><div className="info-label">총 방문</div>
            <div className="info-value">{visits.length}회</div></div>
          <div className="info-item"><div className="info-label">누적 수리비</div>
            <div className="info-value" style={{ color: '#2563eb' }}>{krw(totalRepairCost)}</div></div>
          {m.memo && (
            <div className="info-item" style={{ gridColumn: 'span 2' }}>
              <div className="info-label">메모</div>
              <div className="info-value">{m.memo}</div>
            </div>
          )}
        </div>
      </div>

      {/* QR 연결 */}
      <QrSection motorcycleId={m.id} licensePlate={m.license_plate} qrCodes={qr_codes} onRefresh={load} />

      {/* 예약 이력 */}
      {reservations.length > 0 && (
        <>
          <div className="section-title">
            📋 예약 이력
            <span className="badge badge-gray" style={{ fontWeight: 500 }}>{reservations.length}건</span>
          </div>
          <div className="table-wrap" style={{ marginBottom: 20 }}>
            <table className="table">
              <thead><tr><th>항목</th><th>요청일</th><th>상태</th></tr></thead>
              <tbody>
                {reservations.map(r => (
                  <tr key={r.id}>
                    <td><strong>{r.item}</strong></td>
                    <td style={{ fontSize: 13, color: 'var(--text-muted)' }}>{fmtDatetime(r.created_at)}</td>
                    <td>
                      <span className={`badge ${
                        r.status === 'completed'   ? 'badge-green' :
                        r.status === 'in_progress' ? 'badge-blue'  :
                        r.status === 'requested'   ? 'badge-yellow': 'badge-gray'
                      }`}>
                        {r.status === 'requested' ? '요청' : r.status === 'in_progress' ? '진행중' :
                         r.status === 'completed' ? '완료' : '취소'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* 방문 이력 */}
      <div className="section-title">
        🗓 방문 이력
        <span className="badge badge-gray" style={{ fontWeight: 500 }}>{visits.length}건</span>
      </div>
      {visits.length === 0 ? (
        <div className="empty" style={{ padding: 24 }}>방문 기록이 없습니다.</div>
      ) : (
        visits.map(v => (
          <VisitCard
            key={v.id}
            visit={v}
            onDeleteRepair={handleDeleteRepair}
            onDeleteConsumable={handleDeleteConsumable}
          />
        ))
      )}
    </div>
  );
}
