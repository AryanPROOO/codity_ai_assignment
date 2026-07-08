import { FastifyReply } from 'fastify';
type AuthRequest = Record<string, any>;
export declare function requireAuth(req: AuthRequest, reply: FastifyReply): Promise<undefined>;
export declare function requirePrisma(req: AuthRequest, reply: FastifyReply): Promise<undefined>;
export declare function getAuthUser(req: AuthRequest): any;
export declare function getProjectId(req: AuthRequest, reply: FastifyReply, params?: {
    projectId?: string;
}, options?: {
    required?: boolean;
}): string | undefined;
export {};
//# sourceMappingURL=auth.d.ts.map