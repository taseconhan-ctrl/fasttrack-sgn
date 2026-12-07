import { Queue } from "bullmq";

export const queueName = "review-video";
export function connection() {
  const url = new URL(process.env.REDIS_URL ?? "redis://localhost:6379");
  return {
    host: url.hostname, port: Number(url.port || 6379),
    username: url.username ? decodeURIComponent(url.username) : undefined,
    password: url.password ? decodeURIComponent(url.password) : undefined,
    db: Number(url.pathname.slice(1) || 0), tls: url.protocol === "rediss:" ? {} : undefined,
  };
}
const shared = globalThis as typeof globalThis & { reviewQueue?: Queue };
export function queue() {
  return shared.reviewQueue ??= new Queue(queueName, { connection: { ...connection(), maxRetriesPerRequest: 1 } });
}
export async function enqueue(name: "analysis" | "render", id: string, run: string) {
  await queue().add(name, { id, run }, {
    jobId: run, attempts: 3, backoff: { type: "exponential", delay: 2000 },
    removeOnComplete: 100, removeOnFail: 100,
  });
}
