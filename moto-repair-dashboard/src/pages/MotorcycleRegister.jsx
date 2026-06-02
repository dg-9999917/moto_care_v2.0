import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { registerMotorcycle } from '../api';

const INITIAL = { license_plate: '', model_name: '', owner_name: '', contact: '', memo: '' };

export default function MotorcycleRegister() {
  const [form, setForm]       = useState(INITIAL);
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState(null);
  const [success, setSuccess] = useState(false);
  const navigate = useNavigate();

  const onChange = (e) =>
    setForm(f => ({ ...f, [e.target.name]: e.target.value }));

  const onSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const moto = await registerMotorcycle(form);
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
        {success && (
          <div className="alert alert-success">
            등록 완료! 상세 페이지로 이동합니다...
          </div>
        )}
        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={onSubmit}>
          <div className="form-group">
            <label className="form-label">
              번호판 <span className="required">*</span>
            </label>
            <input
              className="form-input"
              name="license_plate"
              value={form.license_plate}
              onChange={onChange}
              placeholder="예: 서울12가3456"
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">
              모델명 <span className="required">*</span>
            </label>
            <input
              className="form-input"
              name="model_name"
              value={form.model_name}
              onChange={onChange}
              placeholder="예: Honda CB500F"
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">
              소유자 이름 <span className="required">*</span>
            </label>
            <input
              className="form-input"
              name="owner_name"
              value={form.owner_name}
              onChange={onChange}
              placeholder="예: 홍길동"
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">
              연락처 <span className="required">*</span>
            </label>
            <input
              className="form-input"
              name="contact"
              value={form.contact}
              onChange={onChange}
              placeholder="예: 010-1234-5678"
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">메모</label>
            <textarea
              className="form-input"
              name="memo"
              value={form.memo}
              onChange={onChange}
              placeholder="특이사항 등 (선택)"
              rows={2}
            />
          </div>

          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={loading || success}>
              {loading ? '등록 중...' : '등록하기'}
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => navigate('/motorcycles')}
            >
              취소
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
