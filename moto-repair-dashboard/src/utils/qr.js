import QRCode from 'qrcode';

// QR URL은 현재 브라우저가 접속한 origin을 그대로 사용합니다.
// 덕분에 ngrok(https), LAN(http://192.168.x.x:3000), localhost 어느 환경에서도
// 그 환경에 맞는 주소가 QR에 박힙니다. /api/server-info IP는 더 이상 쓰지 않습니다.
export function buildQrUrl(qrCodeId) {
  return `${window.location.origin}/qr/${qrCodeId}`;
}

export function generateQrDataUrl(qrCodeId, options = {}) {
  return QRCode.toDataURL(buildQrUrl(qrCodeId), {
    width:  options.width  ?? 280,
    margin: options.margin ?? 2,
    color: { dark: '#0f172a', light: '#ffffff' },
  });
}
