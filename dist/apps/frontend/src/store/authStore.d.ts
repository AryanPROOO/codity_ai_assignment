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
export declare const useAuthStore: import("zustand").UseBoundStore<import("zustand").StoreApi<AuthState>>;
export {};
//# sourceMappingURL=authStore.d.ts.map