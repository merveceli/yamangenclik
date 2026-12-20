import { notFound, redirect } from "next/navigation";
import { getStudentSession } from "@/lib/auth/student-session";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import StudentActivityRunner from "@/components/StudentActivityRunner";

export default async function StudentActivityDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getStudentSession();
  if (!session) redirect("/");

  const { id } = await params;
  const admin = createSupabaseAdminClient();

  const [{ data: activity }, { data: questions }] = await Promise.all([
    admin
      .from("activities")
      .select("id, title")
      .eq("id", id)
      .eq("is_published", true)
      .single(),
    admin
      .from("activity_questions")
      .select("id, question_type, prompt, options_json")
      .eq("activity_id", id)
      .order("order_index", { ascending: true }),
  ]);

  if (!activity || !questions) {
    notFound();
  }

  return (
    <StudentActivityRunner
      activityId={activity.id}
      title={activity.title}
      questions={questions}
    />
  );
}
