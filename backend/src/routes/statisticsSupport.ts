import type { PrismaClient } from "@prisma/client";
import type { AuthedRequest } from "../auth";

export type StatisticsDeps = {
  prisma: PrismaClient;
  requireAuth: (req: AuthedRequest, res: any, next: any) => void;
  uid: (req: AuthedRequest) => number;
};
