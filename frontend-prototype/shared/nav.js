/**
 * Shared sidebar navigation component — Hotel PMS prototype
 * Usage: set window.ACTIVE_PAGE before including this script.
 */
(function () {
  const user = JSON.parse(
    sessionStorage.getItem('hotel_user') ||
    '{"name":"Nguyễn Văn An","role":"RECEPTIONIST"}'
  );

  const GROUPS = [
    {
      items: [
        { id: 'dashboard',    icon: 'fa-gauge-high',         label: 'Tổng quan',              href: '02-dashboard.html' },
      ],
    },
    {
      label: 'Booking',
      items: [
        { id: 'booking-new',  icon: 'fa-calendar-plus',      label: 'Đặt phòng mới',          href: '03-booking-search.html' },
        { id: 'booking-list', icon: 'fa-list-ul',            label: 'Danh sách booking',      href: '04-booking-list.html' },
        { id: 'checkin',      icon: 'fa-right-to-bracket',   label: 'Check-in',               href: '05-checkin.html' },
      ],
    },
    {
      label: 'Lưu trú',
      items: [
        { id: 'stay',         icon: 'fa-users',              label: 'Đoàn lưu trú',           href: '06-stay.html' },
        { id: 'rooms',        icon: 'fa-door-open',          label: 'Quản lý phòng',          href: '08-rooms.html' },
      ],
    },
    {
      label: 'Thanh toán',
      items: [
        { id: 'checkout',     icon: 'fa-right-from-bracket', label: 'Check-out & Thanh toán', href: '07-checkout.html' },
        { id: 'debts',        icon: 'fa-file-invoice-dollar',label: 'Công nợ',                href: '09-debts.html' },
      ],
    },
    {
      label: 'Báo cáo',
      items: [
        { id: 'reports',      icon: 'fa-chart-bar',          label: 'Báo cáo lưu trú',        href: '10-reports.html' },
      ],
    },
    {
      label: 'Quản trị',
      items: [
        { id: 'users',        icon: 'fa-users-gear',         label: 'Người dùng',             href: '13-users.html' },
        { id: 'roles',        icon: 'fa-user-shield',        label: 'Vai trò & Phân quyền',   href: '12-roles.html' },
        { id: 'features',     icon: 'fa-shield-halved',      label: 'Chức năng & Quyền',      href: '11-features.html' },
        { id: 'audit-log',    icon: 'fa-scroll',             label: 'Lịch sử hoạt động',      href: '15-audit-log.html' },
      ],
    },
    {
      label: 'Cấu hình',
      items: [
        { id: 'room-types',   icon: 'fa-layer-group',        label: 'Loại phòng',             href: '17-room-types.html' },
        { id: 'rates',        icon: 'fa-tags',               label: 'Cấu hình giá',           href: '18-rates.html' },
        { id: 'shifts',       icon: 'fa-clock-rotate-left',  label: 'Ca trực',                href: '19-shifts.html' },
        { id: 'settings',     icon: 'fa-sliders',            label: 'Cài đặt hệ thống',       href: '16-settings.html' },
      ],
    },
  ];

  const active = window.ACTIVE_PAGE || 'dashboard';

  // ── build HTML ──────────────────────────────────────────────
  let html = `
    <div style="padding:20px 16px 16px; border-bottom:1px solid rgba(255,255,255,.1);">
      <div style="display:flex;align-items:center;gap:10px;">
        <div style="width:36px;height:36px;border-radius:10px;display:flex;align-items:center;justify-content:center;
                    background:rgba(201,168,76,.18);border:1px solid rgba(201,168,76,.4);flex-shrink:0;">
          <i class="fa-solid fa-hotel" style="color:#c9a84c;font-size:15px;"></i>
        </div>
        <div>
          <div style="color:#fff;font-weight:700;font-size:14px;line-height:1.2;">Hotel PMS</div>
          <div style="color:rgba(255,255,255,.4);font-size:11px;">Quản lý khách sạn</div>
        </div>
      </div>
    </div>

    <nav style="flex:1;overflow-y:auto;padding:8px 10px;">
  `;

  GROUPS.forEach(group => {
    if (group.label) {
      html += `<div style="color:rgba(255,255,255,.3);font-size:10px;font-weight:700;
                           text-transform:uppercase;letter-spacing:.08em;
                           padding:14px 10px 4px;">${group.label}</div>`;
    }
    group.items.forEach(item => {
      const isActive = active === item.id;
      const bgStyle  = isActive
        ? 'background:rgba(201,168,76,.18);border:1px solid rgba(201,168,76,.35);'
        : 'background:transparent;border:1px solid transparent;';
      const iconColor = isActive ? '#c9a84c' : 'rgba(255,255,255,.45)';
      const textColor = isActive ? '#fff'    : 'rgba(255,255,255,.65)';
      const fontW     = isActive ? '600'     : '400';

      html += `
        <a href="${item.href}" class="nav-link"
           style="${bgStyle}display:flex;align-items:center;gap:10px;
                  padding:9px 10px;border-radius:8px;margin-bottom:2px;
                  text-decoration:none;transition:all .15s;">
          <i class="fa-solid ${item.icon}"
             style="color:${iconColor};width:16px;text-align:center;font-size:13px;flex-shrink:0;"></i>
          <span style="color:${textColor};font-size:13px;font-weight:${fontW};">${item.label}</span>
        </a>
      `;
    });
  });

  const roleLabel = user.role === 'MANAGER' ? 'Quản lý' : 'Lễ tân';
  const roleIcon  = user.role === 'MANAGER' ? 'fa-crown' : 'fa-user-tie';

  html += `
    </nav>

    <div style="padding:8px 10px 12px;border-top:1px solid rgba(255,255,255,.1);">
      <div style="display:flex;align-items:center;gap:9px;padding:9px 10px;border-radius:8px;
                  background:rgba(255,255,255,.06);">
        <div style="width:30px;height:30px;border-radius:50%;display:flex;align-items:center;justify-content:center;
                    background:rgba(201,168,76,.2);flex-shrink:0;">
          <i class="fa-solid ${roleIcon}" style="color:#c9a84c;font-size:11px;"></i>
        </div>
        <div style="flex:1;min-width:0;">
          <div style="color:#fff;font-size:12px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
            ${user.name}
          </div>
          <div style="color:rgba(255,255,255,.4);font-size:11px;">${roleLabel}</div>
        </div>
        <a href="14-profile.html" title="Trang cá nhân"
           style="color:rgba(255,255,255,.35);text-decoration:none;padding:4px;transition:color .15s;margin-right:2px;"
           onmouseover="this.style.color='rgba(255,255,255,.8)'"
           onmouseout="this.style.color='rgba(255,255,255,.35)'">
          <i class="fa-solid fa-gear" style="font-size:13px;"></i>
        </a>
        <a href="01-login.html" title="Đăng xuất"
           style="color:rgba(255,255,255,.35);text-decoration:none;padding:4px;transition:color .15s;"
           onmouseover="this.style.color='rgba(255,255,255,.8)'"
           onmouseout="this.style.color='rgba(255,255,255,.35)'">
          <i class="fa-solid fa-right-from-bracket" style="font-size:13px;"></i>
        </a>
      </div>
    </div>
  `;

  // ── inject ──────────────────────────────────────────────────
  const el = document.getElementById('sidebar');
  if (el) el.innerHTML = html;

  // ── hover effect for non-active links ──────────────────────
  document.querySelectorAll('.nav-link').forEach(a => {
    if (!a.style.background.includes('rgba(201')) {
      a.addEventListener('mouseover', () => {
        a.style.background = 'rgba(255,255,255,.07)';
      });
      a.addEventListener('mouseout', () => {
        a.style.background = 'transparent';
      });
    }
  });
})();
