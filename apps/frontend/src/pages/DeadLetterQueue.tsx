import { useQuery } from '@tanstack/react-query';
import Sidebar from '../components/Sidebar';
import { api } from '../api/client';
import { RefreshCw } from 'lucide-react';

interface DlqEntry {
  id: string;
  reason: string;
  retriesUsed: number;
  failedAt: string;
  queue: { name: string };
  job: { status: string };
}

export default function DeadLetterQueue() {
  const { data: entries = [], refetch } = useQuery({
    queryKey: ['dlq'],
    queryFn: async () => (await api.get('/dlq')).data as DlqEntry[],
  });

  const retry = async (entryId: string) => {
    await api.post(`/dlq/${entryId}/retry`);
    refetch();
  };

  return (
    <div className="flex h-screen bg-slate-50">
      <Sidebar />
      <main className="flex-1 overflow-auto p-8">
        <h1 className="text-2xl font-bold text-slate-900 mb-6">Dead Letter Queue</h1>
        <div className="bg-white rounded-lg border overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b">
                <th className="text-left px-4 py-2 font-medium text-slate-600">Entry ID</th>
                <th className="text-left px-4 py-2 font-medium text-slate-600">Queue</th>
                <th className="text-left px-4 py-2 font-medium text-slate-600">Reason</th>
                <th className="text-left px-4 py-2 font-medium text-slate-600">Retries</th>
                <th className="text-left px-4 py-2 font-medium text-slate-600">Failed At</th>
                <th className="text-right px-4 py-2 font-medium text-slate-600">Actions</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((e) => (
                <tr key={e.id} className="border-b last:border-b-0">
                  <td className="px-4 py-3 font-mono text-xs text-slate-600">
                    {e.id.slice(0, 12)}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{e.queue?.name || '—'}</td>
                  <td className="px-4 py-3 text-slate-600">{e.reason}</td>
                  <td className="px-4 py-3 text-slate-600">{e.retriesUsed}</td>
                  <td className="px-4 py-3 text-slate-600">
                    {new Date(e.failedAt).toLocaleString()}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => retry(e.id)}
                      className="text-indigo-600 hover:text-indigo-800 flex items-center gap-1 ml-auto"
                    >
                      <RefreshCw className="w-4 h-4" /> Retry
                    </button>
                  </td>
                </tr>
              ))}
              {entries.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-400">
                    No dead letter entries.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}
