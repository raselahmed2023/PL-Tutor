import { toNextJsHandler } from "better-auth/next-js";
import { getAuth } from "@/server/auth";

// The academy needs only these addresses. The rest of the library, such as changing an account, stays closed.
const OPEN = /^\/api\/auth\/(?:sign-in\/social|callback\/[a-z]+|get-session|sign-out|error|ok)$/;

export const { GET, POST } = toNextJsHandler(async request => OPEN.test(new URL(request.url).pathname)
  ? getAuth().handler(request)
  : new Response("Not Found", { status: 404 }));
