const ok = async (res) => {
  const data = await res.json();
  if (!res.ok) throw data;
  return data;
};

const post = (url, body) =>
  fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }).then(ok);

export const getMotorcycles         = (q)        => fetch(`/api/motorcycles${q ? '?q=' + encodeURIComponent(q) : ''}`).then(ok);
export const getMotorcycle          = (id)       => fetch(`/api/motorcycles/${id}`).then(ok);
export const registerMotorcycle     = (d)        => post('/api/motorcycles', d);
export const updateMotorcycle       = (id, d)    => fetch(`/api/motorcycles/${id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d) }).then(ok);
export const getMotorcycleHistory   = (id)       => fetch(`/api/motorcycles/${id}/history`).then(ok);
export const deleteMotorcycle       = (id)       => fetch(`/api/motorcycles/${id}`, { method: 'DELETE' }).then(ok);
export const getConsumableSummary   = ()         => fetch('/api/consumables/summary').then(ok);
export const getConsumablesByMoto   = (id)       => fetch(`/api/consumables/motorcycle/${id}`).then(ok);
export const addConsumable          = (d)        => post('/api/consumables', d);
export const deleteConsumable       = (id)       => fetch(`/api/consumables/${id}`, { method: 'DELETE' }).then(ok);
export const deleteRepair           = (id)       => fetch(`/api/repairs/${id}`,     { method: 'DELETE' }).then(ok);
export const getConsumableStats     = (from, to, names) => {
  const params = new URLSearchParams({ from, to });
  if (names && names.length > 0) params.set('names', names.join(','));
  return fetch(`/api/consumables/stats?${params}`).then(ok);
};
export const getConsumableExport    = (from, to, names) => {
  const params = new URLSearchParams({ from, to });
  if (names && names.length > 0) params.set('names', names.join(','));
  return fetch(`/api/consumables/export?${params}`);
};

export const getRequests    = ()   => fetch('/api/requests').then(ok);
export const createRequest  = (d)  => post('/api/requests', d);
export const resolveRequest = (id) => fetch(`/api/requests/${id}`, { method: 'PATCH' }).then(ok);

// QR 코드 스캔 (직원 태블릿용) — POST /api/qr-codes/:id/scan
export const scanQr = (qrId) =>
  fetch(`/api/qr-codes/${qrId}/scan`, { method: 'POST' }).then(ok);

// QR 코드
export const createQrBatch  = (count)       => post('/api/qr-codes/batch', { count });
export const getQrCodes     = (linked)      => fetch(`/api/qr-codes${linked !== undefined ? '?linked=' + linked : ''}`).then(ok);
export const linkQr         = (id, motorcycle_id) => fetch(`/api/qr-codes/${id}/link`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ motorcycle_id }) }).then(ok);
export const unlinkQr       = (id)          => fetch(`/api/qr-codes/${id}/unlink`, { method: 'PATCH' }).then(ok);
export const deleteQr       = (id)          => fetch(`/api/qr-codes/${id}`, { method: 'DELETE' }).then(ok);

// 예약
export const getReservations          = (status) => fetch(`/api/reservations${status ? '?status=' + status : ''}`).then(ok);
export const updateReservationStatus  = (id, status) => fetch(`/api/reservations/${id}/status`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status }) }).then(ok);

// 수리 통합 저장
export const createVisitFull = (d) => post('/api/visits/full', d);

// 방문
export const getVisitsByMotorcycle = (id) => fetch(`/api/visits/motorcycle/${id}`).then(ok);

// 수리항목 마스터
export const getRepairItems    = (all)  => fetch(`/api/repair-items${all ? '?all=1' : ''}`).then(ok);
export const addRepairItem     = (name) => post('/api/repair-items', { name });
export const deleteRepairItem  = (id)   => fetch(`/api/repair-items/${id}`, { method: 'DELETE' }).then(ok);
export const toggleRepairItem  = (id)   => fetch(`/api/repair-items/${id}/toggle`, { method: 'PATCH' }).then(ok);

// 예약항목 마스터
export const getReservationItems    = (all)  => fetch(`/api/reservation-items${all ? '?all=1' : ''}`).then(ok);
export const addReservationItem     = (name) => post('/api/reservation-items', { name });
export const deleteReservationItem  = (id)   => fetch(`/api/reservation-items/${id}`, { method: 'DELETE' }).then(ok);
export const toggleReservationItem  = (id)   => fetch(`/api/reservation-items/${id}/toggle`, { method: 'PATCH' }).then(ok);

// 수리 상세 내역 리포트
export const getRepairsReport       = (from, to) => fetch(`/api/repairs/report?from=${from}&to=${to}`).then(ok);
export const getRepairsReportExport = (from, to) => fetch(`/api/repairs/report/export?from=${from}&to=${to}`);

// 서버 정보
export const getServerInfo = () => fetch('/api/server-info').then(ok);
