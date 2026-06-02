import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { registerMotorcycle, getQrCodes, linkQr } from '../api';
import { onPhoneChange, isValidPhone } from '../utils/format';

const INITIAL = { license_plate: '', model_name: '', owner_name: '', contact: '', memo: '' };

// ── QR 피커 ──────────────────────────────────────────────────────────
function QrPicker({ value, onChange, disabled }) {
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
    <div ref={wrapRef} style={{ position: 'relative' }}>
      <input
        className="form-input"
        type="number"
        min="1"
        value={value}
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

// ── 필수 검증 ─────────────────────────────────────────────────────────
function validate(form) {
  const errs = {};
  if (!form.license_plate.trim()) errs.license_plate = '필수 항목입니다.';
  if (!form.model_name.trim())    errs.model_name    = '필수 항목입니다.';
  if (!form.owner_name.trim())    errs.owner_name    = '필수 항목입니다.';
  if (!form.contact.trim())       errs.contact       = '필수 항목입니다.';
  else if (!isValidPhone(form.contact)) errs.contact = '연락처를 정확히 입력해 주세요. (예: 010-1234-5678)';
  return errs;
}

// ── 메인 컴포넌트 ────────────────────────────────────────────────────
export default function MotorcycleRegister() {
  const [form, setForm]         = useState(INITIAL);
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitted, setSubmitted]     = useState(false);
  const [qrId, setQrId]         = useState('');
  const [loading, setLoading]   = useState(false);
  const [error, setError]       = useState(null);
  const [qrWarn, setQrWarn]     = useState(null);
  const [success, setSuccess]   = useState(false);
  const navigate = useNavigate();

  const onChange = (e) => {
    let val = e.target.value;
    if (e.target.name === 'contact') val = onPhoneChange(val);
    const next = { ...form, [e.target.name]: val };
    setForm(next);
    if (submitted) setFieldErrors(validate(next));
  };

  const inputStyle = (field) => ({
    borderColor: submitted && fieldErrors[field] ? '#dc2626' : '',
  });

  const ErrMsg = ({ field }) =>
    submitted && fieldErrors[field]
      ? <p style={{ color: '#dc2626', fontSize: 12, marginTop: 4 }}>{fieldErrors[field]}</p>
      : null;

  const onSubmit = async (e) => {
    e.preventDefault();
    const errs = validate(form);
    setFieldErrors(errs);
    setSubmitted(true);
    if (Object.keys(errs).length > 0) return;

    setLoading(true);
    setError(null);
    setQrWarn(null);
    try {
      const moto = await registerMotorcycle(form);

      if (qrId) {
        try {
          await linkQr(Number(qrId), moto.id);
        } catch (linkErr) {
          setQrWarn(
            linkErr?.error === '이미 연결된 QR입니다.'
              ? `차량은 등록되었지만 QR #${qrId}은 이미 다른 차량에 연결되어 있습니다. 상세 화면에서 다시 연결하세요.`
              : `차량은 등록되었지만 QR 연결에 실패했습니다. 상세 화면에서 다시 연결하세요.`
          );
          setTimeout(() => navigate(`/motorcycles/${moto.id}`), 3000);
          return;
        }
      }

      setSuccess(true);
      setTimeout(() => navigate(`/motorcycles/${moto.id}`), 1500);
    } catch (err) {
      setError(err?.error || '등록에 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">오토바이 등록</h1>
          <p className="page-sub">새 오토바이 정보를 입력하세요</p>
        </div>
      </div>

      <div className="form-wrap">
        {success && <div className="alert alert-success">등록 완료! 상세 페이지로 이동합니다...</div>}
        {qrWarn && (
          <div className="alert" style={{ background: '#fffbeb', border: '1px solid #fde68a',
            color: '#92400e', borderRadius: 8, padding: '12px 16px', marginBottom: 12 }}>
            ⚠️ {qrWarn}
          </div>
        )}
        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={onSubmit} noValidate>
          <div className="form-group">
            <label className="form-label">번호판 <span className="required">*</span></label>
            <input className="form-input" name="license_plate" value={form.license_plate}
              onChange={onChange} placeholder="예: 서울12가3456" style={inputStyle('license_plate')} />
            <ErrMsg field="license_plate" />
          </div>

          <div className="form-group">
            <label className="form-label">모델명 <span className="required">*</span></label>
            <input className="form-input" name="model_name" value={form.model_name}
              onChange={onChange} placeholder="예: Honda CB500F" style={inputStyle('model_name')} />
            <ErrMsg field="model_name" />
          </div>

          <div className="form-group">
            <label className="form-label">소유자 이름 <span className="required">*</span></label>
            <input className="form-input" name="owner_name" value={form.owner_name}
              onChange={onChange} placeholder="예: 홍길동" style={inputStyle('owner_name')} />
            <ErrMsg field="owner_name" />
          </div>

          <div className="form-group">
            <label className="form-label">연락처 <span className="required">*</span></label>
            <input className="form-input" name="contact" value={form.contact}
              onChange={onChange} placeholder="예: 010-1234-5678"
              inputMode="numeric" style={inputStyle('contact')} />
            <ErrMsg field="contact" />
          </div>

          <div className="form-group">
            <label className="form-label">메모</label>
            <textarea className="form-input" name="memo" value={form.memo}
              onChange={onChange} placeholder="특이사항 등 (선택)" rows={2} />
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">
              연결할 QR{' '}
              <span style={{ color: 'var(--text-muted)', fontWeight: 400, fontSize: 12 }}>(선택)</span>
            </label>
            <QrPicker value={qrId} onChange={setQrId} disabled={loading || success || !!qrWarn} />
            {qrId && !success && !qrWarn && (
              <div style={{ marginTop: 6, fontSize: 13, color: '#2563eb', display: 'flex',
                alignItems: 'center', gap: 6 }}>
                ✓ QR #{qrId} 선택됨
                <button type="button" onClick={() => setQrId('')}
                  style={{ background: 'none', border: 'none', color: '#94a3b8',
                    cursor: 'pointer', fontSize: 12, padding: '0 2px' }}>
                  ✕ 취소
                </button>
              </div>
            )}
          </div>

          <div className="form-actions" style={{ marginTop: 20 }}>
            <button type="submit" className="btn btn-primary" disabled={loading || success || !!qrWarn}>
              {loading ? '등록 중...' : '등록하기'}
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => navigate('/motorcycles')}>
              취소
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
