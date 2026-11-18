/** Shapes of the rows the app reads. Mirrors supabase/migrations. */
export type MemberRole = "proprietor" | "bursar" | "head_teacher" | "teacher" | "gate_officer";

export const ROLE_LABEL: Record<MemberRole, string> = {
  proprietor: "Proprietor",
  bursar: "Bursar",
  head_teacher: "Head teacher",
  teacher: "Teacher",
  gate_officer: "Gate officer",
};

export type Modules = {
  finance: boolean;
  attendance: boolean;
  students: boolean;
  staff: boolean;
  academics: boolean;
  communication: boolean;
  reports: boolean;
};

export type School = {
  id: string;
  slug: string;
  name: string;
  town: string | null;
  brand_color: string;
  logo_url: string | null;
  sms_sender: string | null;
  attendance_cutoff: string;
  quiet_hours_start: string;
  quiet_hours_end: string;
  modules: Modules;
  created_at: string;
};

export type MySchool = {
  school_id: string;
  slug: string;
  name: string;
  town: string | null;
  brand_color: string;
  roles: MemberRole[];
  is_guardian: boolean;
};

export type Section = { id: string; school_id: string; name: string; sort_order: number };

export type ClassRow = {
  id: string;
  school_id: string;
  section_id: string;
  name: string;
  arm: string;
  sort_order: number;
  class_teacher_id: string | null;
};

export type Student = {
  id: string;
  school_id: string;
  class_id: string;
  admission_no: string;
  first_name: string;
  last_name: string;
  other_names: string | null;
  gender: "F" | "M" | null;
  date_of_birth: string | null;
  status: "active" | "withdrawn" | "graduated";
  photo_url: string | null;
  created_at: string;
};

export type Guardian = {
  id: string;
  school_id: string;
  user_id: string | null;
  full_name: string;
  phone: string;
  email: string | null;
  whatsapp_opt_in: boolean;
};

export type Member = {
  id: string;
  school_id: string;
  user_id: string | null;
  role: MemberRole;
  full_name: string;
  phone: string | null;
  status: "invited" | "active" | "suspended";
  created_at: string;
};

export const className = (c: Pick<ClassRow, "name" | "arm">) => (c.arm ? `${c.name} ${c.arm}` : c.name);
export const studentName = (s: Pick<Student, "first_name" | "last_name">) => `${s.first_name} ${s.last_name}`;
