import { getAuth } from "@/features/auth/auth";

const handler = (req: Request) => getAuth().handler(req);

export const GET = handler;
export const POST = handler;
