const pending = new Map<string, Promise<string | undefined>>();

async function refresh(profileId: string, avatarUrl: string) {
  for (const delay of [0, 500, 1000, 2000, 3000]) {
    if (delay) await new Promise((resolve) => setTimeout(resolve, delay));
    const response = await fetch('/api/profile/avatar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ profileId, avatarUrl }),
      signal: AbortSignal.timeout(10_000),
    });
    if (response.status === 202) continue;
    if (!response.ok) return;
    const data = await response.json();
    return typeof data.avatarUrl === 'string' ? data.avatarUrl : undefined;
  }
}

export function repairAvatar(profileId: string, avatarUrl: string) {
  const key = `${profileId}:${avatarUrl}`;
  const existing = pending.get(key);
  if (existing) return existing;
  const request = refresh(profileId, avatarUrl)
    .catch(() => undefined)
    .finally(() => pending.delete(key));
  pending.set(key, request);
  return request;
}
