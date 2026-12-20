import {
  createSupabaseServerClient,
  isSupabaseConfigured,
} from "@/lib/supabase/server";

export interface TeacherProfile {
  id: string;
  school_id: string;
  full_name: string;
  email: string;
}

export async function getTeacherSession(): Promise<TeacherProfile | null> {
  if (!isSupabaseConfigured()) return null;

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: teacher } = await supabase
    .from("teachers")
    .select("id, school_id, full_name, email")
    .eq("id", user.id)
    .single();

  return teacher ?? null;
}
