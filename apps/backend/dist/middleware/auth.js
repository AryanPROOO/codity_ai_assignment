"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.requireAuth = requireAuth;
exports.requirePrisma = requirePrisma;
exports.getAuthUser = getAuthUser;
exports.getProjectId = getProjectId;
async function requireAuth(req, reply) {
    try {
        await req.jwtVerify();
        const decoded = req.user;
        req.user = decoded;
    }
    catch {
        return reply.status(401).send({ error: 'Unauthorized', code: 'UNAUTHORIZED' });
    }
}
async function requirePrisma(req, reply) {
    const authResult = await requireAuth(req, reply);
    if (authResult)
        return authResult;
    const membership = await req.server.prisma.membership.findFirst({
        where: { userId: req.user.sub, projectId: req.projectId },
    });
    if (!membership)
        return reply.status(403).send({ error: 'Forbidden', code: 'FORBIDDEN' });
}
function getAuthUser(req) {
    return req.user;
}
function getProjectId(req, reply, params, options) {
    const pid = req.headers['x-project-id'] || (params && params.projectId);
    if (!pid) {
        if (options?.required !== false) {
            reply.status(400).send({ error: 'Missing x-project-id header', code: 'BAD_REQUEST' });
        }
        return undefined;
    }
    ;
    req.projectId = pid;
    return pid;
}
