const express = require('express');
const path    = require('path');
const os      = require('os');
const app = express();
const db  = require('./database');
const PORT = process.env.PORT || 3000;

function getLanIp() {
  for (const ifaces of Object.values(os.networkInterfaces())) {
    for (const iface of ifaces) {
      if (iface.family === 'IPv4' && !iface.internal) return iface.address;
    }
  }
  return 'localhost';
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const QR_CSS = `
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI','Malgun Gothic',sans-serif;background:#f1f5f9;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:24px}
.card{background:#fff;border-radius:20px;padding:36px 28px;width:100%;max-width:420px;box-shadow:0 4px 32px rgba(0,0,0,0.10);text-align:center}
.shop{font-size:13px;color:#94a3b8;margin-bottom:20px;letter-spacing:.02em}
.icon{font-size:56px;margin-bottom:16px}
.title{font-size:22px;font-weight:800;color:#0f172a;margin-bottom:8px}
.subtitle{font-size:15px;color:#64748b;margin-top:10px;margin-bottom:20px;line-height:1.5}
.info{background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:16px 18px;margin:20px 0 28px;text-align:left}
.info-plate{font-size:18px;font-weight:700;font-family:monospace;color:#0f172a}
.info-sub{font-size:14px;color:#64748b;margin-top:4px}
.btn{display:block;width:100%;padding:18px;border-radius:14px;font-size:17px;font-weight:700;border:none;cursor:pointer;font-family:inherit;transition:all .15s;letter-spacing:.01em}
.btn-primary{background:#2563eb;color:#fff}
.btn-primary:hover{background:#1d4ed8}
.btn-primary:active{background:#1e40af}
.btn-primary:disabled{opacity:.55;cursor:not-allowed}
.success{color:#166534;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:12px;padding:16px;margin-top:20px;font-weight:600;font-size:15px;line-height:1.6}
.error{color:#991b1b;background:#fef2f2;border:1px solid #fecaca;border-radius:12px;padding:16px;margin-top:20px;font-weight:600;font-size:15px}
`;

function buildQrPage(moto, id) {
  if (moto) {
    const note = 'QR: ' + moto.license_plate + ' (ID:' + moto.id + ')';
    return '<!DOCTYPE html><html lang="ko"><head>' +
      '<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<title>오토바이 QR 체크인</title>' +
      '<style>' + QR_CSS + '</style></head><body>' +
      '<div class="card">' +
      '<div class="shop">🔧 수리점 관리 시스템</div>' +
      '<div class="icon">🏍</div>' +
      '<div class="title">등록된 오토바이입니다</div>' +
      '<div class="info">' +
        '<div class="info-plate">' + escapeHtml(moto.license_plate) + '</div>' +
        '<div class="info-sub">' + escapeHtml(moto.model_name) + ' · ' + escapeHtml(moto.owner_name) + '</div>' +
      '</div>' +
      '<button class="btn btn-primary" id="actionBtn" onclick="submit()">🔧 소모품 업데이트 요청</button>' +
      '<div id="msg"></div>' +
      '</div>' +
      '<script>' +
        'async function submit(){' +
          'var btn=document.getElementById("actionBtn");' +
          'btn.disabled=true;btn.textContent="처리 중...";' +
          'try{' +
            'var r=await fetch("/api/requests",{method:"POST",headers:{"Content-Type":"application/json"},' +
              'body:JSON.stringify({type:"consumable_update",motorcycle_id:' + moto.id + ',note:' + JSON.stringify(note) + '})});' +
            'if(!r.ok)throw 0;' +
            'document.getElementById("msg").innerHTML="<div class=\'success\'>✅ 요청이 접수되었습니다.<br>잠시 후 직원이 안내해 드립니다.</div>";' +
            'btn.style.display="none";' +
          '}catch(e){' +
            'document.getElementById("msg").innerHTML="<div class=\'error\'>오류가 발생했습니다. 다시 시도해 주세요.</div>";' +
            'btn.disabled=false;btn.textContent="🔧 소모품 업데이트 요청";' +
          '}' +
        '}' +
      '</script>' +
      '</body></html>';
  } else {
    const note = 'QR: 미등록 ID ' + id;
    return '<!DOCTYPE html><html lang="ko"><head>' +
      '<meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<title>오토바이 QR 체크인</title>' +
      '<style>' + QR_CSS + '</style></head><body>' +
      '<div class="card">' +
      '<div class="shop">🔧 수리점 관리 시스템</div>' +
      '<div class="icon">❓</div>' +
      '<div class="title">미등록 오토바이입니다</div>' +
      '<div class="subtitle">이 오토바이는 아직 시스템에<br>등록되지 않았습니다.</div>' +
      '<button class="btn btn-primary" id="actionBtn" onclick="submit()">➕ 신규 등록 요청</button>' +
      '<div id="msg"></div>' +
      '</div>' +
      '<script>' +
        'async function submit(){' +
          'var btn=document.getElementById("actionBtn");' +
          'btn.disabled=true;btn.textContent="처리 중...";' +
          'try{' +
            'var r=await fetch("/api/requests",{method:"POST",headers:{"Content-Type":"application/json"},' +
              'body:JSON.stringify({type:"new_registration",motorcycle_id:null,note:' + JSON.stringify(note) + '})});' +
            'if(!r.ok)throw 0;' +
            'document.getElementById("msg").innerHTML="<div class=\'success\'>✅ 요청이 접수되었습니다.<br>잠시 후 직원이 안내해 드립니다.</div>";' +
            'btn.style.display="none";' +
          '}catch(e){' +
            'document.getElementById("msg").innerHTML="<div class=\'error\'>오류가 발생했습니다. 다시 시도해 주세요.</div>";' +
            'btn.disabled=false;btn.textContent="➕ 신규 등록 요청";' +
          '}' +
        '}' +
      '</script>' +
      '</body></html>';
  }
}

app.use(express.json());

app.use('/api/motorcycles',       require('./routes/motorcycles'));
app.use('/api/visits',            require('./routes/visits'));
app.use('/api/repairs',           require('./routes/repairs'));
app.use('/api/consumables',       require('./routes/consumables'));
app.use('/api/qr-codes',          require('./routes/qr-codes'));
app.use('/api/reservations',      require('./routes/reservations'));
app.use('/api/repair-items',      require('./routes/repair-items'));
app.use('/api/reservation-items', require('./routes/reservation-items'));
app.use('/api/server-info',       require('./routes/server-info'));
app.use('/api/requests',          require('./routes/requests'));

app.get('/qr/:qrId', require('./qr-landing'));

app.get('/health', (req, res) => res.json({ status: 'ok' }));

const DIST_PATH = path.join(__dirname, '..', '..', 'moto-repair-dashboard', 'dist');
app.use(express.static(DIST_PATH));

app.get('*', (req, res) => {
  if (req.path.startsWith('/api/') || req.path.startsWith('/qr/')) {
    return res.status(404).json({ error: '존재하지 않는 엔드포인트입니다.' });
  }
  res.sendFile(path.join(DIST_PATH, 'index.html'));
});

app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: '서버 내부 오류가 발생했습니다.' });
});

app.listen(PORT, () => {
  console.log(`서버 실행 중: http://localhost:${PORT}`);
});

module.exports = app;
