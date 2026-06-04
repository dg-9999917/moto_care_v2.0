import { useState, useEffect, useRef } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { getReservations } from '../api';

const navCls = ({ isActive }) => `nav-link${isActive ? ' active' : ''}`;

// 토스트 카드 컴포넌트
function ToastItem({ toast, onDismiss, onNav }) {
  return (
    <div
      onClick={() => { onNav(); onDismiss(toast.id); }}
      style={{
        background: '#1e293b',
        color: '#f8fafc',
        borderRadius: 10,
        padding: '12px 16px',
        boxShadow: '0 4px 20px rgba(0,0,0,.3)',
        cursor: 'pointer',
        minWidth: 260,
        maxWidth: 340,
        userSelect: 'none',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
        <div>
          <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 3 }}>🔔 새 예약</div>
          <div style={{ fontSize: 13, color: '#94a3b8' }}>{toast.text}</div>
        </div>
        <button
          onClick={(e) => { e.stopPropagation(); onDismiss(toast.id); }}
          style={{
            background: 'none', border: 'none', color: '#64748b',
            cursor: 'pointer', fontSize: 16, padding: '0 2px', lineHeight: 1, flexShrink: 0,
          }}
        >×</button>
      </div>
    </div>
  );
}

export default function Layout({ children }) {
  const [resCount, setResCount] = useState(0);
  const [toasts, setToasts]     = useState([]);
  const seenIdsRef = useRef(null); // null = 첫 폴링 전 (baseline 수집 중)
  const navigate   = useNavigate();

  const dismissToast = (id) =>
    setToasts(prev => prev.filter(t => t.id !== id));

  useEffect(() => {
    const poll = () =>
      getReservations('requested')
        .then(data => {
          setResCount(data.length);

          if (seenIdsRef.current === null) {
            // 첫 로드: 기존 예약을 baseline 으로만 기록. 토스트 없음.
            seenIdsRef.current = new Set(data.map(r => r.id));
            return;
          }

          // 이전에 없던 새 예약만 추출
          const newItems = data.filter(r => !seenIdsRef.current.has(r.id));

          // seen IDs 갱신 (현재 requested 목록으로)
          seenIdsRef.current = new Set(data.map(r => r.id));

          if (newItems.length === 0) return;

          const now = Date.now();
          const newToasts = newItems.map((r, i) => ({
            id: now + i,
            text: `${r.license_plate} · ${r.item}`,
            motorcycleId: r.motorcycle_id,
          }));

          setToasts(prev => [...prev, ...newToasts]);
          newToasts.forEach(t => {
            const tid = t.id;
            setTimeout(() => setToasts(prev => prev.filter(x => x.id !== tid)), 6000);
          });
        })
        .catch(() => {});

    poll();
    const timer = setInterval(poll, 5000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="sidebar-brand-title">🔧 수리점 관리</div>
          <div className="sidebar-brand-sub">오토바이 수리점 대시보드</div>
        </div>
        <nav className="sidebar-nav">
          <div className="nav-section-label">메뉴</div>
          <NavLink to="/motorcycles" end className={navCls}>
            <span className="nav-icon">🏍</span> 오토바이 목록
          </NavLink>
          <NavLink to="/motorcycles/register" className={navCls}>
            <span className="nav-icon">➕</span> 오토바이 등록
          </NavLink>
          <NavLink to="/scan" className={navCls}>
            <span className="nav-icon">📷</span> QR 스캔
          </NavLink>
          <NavLink to="/repair-status" className={navCls}>
            <span className="nav-icon">🔧</span> 수리 현황
          </NavLink>
          <NavLink to="/reservations" className={navCls}>
            <span className="nav-icon">📋</span> 예약 요청
            {resCount > 0 && <span className="nav-badge">{resCount > 99 ? '99+' : resCount}</span>}
          </NavLink>
          <NavLink to="/consumables" end className={navCls}>
            <span className="nav-icon">📊</span> 소모품 현황
          </NavLink>
          <NavLink to="/repairs-report" className={navCls}>
            <span className="nav-icon">📋</span> 수리 상세 내역
          </NavLink>
          <NavLink to="/qr-codes" className={navCls}>
            <span className="nav-icon">🏷</span> QR 발급
          </NavLink>
          <NavLink to="/settings" className={navCls}>
            <span className="nav-icon">⚙</span> 시스템 설정
          </NavLink>
        </nav>
      </aside>
      <main className="main-content">{children}</main>

      {/* 토스트 컨테이너 — 우측 하단 고정, 아래에서 위로 쌓임 */}
      {toasts.length > 0 && (
        <div style={{
          position: 'fixed',
          bottom: 24,
          right: 24,
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
          zIndex: 9999,
          pointerEvents: 'none',
        }}>
          {toasts.map(t => (
            <div key={t.id} style={{ pointerEvents: 'auto' }}>
              <ToastItem
                toast={t}
                onDismiss={dismissToast}
                onNav={() => navigate('/reservations')}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
