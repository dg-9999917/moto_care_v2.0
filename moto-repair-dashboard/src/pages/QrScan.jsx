import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Html5Qrcode } from 'html5-qrcode';
import { scanQr } from '../api';

// 브라우저 카메라는 HTTPS 또는 http://localhost 에서만 동작합니다.
// http://192.168.x.x 같은 LAN HTTP 환경에서는 브라우저가 카메라 접근을 차단합니다.
// 태블릿에서 실제 사용 시 ngrok 등으로 HTTPS 터널링이 필요합니다.

function parseQrId(text) {
  // QR URL 형식: http://.../qr/42 또는 단순 숫자
  const m = text.match(/\/qr\/(\d+)/);
  if (m) return Number(m[1]);
  const n = Number(text.trim());
  return Number.isInteger(n) && n > 0 ? n : null;
}

function ScannerView({ onFound, onCameraError }) {
  const mountedRef = useRef(true);
  const doneRef    = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    doneRef.current    = false;
    let qr = null;

    const start = async () => {
      try {
        const cameras = await Html5Qrcode.getCameras();
        if (!mountedRef.current) return;
        if (!cameras || cameras.length === 0) {
          onCameraError('카메라를 찾을 수 없습니다.');
          return;
        }
        qr = new Html5Qrcode('qr-video-container');
        await qr.start(
          { facingMode: 'environment' },
          { fps: 10, qrbox: { width: 260, height: 260 } },
          async (text) => {
            if (doneRef.current || !mountedRef.current) return;
            doneRef.current = true;
            try {
              await qr.stop();
            } catch (_) {}
            // stop 완료 후에도 마운트 여부 재확인
            if (mountedRef.current) onFound(text);
          },
          () => {}
        );
      } catch (err) {
        if (!mountedRef.current) return;
        const msg = String(err?.message || err);
        if (/NotAllowed|Permission|denied/i.test(msg)) {
          onCameraError('카메라 접근 권한이 없습니다. 브라우저 설정에서 카메라를 허용해 주세요.');
        } else {
          onCameraError('카메라를 시작할 수 없습니다. 카메라가 있는 모바일/태블릿에서 사용해 주세요.');
        }
      }
    };

    start();

    return () => {
      mountedRef.current = false;
      // doneRef가 true면 콜백에서 이미 stop 완료 — 중복 stop으로 인한 DOM 충돌 방지
      if (qr && !doneRef.current) {
        qr.stop().catch(() => {});
      }
    };
  }, []);

  return (
    <div style={{ textAlign: 'center' }}>
      <div id="qr-video-container" style={{ maxWidth: 420, margin: '0 auto' }} />
      <p style={{ marginTop: 12, fontSize: 13, color: 'var(--text-muted)' }}>
        차량에 부착된 QR 코드를 카메라 화면 안에 맞춰주세요
      </p>
    </div>
  );
}

export default function QrScan() {
  const navigate    = useNavigate();
  const mountedRef  = useRef(true);
  const [phase, setPhase]     = useState('scanning'); // scanning | processing | error | no_camera
  const [msg, setMsg]         = useState('');
  const [scanKey, setScanKey] = useState(0);

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const handleFound = async (text) => {
    const qrId = parseQrId(text);
    if (!qrId) {
      setMsg('인식된 QR 코드 형식이 올바르지 않습니다. 차량에 붙은 QR 코드를 스캔해 주세요.');
      setPhase('error');
      return;
    }

    setPhase('processing');

    try {
      const result = await scanQr(qrId);

      // navigate 전 언마운트 체크
      if (!mountedRef.current) return;

      // 응답 구조 검증
      if (!result?.motorcycle_id || !result?.reservation?.id) {
        throw { error: '서버 응답 형식이 올바르지 않습니다. 관리자에게 문의해 주세요.' };
      }

      navigate(`/repairs/start/${result.motorcycle_id}?reservation_id=${result.reservation.id}`);
    } catch (err) {
      if (!mountedRef.current) return;
      setMsg(
        err?.error ||
        err?.message ||
        '스캔 처리에 실패했습니다. 다시 시도해 주세요.'
      );
      setPhase('error');
    }
  };

  const handleCameraError = (m) => {
    setMsg(m);
    setPhase('no_camera');
  };

  const retry = () => {
    setMsg('');
    setPhase('scanning');
    setScanKey(k => k + 1);
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">QR 스캔</h1>
          <p className="page-sub">차량에 부착된 QR 코드를 카메라로 비춰주세요 · 인식되면 수리 입력 화면으로 이동합니다</p>
        </div>
      </div>

      {phase === 'no_camera' && (
        <div style={{
          background: '#fffbeb', border: '1px solid #fde68a',
          borderRadius: 12, padding: '32px 24px',
          textAlign: 'center', maxWidth: 420, margin: '40px auto',
          color: '#92400e', lineHeight: 1.7,
        }}>
          <div style={{ fontSize: 48, marginBottom: 12 }}>📷</div>
          <p style={{ fontWeight: 700, fontSize: 16, marginBottom: 8 }}>카메라를 찾을 수 없습니다</p>
          <p style={{ fontSize: 14, color: '#a16207' }}>{msg}</p>
          <p style={{ fontSize: 13, marginTop: 12, color: '#78350f' }}>
            카메라가 있는 모바일이나 태블릿에서 사용해 주세요.
          </p>
        </div>
      )}

      {phase === 'processing' && (
        <div className="loading" style={{ marginTop: 60 }}>
          <div className="spinner" />
          <p style={{ marginTop: 16, fontSize: 15 }}>QR 확인 중... 잠시만 기다려 주세요.</p>
        </div>
      )}

      {phase === 'error' && (
        <div style={{ maxWidth: 420, margin: '40px auto', textAlign: 'center' }}>
          <div style={{
            background: '#fef2f2', border: '1px solid #fecaca',
            borderRadius: 12, padding: '20px', marginBottom: 16,
            color: '#b91c1c', fontSize: 14, lineHeight: 1.6,
          }}>
            ⚠️ {msg}
          </div>
          <button className="btn btn-primary" onClick={retry}>↻ 다시 스캔</button>
        </div>
      )}

      {phase === 'scanning' && (
        <ScannerView key={scanKey} onFound={handleFound} onCameraError={handleCameraError} />
      )}
    </div>
  );
}
