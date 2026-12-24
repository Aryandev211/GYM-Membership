export type MemberStatus = "Active" | "Due soon" | "Expired";

export type Member = {
  id: string;
  name: string;
  email: string;
  plan: string;
  status: MemberStatus;
  nextBilling: string;
  lastVisit: string;
  initials: string;
  color: string;
};

export const members: Member[] = [
  {
    id: "1",
    name: "Maya Johnson",
    email: "maya.j@email.com",
    plan: "Performance",
    status: "Active",
    nextBilling: "Jan 12, 2027",
    lastVisit: "Today, 8:42 AM",
    initials: "MJ",
    color: "#7557d9",
  },
  {
    id: "2",
    name: "Ethan Carter",
    email: "ethan.c@email.com",
    plan: "All access",
    status: "Due soon",
    nextBilling: "Dec 28, 2026",
    lastVisit: "Today, 7:18 AM",
    initials: "EC",
    color: "#357d70",
  },
  {
    id: "3",
    name: "Sofia Martinez",
    email: "sofia.m@email.com",
    plan: "Performance",
    status: "Active",
    nextBilling: "Jan 18, 2027",
    lastVisit: "Yesterday",
    initials: "SM",
    color: "#c56b49",
  },
  {
    id: "4",
    name: "Noah Williams",
    email: "noah.w@email.com",
    plan: "Starter",
    status: "Expired",
    nextBilling: "Dec 20, 2026",
    lastVisit: "Dec 19, 2026",
    initials: "NW",
    color: "#4978b7",
  },
  {
    id: "5",
    name: "Ava Thompson",
    email: "ava.t@email.com",
    plan: "All access",
    status: "Active",
    nextBilling: "Jan 21, 2027",
    lastVisit: "Yesterday",
    initials: "AT",
    color: "#bd5b82",
  },
  {
    id: "6",
    name: "Leo Anderson",
    email: "leo.a@email.com",
    plan: "Starter",
    status: "Due soon",
    nextBilling: "Dec 30, 2026",
    lastVisit: "Dec 23, 2026",
    initials: "LA",
    color: "#a77d38",
  },
];

export const plans = [
  {
    name: "Starter",
    description: "A solid start to your routine.",
    price: "$29",
    period: "/ month",
    members: 84,
    icon: "fitness-outline" as const,
    features: ["Gym floor access", "Locker room", "2 guest passes / month"],
  },
  {
    name: "Performance",
    description: "For the ones who show up.",
    price: "$49",
    period: "/ month",
    members: 112,
    icon: "barbell-outline" as const,
    featured: true,
    features: ["Everything in Starter", "Unlimited classes", "1 personal training session"],
  },
  {
    name: "All access",
    description: "Your training, no limits.",
    price: "$79",
    period: "/ month",
    members: 50,
    icon: "flash-outline" as const,
    features: ["Everything in Performance", "Recovery lounge", "Bring a guest anytime"],
  },
];
