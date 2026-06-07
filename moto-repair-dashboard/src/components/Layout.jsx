import { useState, useEffect, useRef } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { getReservations } from '../api';

const navCls = ({ isActive }) => `nav-link${isActive ? ' active' : ''}`;
const MOBILE_BP = 768;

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
  const [open, setOpen]         = useState(true);
  const [resCount, setResCount] = useState(0);
  const [toasts, setToasts]     = useState([]);
  const seenIdsRef = useRef(null);
  const navigate   = useNavigate();

  // 초기값 + 브레이크포인트 횡단 시 자동 조정
  useEffect(() => {
    let prevMobile = window.innerWidth < MOBILE_BP;
    setOpen(!prevMobile);

    const onResize = () => {
      const mobile = window.innerWidth < MOBILE_BP;
      if (mobile !== prevMobile) {
        prevMobile = mobile;
        setOpen(!mobile);
      }
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // 모바일에서 메뉴 선택 시 사이드바 닫기
  const closeOnMobile = () => {
    if (window.innerWidth < MOBILE_BP) setOpen(false);
  };

  const dismissToast = (id) =>
    setToasts(prev => prev.filter(t => t.id !== id));

  useEffect(() => {
    const poll = () =>
      getReservations('requested')
        .then(data => {
          setResCount(data.length);

          if (seenIdsRef.current === null) {
            seenIdsRef.current = new Set(data.map(r => r.id));
            return;
          }

          const newItems = data.filter(r => !seenIdsRef.current.has(r.id));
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
    <>
      {/* 항상 보이는 상단 바 — 햄버거 버튼 포함 */}
      <div className="topbar">
        <button
          className="hamburger-btn"
          onClick={() => setOpen(v => !v)}
          aria-label={open ? '메뉴 닫기' : '메뉴 열기'}
        >
          ☰
        </button>
        {!open && <span className="topbar-title">🔧 수리점 관리</span>}
      </div>

      <div className="layout">
        {/* 모바일 오버레이 — CSS로 모바일에서만 표시 */}
        {open && (
          <div className="sidebar-overlay" onClick={() => setOpen(false)} />
        )}

        <aside className={`sidebar${open ? '' : ' sidebar-closed'}`}>
          <div className="sidebar-brand">
            <div className="sidebar-brand-title">🔧 수리점 관리</div>
            <div className="sidebar-brand-sub">오토바이 수리점 대시보드</div>
          </div>
          <nav className="sidebar-nav">
            <div className="nav-section-label">메뉴</div>
            <NavLink to="/motorcycles" end className={navCls} onClick={closeOnMobile}>
              <span className="nav-icon">🏍</span> 오토바이 목록
            </NavLink>
            <NavLink to="/motorcycles/register" className={navCls} onClick={closeOnMobile}>
              <span className="nav-icon">➕</span> 오토바이 등록
            </NavLink>
            <NavLink to="/scan" className={navCls} onClick={closeOnMobile}>
              <span className="nav-icon">📷</span> QR 스캔
            </NavLink>
            <NavLink to="/repair-status" className={navCls} onClick={closeOnMobile}>
              <span className="nav-icon">🔧</span> 수리 현황
            </NavLink>
            <NavLink to="/reservations" className={navCls} onClick={closeOnMobile}>
              <span className="nav-icon">📋</span> 예약 요청
              {resCount > 0 && <span className="nav-badge">{resCount > 99 ? '99+' : resCount}</span>}
            </NavLink>
            <NavLink to="/consumables" end className={navCls} onClick={closeOnMobile}>
              <span className="nav-icon">📊</span> 소모품 현황
            </NavLink>
            <NavLink to="/repairs-report" className={navCls} onClick={closeOnMobile}>
              <span className="nav-icon">📋</span> 수리 상세 내역
            </NavLink>
            <NavLink to="/qr-codes" className={navCls} onClick={closeOnMobile}>
              <span className="nav-icon">🏷</span> QR 발급
            </NavLink>
            <NavLink to="/settings" className={navCls} onClick={closeOnMobile}>
              <span className="nav-icon">⚙</span> 시스템 설정
            </NavLink>
          </nav>
        </aside>

        <main className={`main-content${open ? '' : ' sidebar-closed'}`}>
          {children}
        </main>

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
    </>
  );
}
