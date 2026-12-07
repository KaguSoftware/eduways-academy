import { SkeletonPage, SkGroup } from "@/components/admin/shell/skeleton";

export default function Loading() {
  return <SkeletonPage back action><SkGroup rows={4} label /><SkGroup rows={3} label /><SkGroup rows={3} label /></SkeletonPage>;
}
