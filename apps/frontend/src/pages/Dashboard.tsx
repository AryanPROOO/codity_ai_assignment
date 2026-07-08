import { useQuery } from '@tanstack/react-query';
import Sidebar from '../components/Sidebar';
import { api } from '../api/client';
import { Activity, LayoutList, FileText } from 'lucide-react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';

interface Queue {
  pendingJobs: number;
  name: string;
}
interface Job {
  status: string;
  createdAt: string;
  type: string;
}

function throughPut(jobs: Job[]) {
  const now = new Date();
  return Array.from({ length: 24 }, (_, i) => {
    const h = new Date(now.getTime() - (23 - i) * 3600000);
    const start = new Date(h);
    start.setMinutes(0, 0, 0);
    const end = new Date(start.getTime() + 3600000);
    const count = jobs.filter((j) => {
      const d = new Date(j.createdAt);
      return d >= start && d < end && j.status === 'COMPLETED';
    }).length;
    return { hour: h.getHours(), count };
  });
}

export default function Dashboard() {
  const { data: queues = [] } = useQuery({
    queryKey: ['queues'],
    queryFn: async () => (await api.get('/queues')).data as Queue[],
  });

  const { data: jobs = [] } = useQuery({
    queryKey: ['jobs'],
    queryFn: async () => (await api.get('/jobs')).data as Job[],
  });

  const totalJobs = jobs.length;
  const completed = jobs.filter((j) => j.status === 'COMPLETED').length;
  const failed = jobs.filter((j) => j.status === 'FAILED').length;
  const chartData = throughPut(jobs);

  return (
    <div className="flex h-screen bg-slate-50">
      <Sidebar />
      <main className="flex-1 overflow-auto p-8">
        <h1 className="text-2xl font-bold text-slate-900 mb-6">Dashboard</h1>

        <div className="grid grid-cols-4 gap-4 mb-8">
          {[
            { label: 'Total Jobs', value: totalJobs, icon: FileText, color: 'bg-blue-500' },
            { label: 'Completed', value: completed, icon: Activity, color: 'bg-emerald-500' },
            { label: 'Failed', value: failed, icon: Activity, color: 'bg-red-500' },
            {
              label: 'Active Queues',
              value: queues.length,
              icon: LayoutList,
              color: 'bg-indigo-500',
            },
          ].map((s) => (
            <div key={s.label} className="bg-white rounded-lg border p-4">
              <div className="flex items-center gap-3">
                <div
                  className={`w-10 h-10 rounded-lg ${s.color} bg-opacity-10 flex items-center justify-center`}
                >
                  <s.icon className={`w-5 h-5 ${s.color.replace('bg-', 'text-')}`} />
                </div>
                <div>
                  <p className="text-2xl font-bold text-slate-900">{s.value}</p>
                  <p className="text-xs text-slate-500">{s.label}</p>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="bg-white rounded-lg border p-6 mb-8">
          <h3 className="font-semibold text-slate-700 mb-4">Job Throughput (last 24 hours)</h3>
          <ResponsiveContainer width="100%" height={250}>
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="hour" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip />
              <Line type="monotone" dataKey="count" stroke="#4f46e5" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="bg-white rounded-lg border p-6">
            <h3 className="font-semibold text-slate-700 mb-4">Queue Health</h3>
            {queues.length === 0 ? (
              <p className="text-slate-400 text-sm">No queues</p>
            ) : (
              <div className="space-y-3">
                {queues.map((q) => (
                  <div
                    key={q.name}
                    className="flex items-center justify-between py-2 border-b last:border-0"
                  >
                    <span className="text-sm text-slate-600">{q.name}</span>
                    <span className="text-sm font-medium text-slate-900">
                      {String(q.pendingJobs)} pending
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
