import assert from "node:assert";
import { rmSync } from "node:fs";
import path from "node:path";
import { GET, POST } from "../app/api/draw-job/route";

// a stand-in key for the local job files
process.env.ROUTE_JOB_SECRET ??= "test";

/** the wording left out of a picture is said on the results page too (Dec 28): page -> job -> page */
async function main() {
  const made: string[] = [];
  const left = async (mode: string | undefined, sent: unknown) => {
    const res = await POST(
      new Request("http://localhost:3000/api/draw-job", {
        method: "POST",
        headers: { "Content-Type": "application/json", origin: "http://localhost:3000", host: "localhost:3000", "x-forwarded-for": "9.9.9.8" },
        body: JSON.stringify({ imageBase64: "data:image/png;base64," + "A".repeat(200), mode, left: sent }),
      }),
    );
    const body = (await res.json()) as { jobId?: string; error?: string };
    assert.ok(body.jobId, `${res.status} ${body.error}`);
    made.push(body.jobId);
    const { loadDrawJob, saveDrawJob, dequeue } = await import("./drawJob");
    const job = (await loadDrawJob(body.jobId))!;
    await dequeue(job.id);
    await saveDrawJob({ ...job, status: "done" });
    return ((await (await GET(new Request(`http://localhost:3000/api/draw-job?id=${body.jobId}`))).json()) as { left: string | null }).left;
  };
  try {
    assert.strictEqual(await left("lineart", "Joe's <b>"), "JOE S B", "cut down to plain capitals");
    assert.strictEqual(await left("lineart", undefined), null);
    assert.strictEqual(await left(undefined, "JOES"), null, "only a touched-up drawing has it");
  } finally {
    for (const id of made) rmSync(path.join(process.cwd(), ".route-jobs", `${id}.bin`), { force: true });
  }
  console.log("drawJobLeft ok");
}
void main().catch((e) => {
  console.error(e);
  process.exit(1);
});
