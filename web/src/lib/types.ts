export type Role = "cr" | "principal" | "admin";
export type IssueCategory =
  | "electrical"
  | "technical"
  | "teacher_absent"
  | "cleanliness"
  | "furniture"
  | "other";
export type IssuePriority = "normal" | "urgent";
export type IssueStatus = "sent" | "seen" | "in_progress" | "resolved";

export interface ClassRow {
  id: string;
  name: string;
  department: string | null;
}

export interface Profile {
  id: string;
  full_name: string;
  email?: string | null;
  role: Role;
  class_id: string | null;
  classes?: { name: string } | null;
}

export interface Issue {
  id: string;
  class_id: string;
  created_by: string;
  category: IssueCategory;
  location: string;
  priority: IssuePriority;
  description: string;
  photo_url: string | null;
  status: IssueStatus;
  remark: string | null;
  created_at: string;
  seen_at: string | null;
  resolved_at: string | null;
  classes?: { name: string } | null;
}

export interface Device {
  id: string;
  name: string;
  last_seen_at: string | null;
  created_at: string;
}

export const CATEGORY_LABEL: Record<IssueCategory, string> = {
  electrical: "Electrical",
  technical: "Technical / IT",
  teacher_absent: "Teacher absent",
  cleanliness: "Cleanliness",
  furniture: "Furniture",
  other: "Other",
};

export const STATUS_LABEL: Record<IssueStatus, string> = {
  sent: "Sent",
  seen: "Seen",
  in_progress: "In progress",
  resolved: "Resolved",
};

export const STATUS_STYLE: Record<IssueStatus, string> = {
  sent: "status-sent",
  seen: "status-seen",
  in_progress: "status-in_progress",
  resolved: "status-resolved",
};

export const HOME_FOR_ROLE: Record<Role, string> = {
  cr: "/cr",
  principal: "/principal",
  admin: "/admin",
};
