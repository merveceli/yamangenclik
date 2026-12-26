import TeacherPanelShell from "@/components/TeacherPanelShell";

export default function TeacherLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <TeacherPanelShell>{children}</TeacherPanelShell>;
}
