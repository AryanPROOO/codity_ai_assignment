"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.heartbeatLoop = heartbeatLoop;
function heartbeatLoop(backendUrl, workerId, authToken, projectId, getActiveJobs) {
    const intervalMs = 5000;
    const interval = setInterval(async () => {
        const activeJobs = getActiveJobs();
        try {
            const response = await fetch(`${backendUrl}/api/workers/${encodeURIComponent(workerId)}/heartbeat`, {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${authToken}`,
                    'X-Project-Id': projectId,
                },
                body: JSON.stringify({ activeJobs }),
            });
            if (!response.ok) {
                console.warn(`Heartbeat failed with status ${response.status}`);
            }
        }
        catch (error) {
            console.warn(`Heartbeat request failed: ${error}`);
        }
    }, intervalMs);
    return () => clearInterval(interval);
}
