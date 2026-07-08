import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import Sidebar from '../components/Sidebar';
import { api } from '../api/client';
import { ArrowLeft, Send } from 'lucide-react';

interface Queue {
  id: string;
  name: string;
}

export default function CreateJob() {
  const navigate = useNavigate();
  const [queueId, setQueueId] = useState('');
  const [type, setType] = useState('IMMEDIATE');
  const [payload, setPayload] = useState('{}');
  const [priority, setPriority] = useState(0);
  const [maxRetries, setMaxRetries] = useState(3);
  const [retryDelayMs, setRetryDelayMs] = useState(5000);
  const [retryStrategy, setRetryStrategy] = useState('FIXED');
  const [maxBackoffMs, setMaxBackoffMs] = useState(60000);
  const [delayMs, setDelayMs] = useState(0);
  const [scheduledAt, setScheduledAt] = useState('');
  const [cronExpr, setCronExpr] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const { data: queues = [] } = useQuery({
    queryKey: ['queues'],
    queryFn: async () => (await api.get('/queues')).data as Queue[],
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      let parsedPayload: Record<string, unknown> = {};
      try {
        parsedPayload = JSON.parse(payload);
      } catch {
        setError('Invalid JSON payload');
        setLoading(false);
        return;
      }

      const body: Record<string, unknown> = {
        type,
        queueName: queues.find((q) => q.id === queueId)?.name,
        payload: parsedPayload,
        priority,
        maxRetries,
        retryDelayMs,
        retryStrategy,
        maxBackoffMs,
      };
      if (type === 'DELAYED')
        body.runAfterAt = new Date(Date.now() + Number(delayMs)).toISOString();
      if (type === 'SCHEDULED') body.scheduledAt = scheduledAt;
      if (type === 'CRON') body.cronExpr = cronExpr;

      await api.post('/jobs', body);
      navigate('/jobs');
    } catch (err: any) {
      setError(err.message || 'Failed to enqueue job');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex h-screen bg-slate-50">
      <Sidebar />
      <main className="flex-1 overflow-auto p-8">
        <div className="flex items-center gap-3 mb-6">
          <button onClick={() => navigate('/jobs')} className="text-slate-500 hover:text-slate-700">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="text-2xl font-bold text-slate-900">Create Job</h1>
        </div>

        <div className="max-w-2xl bg-white rounded-lg border p-6">
          {error && <div className="bg-red-50 text-red-600 text-sm p-3 rounded mb-4">{error}</div>}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Queue</label>
              <select
                value={queueId}
                onChange={(e) => setQueueId(e.target.value)}
                required
                className="w-full px-3 py-2 border rounded-md"
              >
                <option value="">Select queue</option>
                {queues.map((q) => (
                  <option key={q.id} value={q.id}>
                    {q.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Type</label>
                <select
                  value={type}
                  onChange={(e) => setType(e.target.value)}
                  className="w-full px-3 py-2 border rounded-md"
                >
                  {['IMMEDIATE', 'DELAYED', 'SCHEDULED', 'CRON', 'BATCH'].map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Priority</label>
                <input
                  type="number"
                  min={0}
                  value={priority}
                  onChange={(e) => setPriority(Number(e.target.value))}
                  className="w-full px-3 py-2 border rounded-md"
                />
              </div>
            </div>

            {type === 'DELAYED' && (
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Delay (ms)</label>
                <input
                  type="number"
                  min={0}
                  value={delayMs}
                  onChange={(e) => setDelayMs(Number(e.target.value))}
                  className="w-full px-3 py-2 border rounded-md"
                />
              </div>
            )}

            {type === 'SCHEDULED' && (
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Scheduled At
                </label>
                <input
                  type="datetime-local"
                  value={scheduledAt}
                  onChange={(e) => setScheduledAt(e.target.value)}
                  className="w-full px-3 py-2 border rounded-md"
                />
              </div>
            )}

            {type === 'CRON' && (
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Cron Expression
                </label>
                <input
                  type="text"
                  value={cronExpr}
                  onChange={(e) => setCronExpr(e.target.value)}
                  placeholder="*/5 * * * *"
                  className="w-full px-3 py-2 border rounded-md"
                />
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Payload (JSON)
              </label>
              <textarea
                value={payload}
                onChange={(e) => setPayload(e.target.value)}
                rows={4}
                className="w-full px-3 py-2 border rounded-md font-mono text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Max Retries</label>
                <input
                  type="number"
                  min={0}
                  value={maxRetries}
                  onChange={(e) => setMaxRetries(Number(e.target.value))}
                  className="w-full px-3 py-2 border rounded-md"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Retry Strategy
                </label>
                <select
                  value={retryStrategy}
                  onChange={(e) => setRetryStrategy(e.target.value)}
                  className="w-full px-3 py-2 border rounded-md"
                >
                  <option value="FIXED">FIXED</option>
                  <option value="LINEAR">LINEAR</option>
                  <option value="EXPONENTIAL">EXPONENTIAL</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Retry Delay (ms)
                </label>
                <input
                  type="number"
                  min={0}
                  value={retryDelayMs}
                  onChange={(e) => setRetryDelayMs(Number(e.target.value))}
                  className="w-full px-3 py-2 border rounded-md"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Max Backoff (ms)
                </label>
                <input
                  type="number"
                  min={0}
                  value={maxBackoffMs}
                  onChange={(e) => setMaxBackoffMs(Number(e.target.value))}
                  className="w-full px-3 py-2 border rounded-md"
                />
              </div>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="submit"
                disabled={loading}
                className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700 disabled:opacity-50"
              >
                <Send className="w-4 h-4" /> {loading ? 'Enqueuing...' : 'Enqueue Job'}
              </button>
              <Link to="/jobs" className="px-4 py-2 border rounded-md text-sm">
                Cancel
              </Link>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}
