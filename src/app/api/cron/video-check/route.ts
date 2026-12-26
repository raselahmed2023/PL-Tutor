import { apiError } from "@/server/api-skeleton";
import { checkAllVideos } from "@/server/video-status";

export const maxDuration = 60;

/** Vercel Cron opens this address every night (vercel.json). Vercel sends CRON_SECRET along when it is set. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (secret && request.headers.get("authorization") !== `Bearer ${secret}`) {
    return apiError(401, "UNAUTHORIZED", "Only the nightly job can start the video check.");
  }
  return Response.json(await checkAllVideos());
}
