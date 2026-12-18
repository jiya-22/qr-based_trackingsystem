const apiBaseUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api';

export type HealthResponse = {
  status: 'ok';
  service: string;
  timestamp: string;
};

export async function getApiHealth(): Promise<HealthResponse> {
  const response = await fetch(`${apiBaseUrl}/health`, { cache: 'no-store' });
  if (!response.ok) throw new Error(`API health check failed (${response.status})`);
  return response.json() as Promise<HealthResponse>;
}
