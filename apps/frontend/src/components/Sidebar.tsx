import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  LayoutList,
  FileText,
  Users,
  LogOut,
  Server,
  AlertTriangle,
  PlusCircle,
} from 'lucide-react';
import { useAuthStore } from '../store/authStore';

const navItems = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/queues', label: 'Queues', icon: LayoutList },
  { to: '/jobs', label: 'Jobs', icon: FileText },
  { to: '/jobs/create', label: 'Create Job', icon: PlusCircle },
  { to: '/workers', label: 'Workers', icon: Users },
  { to: '/dlq', label: 'Dead Letter Queue', icon: AlertTriangle },
];

export default function Sidebar() {
  const { user, logout } = useAuthStore();

  return (
    <aside className="w-64 bg-slate-900 text-white flex flex-col h-screen flex-shrink-0">
      <div className="p-4 border-b border-slate-700">
        <div className="flex items-center gap-2">
          <Server className="w-6 h-6 text-indigo-400" />
          <span className="text-lg font-bold">Scheduler</span>
        </div>
      </div>
      <nav className="flex-1 p-3 space-y-1">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors ${
                isActive ? 'bg-slate-800 text-indigo-400' : 'text-slate-300 hover:bg-slate-800'
              }`
            }
          >
            <item.icon className="w-4 h-4" />
            {item.label}
          </NavLink>
        ))}
      </nav>
      <div className="p-4 border-t border-slate-700">
        <div className="flex items-center gap-3 mb-3">
          <div className="w-8 h-8 rounded-full bg-indigo-600 flex items-center justify-center text-sm font-semibold">
            {user?.name?.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-medium truncate">{user?.name}</p>
            <p className="text-xs text-slate-400 truncate">{user?.email}</p>
          </div>
        </div>
        <button
          onClick={logout}
          className="flex items-center gap-2 text-sm text-slate-400 hover:text-white transition-colors"
        >
          <LogOut className="w-4 h-4" />
          Sign out
        </button>
      </div>
    </aside>
  );
}
