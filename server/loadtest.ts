export interface LoadTestEnv {
  LOADTEST_MODE?: string;
  LOADTEST_KEY?: string;
}

const encoder = new TextEncoder();

async function digest(value: string) {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(value)));
}

export const minKeyLength = 32;

export async function loadTest(request: Request, env: LoadTestEnv): Promise<boolean> {
  if (env.LOADTEST_MODE !== 'true') return false;
  const key = env.LOADTEST_KEY;
  if (!key || key.length < minKeyLength) return false;
  const [expected, given] = await Promise.all([
    digest(key), digest(request.headers.get('x-loadtest-key') ?? ''),
  ]);
  return expected.every((byte, index) => byte === given[index]);
}
