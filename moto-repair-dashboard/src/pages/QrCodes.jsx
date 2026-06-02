import { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import { createQrBatch, getServerInfo } from '../api';

export default function QrCodes() {
  const [count, setCount]       = useState(5);
  const [qrList, setQrList]     = useState([]);
  const [dataUrls, setDataUrls] = useState({});
  const [loading, setLoading]   = useState(false);
  const [serverIp, setServerIp] = useState(window.location.hostname || 'localhost');
  const [error, setError]       = useState(null);

  useEffect(() => {
    getServerInfo()
      .then(({ ip }) => { if (ip) setServerIp(ip); })
      .catch(() => {});
  }, []);

  const qrUrl = (id) => `http://${serverIp}:3000/qr/${id}`;

  const handleGenerate = async () => {
    if (count < 1) return;
    setLoading(true);
    setError(null);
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
    } catch (err) {
      setError(err?.error || '발급에 실패했습니다.');
    } finally {
      setLoading(false);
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

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">QR 발급</h1>
          <p className="page-sub">빈 QR 스티커를 묶음으로 생성하고 인쇄합니다</p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="form-wrap" style={{ display: 'flex', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap', marginBottom: 24 }}>
        <div className="form-group" style={{ marginBottom: 0 }}>
          <label className="form-label">발급 장수 (최대 200)</label>
          <input className="form-input" type="number" min="1" max="200" value={count}
            onChange={e => setCount(Number(e.target.value))} style={{ width: 100 }} />
        </div>
        <button className="btn btn-primary" onClick={handleGenerate} disabled={loading || count < 1}>
          {loading ? '생성 중...' : '🏷 QR 생성'}
        </button>
        {qrList.length > 0 && Object.keys(dataUrls).length === qrList.length && (
          <button className="btn btn-ghost" onClick={handlePrint}>🖨 인쇄</button>
        )}
      </div>

      {qrList.length > 0 && (
        <>
          <div className="section-title">
            생성된 QR 코드
            <span className="badge badge-gray" style={{ fontWeight: 500 }}>{qrList.length}장</span>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, marginTop: 16 }}>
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
    </div>
  );
}
