import { create } from 'zustand';

interface User {
  id: string;
  email: string;
  name: string;
}

interface AuthState {
  user: User | null;
  token: string | null;
  projectId: string | null;
  projects: Project[];
  setToken: (token: string) => void;
  setUser: (user: User) => void;
  setProjectId: (projectId: string) => void;
  setProjects: (projects: Project[]) => void;
  login: (token: string, user: User) => void;
  logout: () => void;
}

interface Project {
  id: string;
  name: string;
  slug: string;
  orgId: string;
  orgName: string;
  role: string;
  createdAt: string;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: localStorage.getItem('token'),
  projectId: localStorage.getItem('projectId'),
  projects: [],
  setToken: (token) => {
    localStorage.setItem('token', token);
    set({ token });
  },
  setUser: (user) => set({ user }),
  setProjectId: (projectId) => {
    localStorage.setItem('projectId', projectId);
    set({ projectId });
  },
  setProjects: (projects) => set({ projects }),
  login: (token, user) => {
    localStorage.setItem('token', token);
    set({ token, user });
  },
  logout: () => {
    localStorage.removeItem('token');
    localStorage.removeItem('projectId');
    set({ token: null, user: null, projectId: null, projects: [] });
  },
}));
