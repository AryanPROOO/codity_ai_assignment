import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import Sidebar from '../components/Sidebar';
import { api } from '../api/client';
import { format } from 'date-fns';
import { Link } from 'react-router-dom';

const STATUS_COLORS: Record<string, string> = {
  QUEUED: 'bg-slate-100 text-slate-700',
  SCHEDULED: 'bg-blue-100 text-blue-700',
  CLAIMED: 'bg-amber-100 text-amber-700',
  RUNNING: 'bg-purple-100 text-purple-700',
  COMPLETED: 'bg-emerald-100 text-emerald-700',
  FAILED: 'bg-red-100 text-red-700',
  CANCELLED: 'bg-gray-100 text-gray-700',
};

interface Job {
  id: string;
  status: string;
  type: string;
  priority: number;
  createdAt: string;
  errorMessage?: string;
  queue: { name: string };
}

export default function Jobs() {
  const [status, setStatus] = useState('');
  const [type, setType] = useState('');
  const { data: jobs = [], isLoading } = useQuery({
    queryKey: ['jobs', status, type],
    queryFn: async () => {
      const params: Record<string, string> = {};
      if (status) params.status = status;
      if (type) params.type = type;
      const res = await api.get('/jobs', { params });
      return res.data as Job[];
    },
  });

  const display = status || type ? jobs : jobs.slice(0, 50);

  return (
    <div className="flex h-screen bg-slate-50">
      <Sidebar />
      <main className="flex-1 overflow-auto p-8">
        <h1 className="text-2xl font-bold text-slate-900 mb-6">All Jobs</h1>
        <div className="flex gap-3 mb-4">
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="px-3 py-2 border rounded-md text-sm"
          >
            <option value="">All Statuses</option>
            {['QUEUED', 'SCHEDULED', 'CLAIMED', 'RUNNING', 'COMPLETED', 'FAILED', 'CANCELLED'].map(
              (s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              )
            )}
          </select>
          <select
            value={type}
            onChange={(e) => setType(e.target.value)}
            className="px-3 py-2 border rounded-md text-sm"
          >
            <option value="">All Types</option>
            {['IMMEDIATE', 'DELAYED', 'SCHEDULED', 'CRON', 'BATCH'].map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
        <div className="bg-white rounded-lg border overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b">
                <th className="text-left px-4 py-2 font-medium text-slate-600">Job ID</th>
                <th className="text-left px-4 py-2 font-medium text-slate-600">Queue</th>
                <th className="text-left px-4 py-2 font-medium text-slate-600">Status</th>
                <th className="text-left px-4 py-2 font-medium text-slate-600">Type</th>
                <th className="text-left px-4 py-2 font-medium text-slate-600">Priority</th>
                <th className="text-left px-4 py-2 font-medium text-slate-600">Created</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i} className="border-b last:border-b-0">
                    <td className="px-4 py-3" colSpan={6}>
                      <div className="h-4 bg-slate-100 rounded w-2/3" />
                    </td>
                  </tr>
                ))
              ) : display.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-400">
                    No jobs found.
                  </td>
                </tr>
              ) : (
                display.map((j) => (
                  <tr key={j.id} className="border-b last:border-b-0">
                    <td className="px-4 py-3">
                      <Link
                        to={`/jobs`}
                        className="text-indigo-600 hover:underline font-mono text-xs"
                      >
                        {j.id.slice(0, 12)}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{j.queue?.name || '—'}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs ${STATUS_COLORS[j.status] || 'bg-gray-100'}`}
                      >
                        {j.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{j.type}</td>
                    <td className="px-4 py-3 text-slate-600">{j.priority}</td>
                    <td className="px-4 py-3 text-slate-600">
                      {format(new Date(j.createdAt), 'MMM dd HH:mm')}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}
