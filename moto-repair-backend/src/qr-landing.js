const db = require('./database');

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const CSS = `
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI','Malgun Gothic',sans-serif;background:#f1f5f9;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:24px}
.card{background:#fff;border-radius:20px;padding:36px 28px;width:100%;max-width:420px;box-shadow:0 4px 32px rgba(0,0,0,.10);text-align:center}
.shop{font-size:13px;color:#94a3b8;margin-bottom:20px;letter-spacing:.02em}
.icon{font-size:56px;margin-bottom:16px}
.title{font-size:22px;font-weight:800;color:#0f172a;margin-bottom:8px}
.subtitle{font-size:15px;color:#64748b;margin-top:10px;line-height:1.6}
.info{background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:16px 18px;margin:20px 0 24px;text-align:left}
.info-plate{font-size:18px;font-weight:700;font-family:monospace;color:#0f172a}
.info-sub{font-size:14px;color:#64748b;margin-top:4px}
.form-group{margin-bottom:20px;text-align:left}
.form-group label{display:block;font-size:14px;font-weight:600;color:#374151;margin-bottom:8px}
.form-group select{width:100%;padding:12px 14px;border:1.5px solid #d1d5db;border-radius:10px;font-size:15px;font-family:inherit;color:#0f172a;background:#fff;appearance:none;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8'%3E%3Cpath fill='%236b7280' d='M1 1l5 5 5-5'/%3E%3C/svg%3E");background-repeat:no-repeat;background-position:right 14px center;cursor:pointer}
.form-group select:focus{outline:none;border-color:#2563eb}
.btn{display:block;width:100%;padding:18px;border-radius:14px;font-size:17px;font-weight:700;border:none;cursor:pointer;font-family:inherit;transition:all .15s;letter-spacing:.01em;text-decoration:none;text-align:center}
.btn-primary{background:#2563eb;color:#fff}
.btn-primary:hover{background:#1d4ed8}
.btn-primary:active{background:#1e40af}
.btn-primary:disabled{opacity:.55;cursor:not-allowed}
.btn-secondary{background:#f1f5f9;color:#374151;border:1.5px solid #e2e8f0;margin-top:16px}
.success{color:#166534;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:12px;padding:16px;margin-top:20px;font-weight:600;font-size:15px;line-height:1.6}
.error{color:#991b1b;background:#fef2f2;border:1px solid #fecaca;border-radius:12px;padding:16px;margin-top:20px;font-weight:600;font-size:15px}
.warn{color:#92400e;background:#fffbeb;border:1px solid #fde68a;border-radius:12px;padding:16px;margin-top:20px;font-weight:600;font-size:15px;line-height:1.6}
`;

function buildUnregisteredPage() {
  return `<!DOCTYPE html><html lang="ko"><head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>미등록 차량</title><style>${CSS}</style></head><body>
<div class="card">
  <div class="shop">🔧 오토바이 정비소</div>
  <div class="icon">❓</div>
  <div class="title">아직 등록되지 않은 차량입니다</div>
  <div class="subtitle">이 QR코드는 아직 차량에 연결되지 않았습니다.<br>정비소에 직접 문의해 주세요.</div>
</div>
</body></html>`;
}

function buildReservationPage(moto, qrId, items, hasActive) {
  const optionsHtml = items
    .filter(i => i.name !== '기타')
    .map(i => `<option value="${esc(i.name)}">${esc(i.name)}</option>`)
    .join('') + '<option value="기타">기타</option>';

  // 이미 접수된 예약이 있을 때 초기 상태
  const initMsg = hasActive
    ? `<div class="warn">이미 접수된 예약이 있습니다.<br>완료 후 다시 요청해 주세요.</div>`
    : '';
  const btnDisabled = hasActive ? 'disabled' : '';
  const selectDisabled = hasActive ? 'disabled' : '';

  return `<!DOCTYPE html><html lang="ko"><head>
<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>정비 예약</title><style>${CSS}</style></head><body>
<div class="card">
  <div class="shop">🔧 오토바이 정비소</div>
  <div class="icon">🏍</div>
  <div class="title">정비 예약 요청</div>
  <div class="info">
    <div class="info-plate">${esc(moto.license_plate)}</div>
    <div class="info-sub">${esc(moto.model_name)} · ${esc(moto.owner_name)}</div>
  </div>
  <div class="form-group">
    <label for="item">정비 항목 선택</label>
    <select id="item" ${selectDisabled}>
      <option value="">— 항목을 선택해주세요 —</option>
      ${optionsHtml}
    </select>
  </div>
  <button class="btn btn-primary" id="actionBtn" onclick="doSubmit()" ${btnDisabled}>🔧 예약 요청 보내기</button>
  <div id="msg">${initMsg}</div>
</div>
<script>
async function doSubmit() {
  var item = document.getElementById('item').value;
  if (!item) {
    document.getElementById('msg').innerHTML = '<div class="error">정비 항목을 선택해주세요.</div>';
    return;
  }
  var btn = document.getElementById('actionBtn');
  btn.disabled = true;
  btn.textContent = '처리 중...';
  try {
    var r = await fetch('/api/reservations', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({motorcycle_id: ${moto.id}, item: item})
    });
    var data = await r.json();
    if (r.status === 409) {
      document.getElementById('msg').innerHTML = '<div class="warn">이미 접수된 예약이 있습니다.<br>완료 후 다시 요청해 주세요.</div>';
      btn.disabled = true;
      btn.textContent = '이미 예약 접수됨';
      document.getElementById('item').disabled = true;
      return;
    }
    if (!r.ok) throw new Error(data.error || '서버 오류');
    var n = data.pending_count;
    document.getElementById('msg').innerHTML =
      '<div class="success">✅ 예약이 접수되었습니다.' +
      (n ? '<br>현재 고객님 앞으로 <strong>' + n + '건</strong>의 수리가 진행 중이거나 예정되어 있습니다.' : '') +
      '</div>';
    btn.style.display = 'none';
    document.getElementById('item').disabled = true;
  } catch(e) {
    document.getElementById('msg').innerHTML = '<div class="error">오류가 발생했습니다. 다시 시도해 주세요.</div>';
    btn.disabled = false;
    btn.textContent = '🔧 예약 요청 보내기';
  }
}
</script>
</body></html>`;
}

module.exports = function qrLanding(req, res) {
  try {
    const qr = db.prepare('SELECT * FROM qr_codes WHERE id = ?').get([req.params.qrId]);
    if (!qr || qr.motorcycle_id === null || qr.motorcycle_id === undefined) {
      return res.send(buildUnregisteredPage());
    }

    const moto = db.prepare('SELECT * FROM motorcycles WHERE id = ?').get([qr.motorcycle_id]);
    if (!moto) return res.send(buildUnregisteredPage());

    const items = db.prepare(
      'SELECT name FROM reservation_items WHERE active = 1 ORDER BY id'
    ).all();

    // 이미 active 예약 여부 확인 (SSR 시점에 버튼 비활성화)
    const hasActive = !!db.prepare(
      "SELECT id FROM reservations WHERE motorcycle_id = ? AND status IN ('requested','in_progress')"
    ).get([moto.id]);

    res.send(buildReservationPage(moto, req.params.qrId, items, hasActive));
  } catch (err) {
    res.status(500).send('<h1>서버 오류가 발생했습니다.</h1>');
  }
};
