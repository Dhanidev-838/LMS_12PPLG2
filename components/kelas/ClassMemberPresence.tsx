import Badge from "@/components/ui/Badge";

export default function ClassMemberPresence({
  isActive,
  accountStatus = "ACTIVE",
  t,
}: {
  isActive: boolean;
  accountStatus?: "ACTIVE" | "INACTIVE";
  t: (key: string) => string;
}) {
  return (
    <span className="ml-auto flex flex-shrink-0 items-center gap-2">
      <span className="text-xs font-semibold text-accent-text">{t("Lihat Profil")}</span>
      <Badge tone={accountStatus === "INACTIVE" ? "red" : isActive ? "green" : "gray"} className="rounded-full">
        {accountStatus === "INACTIVE" ? t("Nonaktif") : isActive ? t("Aktif") : t("Tidak aktif")}
      </Badge>
    </span>
  );
}
