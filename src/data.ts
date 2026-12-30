import type { MemberStatus } from "./member-stats";

export type { MemberStatus } from "./member-stats";

export type Member = {
  id: string;
  name: string;
  email: string;
  planId: string;
  plan: string;
  status: MemberStatus;
  membershipExpiresAt: string;
  nextBilling: string;
  lastVisit: string;
  initials: string;
  color: string;
};

export type MembershipPlan = {
  id: string;
  name: string;
  description: string;
  price: string;
  period: string;
  members: number;
  icon: "dumbbell" | "weight-lifter" | "flash-outline";
  featured?: boolean;
  features: string[];
};
