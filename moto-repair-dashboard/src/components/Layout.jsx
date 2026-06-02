import { useState, useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import { getReservations } from '../api';

const navCls = ({ isActive }) => `nav-link${isActive ? ' active' : ''}`;

export default function Layout({ children }) {
  const [resCount, setResCount] = useState(0);

  useEffect(() => {
    const poll = () =>
      getReservations('requested')
        .then(d => setResCount(d.length))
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
          <NavLink to="/reservations" className={navCls}>
            <span className="nav-icon">📋</span> 예약 요청
            {resCount > 0 && <span className="nav-badge">{resCount > 99 ? '99+' : resCount}</span>}
          </NavLink>
          <NavLink to="/consumables" end className={navCls}>
            <span className="nav-icon">📊</span> 소모품 현황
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
    </div>
  );
}
