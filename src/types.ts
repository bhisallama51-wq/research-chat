export type UserRole = "topper" | "professor" | "owner";
export type PostType = "article" | "paper" | "question";
export type AIStatus = "SENTINEL" | "WALL-X" | "SUPERVISOR";
export type LogLevel = "INFO" | "WARNING" | "CRITICAL";

export interface User {
  uid: string;
  email: string;
  name: string;
  role: UserRole;
  isVerified: boolean;
  isPremium: boolean;
  bio?: string;
  institution?: string;
  avatarUrl?: string;
  disciplines?: string[];
}

export interface Post {
  id: string;
  authorId: string;
  authorName: string;
  type: PostType;
  title: string;
  content: string;
  mediaUrl?: string;
  disciplines: string[];
  timestamp: any;
  isFlagged?: boolean;
}

export interface Forum {
  id: string;
  name: string;
  description: string;
  icon?: string;
}

export interface SystemLog {
  id: string;
  source: AIStatus;
  level: LogLevel;
  message: string;
  timestamp: any;
  actionTaken?: string;
}
