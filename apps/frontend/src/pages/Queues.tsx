import { useState } from 'react';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import Sidebar from '../components/Sidebar';
import { api } from '../api/client';
import { Plus, Trash2, Pause, Play } from 'lucide-react';

interface Queue {
  id: string;
  name: string;
  description?: string;
  isPaused: boolean;
  priority: number;
  maxConcurrency: number;
  pendingJobs: number;
  createdAt: string;
}

function CreateQueueModal({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [maxConcurrency, setMaxConcurrency] = useState(10);
  const [priority, setPriority] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      await api.post('/queues', { name, description, maxConcurrency, priority });
      onCreated();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to create queue');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 w-full max-w-md">
        <h2 className="text-lg font-semibold mb-4">Create Queue</h2>
        {error && <p className="text-red-600 text-sm mb-3">{error}</p>}
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Name</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 border rounded-md"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 border rounded-md"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Max Concurrency
              </label>
              <input
                type="number"
                min={1}
                value={maxConcurrency}
                onChange={(e) => setMaxConcurrency(Number(e.target.value))}
                className="w-full px-3 py-2 border rounded-md"
              />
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
          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border rounded-md text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 px-4 py-2 bg-indigo-600 text-white rounded-md text-sm disabled:opacity-50"
            >
              {loading ? 'Creating...' : 'Create'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function Queues() {
  const [showCreate, setShowCreate] = useState(false);
  const {
    data: queues = [],
    isLoading,
    refetch,
  } = useQuery({
    queryKey: ['queues'],
    queryFn: async () => {
      const res = await api.get('/queues');
      return res.data as Queue[];
    },
  });

  const handlePause = async (id: string) => {
    await api.post(`/queues/${id}/pause`);
    refetch();
  };

  const handleResume = async (id: string) => {
    await api.post(`/queues/${id}/resume`);
    refetch();
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this queue?')) return;
    await api.delete(`/queues/${id}`);
    refetch();
  };

  return (
    <div className="flex h-screen bg-slate-50">
      <Sidebar />
      <main className="flex-1 overflow-auto p-8">
        <div className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold text-slate-900">Queues</h1>
          <button
            onClick={() => setShowCreate(true)}
            className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-md text-sm hover:bg-indigo-700"
          >
            <Plus className="w-4 h-4" /> Create Queue
          </button>
        </div>
        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="bg-white rounded-lg border p-4 animate-pulse">
                <div className="h-4 bg-slate-200 rounded w-1/3 mb-2" />
                <div className="h-3 bg-slate-100 rounded w-1/2" />
              </div>
            ))}
          </div>
        ) : queues.length === 0 ? (
          <div className="text-center py-12 text-slate-400">
            No queues yet. Create one to get started.
          </div>
        ) : (
          <div className="space-y-3">
            {queues.map((q) => (
              <div
                key={q.id}
                className="bg-white rounded-lg border p-4 flex items-center justify-between"
              >
                <div className="flex items-center gap-4">
                  <div
                    className={`w-2 h-2 rounded-full ${q.isPaused ? 'bg-amber-500' : 'bg-emerald-500'}`}
                  />
                  <div>
                    <h3 className="font-medium text-slate-900">{q.name}</h3>
                    <p className="text-xs text-slate-500">
                      {q.description} · Priority: {q.priority} · Concurrency: {q.maxConcurrency}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <span className="text-sm text-slate-500">{q.pendingJobs} pending</span>
                  <span className="text-xs px-2 py-1 rounded-full bg-slate-100 text-slate-600">
                    {q.isPaused ? 'Paused' : 'Active'}
                  </span>
                  <button
                    onClick={() => (q.isPaused ? handleResume(q.id) : handlePause(q.id))}
                    className="text-slate-500 hover:text-indigo-600"
                  >
                    {q.isPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                  </button>
                  <button
                    onClick={() => handleDelete(q.id)}
                    className="text-slate-500 hover:text-red-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
        {showCreate && (
          <CreateQueueModal onClose={() => setShowCreate(false)} onCreated={() => refetch()} />
        )}
      </main>
    </div>
  );
}
