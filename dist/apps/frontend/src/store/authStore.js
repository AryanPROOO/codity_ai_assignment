"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.useAuthStore = void 0;
const zustand_1 = require("zustand");
exports.useAuthStore = (0, zustand_1.create)((set) => ({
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
