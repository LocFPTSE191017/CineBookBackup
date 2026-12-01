import { Link } from '../lib/router'

const TABS = [
  { key: 'tickets', label: 'Vé của tôi', to: '/my-tickets' },
  { key: 'profile', label: 'Hồ sơ & mật khẩu', to: '/account' },
  { key: 'notifications', label: 'Thông báo', to: '/notifications' },
]

export default function AccountTabs({ active }) {
  return (
    <nav className="tabs" aria-label="Khu vực tài khoản">
      {TABS.map((tab) => (
        <Link
          key={tab.key}
          className={`tab ${active === tab.key ? 'active' : ''}`}
          to={tab.to}
          aria-current={active === tab.key ? 'page' : undefined}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  )
}
