'use client'

import {
  ClipboardList,
  Mail,
  Ticket,
  Calendar,
  Building2,
  CalendarDays,
  Flag,
  LayoutDashboard,
  ScrollText,
  Settings,
  Users,
} from '@/components/ui/icons'
import { AppShell, type NavGroup, type NavItem } from '@/components/layout/app-shell'

const groups: NavGroup[] = [
  {
    label: 'Workspace',
    items: [
      { href: '/admin', label: 'Overview', icon: LayoutDashboard, exact: true },
      { href: '/admin/users', label: 'Users', icon: Users },
      { href: '/admin/events', label: 'Events', icon: CalendarDays },
      { href: '/admin/organizations', label: 'Organizations', icon: Building2 },
    ],
  },
  {
    label: 'Review',
    items: [
      { href: '/admin/reports', label: 'Reports', icon: Flag },
      { href: '/admin/settlement', label: 'Settlement', icon: ClipboardList },
      { href: '/admin/payments', label: 'Ticket payments', icon: Ticket },
      { href: '/admin/support', label: 'Help desk', icon: Mail },
      { href: '/admin/planning', label: 'Planning requests', icon: Calendar },
    ],
  },
  {
    label: 'Platform',
    items: [
      { href: '/admin/audit-logs', label: 'Audit logs', icon: ScrollText },
      { href: '/admin/sources', label: 'Collection sources', icon: Settings },
      { href: '/admin/settings', label: 'Configuration', icon: Settings },
    ],
  },
]

const mobileTabs: NavItem[] = [
  { href: '/admin', label: 'Overview', icon: LayoutDashboard, exact: true },
  { href: '/admin/users', label: 'Users', icon: Users },
  { href: '/admin/events', label: 'Events', icon: CalendarDays },
  { href: '/admin/reports', label: 'Reports', icon: Flag },
]

/** Visible only to platform administrators; the API enforces the same rule on every /admin endpoint. */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppShell groups={groups} requireAdmin mobileTabs={mobileTabs}>
      {children}
    </AppShell>
  )
}
