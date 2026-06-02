import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import QRCode from 'qrcode';
import { createQrBatch, getQrCodes, getServerInfo } from '../api';

const PAGE_SIZE = 20;

function fmtDate(str) {
  if (!str) return '-';
  return str.slice(0, 10);
}

export default function QrCodes() {
  const [count, setCount]       = useState(5);
  const [qrList, setQrList]     = useState([]);   // 방금 생성된 QR
  const [dataUrls, setDataUrls] = useState({});
  const [genLoading, setGenLoading] = useState(false);
  const [genError, setGenError] = useState(null);
  const [serverIp, setServerIp] = useState(window.location.hostname || 'localhost');
  const navigate = useNavigate();

  // 목록
  const [allQrs, setAllQrs]       = useState([]);
  const [listFilter, setListFilter] = useState('all'); // all | linked | unlinked
  const [listLoading, setListLoading] = useState(false);
  const [page, setPage]           = useState(1);

  useEffect(() => {
    getServerInfo()
      .then(({ ip }) => { if (ip) setServerIp(ip); })
      .catch(() => {});
  }, []);

  const loadList = useCallback(() => {
    setListLoading(true);
    const linked = listFilter === 'linked' ? 1 : listFilter === 'unlinked' ? 0 : undefined;
    getQrCodes(linked)
      .then(data => { setAllQrs(data); setPage(1); })
      .catch(() => {})
      .finally(() => setListLoading(false));
  }, [listFilter]);

  useEffect(() => { loadList(); }, [loadList]);

  const qrUrl = (id) => `http://${serverIp}:3000/qr/${id}`;

  const handleGenerate = async () => {
    if (count < 1) return;
    setGenLoading(true);
    setGenError(null);
    try {
      const created = await createQrBatch(count);
      setQrList(created);
      const urls = {};
      await Promise.all(created.map(async qr => {
        urls[qr.id] = await QRCode.toDataURL(qrUrl(qr.id), {
          width: 200, margin: 2,
          color: { dark: '#0f172a', light: '#ffffff' },
        });
      }));
      setDataUrls(urls);
      loadList(); // 생성 후 목록 갱신
    } catch (err) {
      setGenError(err?.error || '발급에 실패했습니다.');
    } finally {
      setGenLoading(false);
    }
  };

  const handlePrint = () => {
    const content = qrList.map(qr => {
      const url = qrUrl(qr.id);
      const img = dataUrls[qr.id] || '';
      return `
        <div style="display:inline-block;text-align:center;padding:16px;margin:8px;
          border:1px solid #cbd5e1;border-radius:8px;page-break-inside:avoid">
          <img src="${img}" style="width:160px;height:160px;display:block;"/>
          <div style="font-size:18px;font-weight:700;font-family:monospace;margin-top:8px">QR #${qr.id}</div>
          <div style="font-size:9px;color:#94a3b8;margin-top:4px;word-break:break-all;max-width:160px">${url}</div>
        </div>`;
    }).join('');
    const w = window.open('', '_blank');
    w.document.write(`<!DOCTYPE html><html><head><title>QR 코드 인쇄</title>
      <style>@media print{body{margin:0}}body{font-family:sans-serif;padding:20px}</style>
      </head><body><h2 style="margin-bottom:16px">QR 코드 (${qrList.length}장)</h2>
      <div>${content}</div>
      <script>window.onload=function(){window.print();}<\/script></body></html>`);
    w.document.close();
  };

  // 페이지네이션
  const totalPages = Math.max(1, Math.ceil(allQrs.length / PAGE_SIZE));
  const paged = allQrs.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">QR 발급</h1>
          <p className="page-sub">빈 QR 스티커를 묶음으로 생성하고 인쇄합니다</p>
        </div>
      </div>

      {genError && <div className="alert alert-error">{genError}</div>}

      {/* 발급 폼 */}
      <div className="form-wrap" style={{ display: 'flex', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap', marginBottom: 24 }}>
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label">발급 장수 (최대 200)</label>
          <input className="form-input" type="number" min="1" max="200" value={count}
            onChange={e => setCount(Number(e.target.value))} style={{ width: 100 }} />
        </div>
        <button className="btn btn-primary" onClick={handleGenerate} disabled={genLoading || count < 1}>
          {genLoading ? '생성 중...' : '🏷 QR 생성'}
        </button>
        {qrList.length > 0 && Object.keys(dataUrls).length === qrList.length && (
          <button className="btn btn-ghost" onClick={handlePrint}>🖨 인쇄</button>
        )}
      </div>

      {/* 방금 생성된 QR 이미지 격자 */}
      {qrList.length > 0 && (
        <>
          <div className="section-title">
            방금 생성된 QR
            <span className="badge badge-gray" style={{ fontWeight: 500 }}>{qrList.length}장</span>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, marginTop: 16, marginBottom: 32 }}>
            {qrList.map(qr => (
              <div key={qr.id} style={{
                background: '#fff', border: '1px solid #e2e8f0', borderRadius: 12,
                padding: 16, textAlign: 'center', width: 180,
                boxShadow: '0 2px 8px rgba(0,0,0,.06)',
              }}>
                {dataUrls[qr.id] ? (
                  <img src={dataUrls[qr.id]} alt={`QR #${qr.id}`} style={{ width: 148, height: 148 }} />
                ) : (
                  <div style={{ width: 148, height: 148, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <div className="spinner" />
                  </div>
                )}
                <div style={{ marginTop: 8, fontWeight: 700, fontSize: 15, fontFamily: 'monospace' }}>
                  QR #{qr.id}
                </div>
                <div style={{ fontSize: 10, color: '#94a3b8', marginTop: 4, wordBreak: 'break-all' }}>
                  {qrUrl(qr.id)}
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* ── 발급된 전체 QR 목록 ── */}
      <div className="section-title" style={{ marginTop: 8 }}>
        발급된 전체 QR 목록
        <span className="badge badge-gray" style={{ fontWeight: 500 }}>{allQrs.length}개</span>
      </div>

      {/* 필터 탭 */}
      <div style={{ display: 'flex', gap: 8, margin: '12px 0' }}>
        {[
          { key: 'all',      label: '전체' },
          { key: 'linked',   label: '연결됨' },
          { key: 'unlinked', label: '미연결' },
        ].map(({ key, label }) => (
          <button
            key={key}
            className={`btn ${listFilter === key ? 'btn-primary' : 'btn-ghost'}`}
            style={{ fontSize: 13, padding: '5px 14px' }}
            onClick={() => setListFilter(key)}
          >
            {label}
          </button>
        ))}
        <button
          className="btn btn-ghost"
          style={{ fontSize: 13, padding: '5px 14px', marginLeft: 'auto' }}
          onClick={loadList}
          disabled={listLoading}
        >
          {listLoading ? '...' : '↺ 새로고침'}
        </button>
      </div>

      {listLoading ? (
        <div className="loading"><div className="spinner" /><p>불러오는 중...</p></div>
      ) : allQrs.length === 0 ? (
        <div className="empty" style={{ padding: 24 }}>
          {listFilter === 'linked' ? '연결된 QR이 없습니다.' :
           listFilter === 'unlinked' ? '미연결 QR이 없습니다.' :
           '발급된 QR이 없습니다.'}
        </div>
      ) : (
        <>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th style={{ width: 80 }}>QR ID</th>
                  <th style={{ width: 100 }}>연결 상태</th>
                  <th>연결된 오토바이</th>
                  <th style={{ width: 120 }}>연결일</th>
                </tr>
              </thead>
              <tbody>
                {paged.map(qr => (
                  <tr
                    key={qr.id}
                    onClick={qr.motorcycle_id ? () => navigate(`/motorcycles/${qr.motorcycle_id}`) : undefined}
                    style={{
                      cursor: qr.motorcycle_id ? 'pointer' : 'default',
                      opacity: qr.motorcycle_id ? 1 : 0.55,
                    }}
                  >
                    <td>
                      <span className="id-badge" style={{ fontFamily: 'monospace' }}>#{qr.id}</span>
                    </td>
                    <td>
                      {qr.motorcycle_id ? (
                        <span className="badge badge-green">연결됨</span>
                      ) : (
                        <span className="badge badge-gray">미연결</span>
                      )}
                    </td>
                    <td>
                      {qr.motorcycle_id ? (
                        <span>
                          <strong style={{ fontFamily: 'monospace', fontSize: 13 }}>
                            {qr.license_plate || '-'}
                          </strong>
                          {qr.owner_name && (
                            <span style={{ color: '#64748b', fontSize: 13, marginLeft: 8 }}>
                              {qr.owner_name}
                            </span>
                          )}
                        </span>
                      ) : (
                        <span style={{ color: '#94a3b8' }}>-</span>
                      )}
                    </td>
                    <td style={{ color: '#64748b', fontSize: 13 }}>
                      {fmtDate(qr.linked_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* 페이지네이션 */}
          {totalPages > 1 && (
            <div style={{ display: 'flex', justifyContent: 'center', gap: 6, marginTop: 16, flexWrap: 'wrap' }}>
              <button
                className="btn btn-ghost"
                style={{ fontSize: 13, padding: '4px 12px' }}
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
              >
                ← 이전
              </button>
              {Array.from({ length: Math.min(totalPages, 10) }, (_, i) => {
                const start = Math.max(1, Math.min(page - 4, totalPages - 9));
                const p = start + i;
                return (
                  <button
                    key={p}
                    className={`btn ${page === p ? 'btn-primary' : 'btn-ghost'}`}
                    style={{ fontSize: 13, padding: '4px 10px', minWidth: 36 }}
                    onClick={() => setPage(p)}
                  >
                    {p}
                  </button>
                );
              })}
              <button
                className="btn btn-ghost"
                style={{ fontSize: 13, padding: '4px 12px' }}
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
              >
                다음 →
              </button>
              <span style={{ fontSize: 13, color: '#94a3b8', alignSelf: 'center', marginLeft: 8 }}>
                {page} / {totalPages} 페이지 ({allQrs.length}개)
              </span>
            </div>
          )}
        </>
      )}
    </div>
  );
}
