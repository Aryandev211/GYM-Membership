export type MemberStatus = "Active" | "Due soon" | "Expired";

export type Member = {
  id: string;
  name: string;
  email: string;
  planId: string;
  plan: string;
  status: MemberStatus;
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
  icon: "fitness-outline" | "barbell-outline" | "flash-outline";
  featured?: boolean;
  features: string[];
};
