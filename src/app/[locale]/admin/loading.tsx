import { SkeletonPage, SkGroup, Sk } from "@/components/admin/shell/skeleton";

// Mirrors the dashboard: needs-you (1 row), quick actions, health, content glance (10 icon rows).
export default function Loading() {
  return (
    <SkeletonPage>
      <SkGroup rows={1} label />
      <section>
        <Sk className="mx-4 mb-2 h-3.5 w-24" />
        <div className="flex flex-wrap gap-2">{[112, 104, 104, 96].map((w, i) => <Sk key={i} className="h-9 !rounded-[10px]" style={{ width: w }} />)}</div>
      </section>
      <SkGroup rows={2} label />
      <SkGroup rows={10} chip label />
    </SkeletonPage>
  );
}
