import { SkeletonPage, SkGroup, Sk } from "@/components/admin/shell/skeleton";

// Mirrors LeadsTable: segmented filter + search + CSV button, then one group (space-y-4 like the real table).
export default function Loading() {
  return (
    <SkeletonPage>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Sk className="h-8 w-64 !rounded-[10px] max-sm:w-full" />
          <Sk className="h-10 min-w-0 flex-1 !rounded-[10px] sm:min-w-56" />
          <Sk className="h-9 w-28 !rounded-[10px]" />
        </div>
        <SkGroup rows={6} />
      </div>
    </SkeletonPage>
  );
}
