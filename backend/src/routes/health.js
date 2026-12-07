// Minimal GET /api/health route
import { jsonResponse } from '../http.js';

export function handleHealth(env, origin) {
  return jsonResponse(
    {
      status: 'ok',
      service: 'spacedronia-api',
      environment: (env && env.ENVIRONMENT) || 'local',
      timestamp: new Date().toISOString(),
    },
    200,
    origin
  );
}
