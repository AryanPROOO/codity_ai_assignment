import { useQuery } from '@tanstack/react-query';
import Sidebar from '../components/Sidebar';
import { api } from '../api/client';
import { formatDistanceToNow } from 'date-fns';
import { Activity, CheckCircle, XCircle } from 'lucide-react';

interface Worker {
  id: string;
  name: string;
  status: string;
  lastHeartbeatAt?: string;
  jobsProcessed: number;
  jobsFailed: number;
  connectedAt: string;
}

const STATUS_DOT: Record<string, string> = {
  ACTIVE: 'bg-emerald-500',
  BUSY: 'bg-amber-500',
  IDLE: 'bg-blue-500',
  OFFLINE: 'bg-gray-400',
  ERROR: 'bg-red-500',
};

export default function Workers() {
  const { data: workers = [] } = useQuery({
    queryKey: ['workers'],
    queryFn: async () => {
      try {
        const res = await api.get('/workers');
        return res.data as Worker[];
      } catch {
        return [];
      }
    },
    refetchInterval: 5000,
  });

  const totalProcessed = workers.reduce((acc, w) => acc + w.jobsProcessed, 0);
  const totalFailed = workers.reduce((acc, w) => acc + w.jobsFailed, 0);

  return (
    <div className="flex h-screen bg-slate-50">
      <Sidebar />
      <main className="flex-1 overflow-auto p-8">
        <h1 className="text-2xl font-bold text-slate-900 mb-6">Workers</h1>
        <div className="grid grid-cols-3 gap-4 mb-8">
          {[
            {
              label: 'Active Workers',
              value: workers.filter((w) => w.status !== 'OFFLINE').length,
              icon: Activity,
            },
            { label: 'Total Processed', value: totalProcessed, icon: CheckCircle },
            { label: 'Total Failed', value: totalFailed, icon: XCircle },
          ].map((s) => (
            <div key={s.label} className="bg-white rounded-lg border p-4">
              <div className="flex items-center gap-3">
                <s.icon className="w-5 h-5 text-slate-400" />
                <div>
                  <p className="text-2xl font-bold text-slate-900">{String(s.value)}</p>
                  <p className="text-xs text-slate-500">{s.label}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
        <div className="bg-white rounded-lg border overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b">
                <th className="text-left px-4 py-2 font-medium text-slate-600">Name</th>
                <th className="text-left px-4 py-2 font-medium text-slate-600">Status</th>
                <th className="text-left px-4 py-2 font-medium text-slate-600">Jobs Processed</th>
                <th className="text-left px-4 py-2 font-medium text-slate-600">Jobs Failed</th>
                <th className="text-left px-4 py-2 font-medium text-slate-600">Connected</th>
                <th className="text-left px-4 py-2 font-medium text-slate-600">Last Heartbeat</th>
              </tr>
            </thead>
            <tbody>
              {workers.map((w) => (
                <tr key={w.id} className="border-b last:border-0">
                  <td className="px-4 py-3 font-medium text-slate-900">{w.name}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span
                        className={`w-2 h-2 rounded-full ${STATUS_DOT[w.status] || 'bg-gray-400'}`}
                      />
                      {w.status}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{String(w.jobsProcessed)}</td>
                  <td className="px-4 py-3 text-slate-600">{String(w.jobsFailed)}</td>
                  <td className="px-4 py-3 text-slate-600">
                    {formatDistanceToNow(new Date(w.connectedAt), { addSuffix: true })}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {w.lastHeartbeatAt
                      ? formatDistanceToNow(new Date(w.lastHeartbeatAt), { addSuffix: true })
                      : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {workers.length === 0 && (
            <div className="p-8 text-center text-slate-400">No workers registered.</div>
          )}
        </div>
      </main>
    </div>
  );
}
