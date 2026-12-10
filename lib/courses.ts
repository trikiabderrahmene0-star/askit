export interface CoursePoint {
  id: string;
  title: string;
  details?: string;
  is_completed: boolean;
  completed_at?: string | null;
}

export interface CourseResource {
  id: string;
  title: string;
  type: "FILE" | "LINK" | "NOTE";
  url?: string;
  fileName?: string;
  content?: string;
  createdAt: string;
}

export interface CourseChapter {
  id: string;
  subject: string;
  chapter_number: number;
  title: string;
  description: string;
  is_completed: boolean;
  completed_at: string | null;
  points: CoursePoint[];
  resources: CourseResource[];
  class_id?: string | null;
  created_at: string;
  updated_at?: string;
}
