import { useState, useEffect } from 'react';
import QRCode from 'qrcode';

// 모듈 수준 캐시 — 앱 생명주기 동안 한 번만 조회
let _cachedIp = null;

async function resolveServerIp() {
  if (_cachedIp !== null) return _cachedIp;
  const hostname = window.location.hostname;
  if (hostname !== 'localhost' && hostname !== '127.0.0.1') {
    _cachedIp = hostname;
    return _cachedIp;
  }
  try {
    const res = await fetch('/api/server-info');
    const { ip } = await res.json();
    _cachedIp = ip || hostname;
  } catch {
    _cachedIp = hostname;
  }
  return _cachedIp;
}

export async function buildQrUrl(motorcycleId) {
  const ip = await resolveServerIp();
  return `http://${ip}:3000/qr/${motorcycleId}`;
}

export async function generateQrDataUrl(motorcycleId) {
  const url = await buildQrUrl(motorcycleId);
  return QRCode.toDataURL(url, {
    width: 280,
    margin: 2,
    color: { dark: '#0f172a', light: '#ffffff' },
  });
}

export default function QrModal({ motorcycleId, licensePlate, modelName, onClose }) {
  const [dataUrl, setDataUrl] = useState(null);
  const [qrUrl, setQrUrl]     = useState('');

  useEffect(() => {
    buildQrUrl(motorcycleId).then(setQrUrl);
    generateQrDataUrl(motorcycleId).then(setDataUrl);
  }, [motorcycleId]);

  const handleDownload = () => {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `qr_${licensePlate}.png`;
    a.click();
  };

  const handlePrint = () => {
    const w = window.open('', '_blank');
    w.document.write(
      '<html><head><title>QR - ' + licensePlate + '</title></head>' +
      '<body style="text-align:center;padding:40px;font-family:sans-serif">' +
      '<img src="' + dataUrl + '" style="width:240px;height:240px"/>' +
      '<p style="margin-top:16px;font-size:18px;font-weight:700;font-family:monospace">' + licensePlate + '</p>' +
      (modelName ? '<p style="color:#64748b;font-size:14px;margin-top:6px">' + modelName + '</p>' : '') +
      '</body></html>'
    );
    w.document.close();
    w.focus();
    w.print();
  };

  return (
    <div className="dialog-overlay" onClick={onClose}>
      <div className="dialog" style={{ width: 360 }} onClick={e => e.stopPropagation()}>
        <div className="dialog-title" style={{ marginBottom: 6 }}>QR 코드</div>
        <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 16, wordBreak: 'break-all' }}>
          {qrUrl || '주소 확인 중...'}
        </div>
        {dataUrl ? (
          <div style={{ textAlign: 'center', marginBottom: 20 }}>
            <img src={dataUrl} alt="QR code" style={{ width: 220, height: 220 }} />
            <div style={{ fontSize: 14, fontWeight: 700, fontFamily: 'monospace', marginTop: 10 }}>
              {licensePlate}
            </div>
            {modelName && (
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 3 }}>{modelName}</div>
            )}
          </div>
        ) : (
          <div style={{ textAlign: 'center', padding: '40px 0' }}>
            <div className="spinner" />
          </div>
        )}
        <div className="dialog-actions">
          <button className="btn btn-ghost" onClick={onClose}>닫기</button>
          {dataUrl && (
            <>
              <button className="btn btn-ghost" onClick={handleDownload}>⬇ 다운로드</button>
              <button className="btn btn-primary" onClick={handlePrint}>🖨 인쇄</button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
