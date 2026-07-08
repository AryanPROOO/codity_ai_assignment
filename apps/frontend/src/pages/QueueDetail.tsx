import { useParams, useNavigate, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import Sidebar from '../components/Sidebar';
import { api } from '../api/client';
import { format } from 'date-fns';
import { ArrowLeft, XCircle } from 'lucide-react';

interface QueueInfo {
  id: string;
  name: string;
  description?: string;
  isPaused: boolean;
  priority: number;
  maxConcurrency: number;
  maxRetries: number;
  retryDelayMs: number;
  retryStrategy: string;
  createdAt: string;
}

interface Job {
  id: string;
  status: string;
  type: string;
  priority: number;
  createdAt: string;
  claimedAt?: string;
  startedAt?: string;
  finishedAt?: string;
  errorMessage?: string;
  queue: { name: string };
  creator: { name: string };
  executions: Array<{ attempt: number; status: string; startedAt?: string; finishedAt?: string }>;
}

const STATUS_COLORS: Record<string, string> = {
  QUEUED: 'bg-slate-100 text-slate-700',
  SCHEDULED: 'bg-blue-100 text-blue-700',
  CLAIMED: 'bg-amber-100 text-amber-700',
  RUNNING: 'bg-purple-100 text-purple-700',
  COMPLETED: 'bg-emerald-100 text-emerald-700',
  FAILED: 'bg-red-100 text-red-700',
  CANCELLED: 'bg-gray-100 text-gray-700',
};

export default function QueueDetail() {
  const { queueId } = useParams();
  const navigate = useNavigate();
  const [statusFilter, setStatusFilter] = useState<string>('');

  const { data: queue } = useQuery({
    queryKey: ['queue', queueId],
    queryFn: async () => {
      const res = await api.get('/queues');
      return res.data.find((q: QueueInfo) => q.id === queueId);
    },
  });

  const { data: jobs = [], refetch } = useQuery({
    queryKey: ['jobs', 'queue', queueId],
    queryFn: async () => {
      const res = await api.get('/jobs', { params: { queueId } });
      return res.data as Job[];
    },
  });

  const filtered = statusFilter ? jobs.filter((j) => j.status === statusFilter) : jobs;

  const handleCancel = async (id: string) => {
    await api.post(`/jobs/${id}/cancel`);
    refetch();
  };

  if (!queue) return <div className="p-8 text-slate-500">Loading...</div>;

  return (
    <div className="flex h-screen bg-slate-50">
      <Sidebar />
      <main className="flex-1 overflow-auto p-8">
        <div className="flex items-center gap-3 mb-6">
          <button
            onClick={() => navigate('/queues')}
            className="text-slate-500 hover:text-slate-700"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-2xl font-bold text-slate-900">{queue.name}</h1>
          <span
            className={`px-2 py-1 rounded-full text-xs ${queue.isPaused ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'}`}
          >
            {queue.isPaused ? 'Paused' : 'Active'}
          </span>
        </div>

        <div className="grid grid-cols-4 gap-4 mb-6">
          {[
            { label: 'Priority', value: queue.priority },
            { label: 'Max Concurrency', value: queue.maxConcurrency },
            { label: 'Max Retries', value: queue.maxRetries },
            { label: 'Retry Delay', value: `${queue.retryDelayMs}ms` },
          ].map((s) => (
            <div key={s.label} className="bg-white rounded-lg border p-4">
              <p className="text-xs text-slate-500 mb-1">{s.label}</p>
              <p className="text-lg font-semibold text-slate-900">{String(s.value)}</p>
            </div>
          ))}
        </div>

        <div className="flex items-center gap-3 mb-4">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 border rounded-md text-sm"
          >
            <option value="">All Jobs</option>
            {['QUEUED', 'SCHEDULED', 'CLAIMED', 'RUNNING', 'COMPLETED', 'FAILED', 'CANCELLED'].map(
              (s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              )
            )}
          </select>
        </div>

        <div className="bg-white rounded-lg border overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b">
                <th className="text-left px-4 py-2 font-medium text-slate-600">Job ID</th>
                <th className="text-left px-4 py-2 font-medium text-slate-600">Type</th>
                <th className="text-left px-4 py-2 font-medium text-slate-600">Status</th>
                <th className="text-left px-4 py-2 font-medium text-slate-600">Priority</th>
                <th className="text-left px-4 py-2 font-medium text-slate-600">Created</th>
                <th className="text-left px-4 py-2 font-medium text-slate-600">Created By</th>
                <th className="text-right px-4 py-2 font-medium text-slate-600">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((j) => (
                <tr key={j.id} className="border-b last:border-b-0">
                  <td className="px-4 py-3">
                    <Link
                      to={`/jobs`}
                      className="text-indigo-600 hover:underline font-mono text-xs"
                    >
                      {j.id.slice(0, 8)}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{j.type}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs ${STATUS_COLORS[j.status] || 'bg-gray-100'}`}
                    >
                      {j.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{j.priority}</td>
                  <td className="px-4 py-3 text-slate-600">
                    {format(new Date(j.createdAt), 'MMM dd HH:mm')}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{j.creator?.name || '—'}</td>
                  <td className="px-4 py-3 text-right">
                    {j.status === 'QUEUED' && (
                      <button
                        onClick={() => handleCancel(j.id)}
                        className="text-red-500 hover:text-red-700"
                      >
                        <XCircle className="w-4 h-4" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtered.length === 0 && (
            <div className="p-6 text-center text-slate-400">No jobs found.</div>
          )}
        </div>
      </main>
    </div>
  );
}
