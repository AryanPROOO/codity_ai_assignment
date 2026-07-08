import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="flex h-screen items-center justify-center">
      <div className="text-center">
        <h1 className="text-6xl font-bold text-slate-900 mb-2">404</h1>
        <p className="text-slate-500 mb-4">Page not found</p>
        <Link to="/" className="text-indigo-600 hover:underline">
          Go home
        </Link>
      </div>
    </div>
  );
}
