import { SkeletonPage, SkGroup, Sk } from "@/components/admin/shell/skeleton";

// Mirrors a list page: summary pills, search row, then the rows.
export default function Loading() {
  return (
    <SkeletonPage action>
      <div className="space-y-4">
        <div className="flex gap-2 overflow-hidden">{[88, 100, 84, 72, 120].map((w, i) => <Sk key={i} className="h-9 shrink-0 !rounded-full" style={{ width: w }} />)}</div>
        <Sk className="h-10 w-full !rounded-[10px]" />
        <SkGroup rows={7} thumb />
      </div>
    </SkeletonPage>
  );
}
