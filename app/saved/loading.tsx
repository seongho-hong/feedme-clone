import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <main
      className="mx-auto flex w-full max-w-[760px] flex-1 flex-col gap-5 px-4 pt-6 pb-10"
      aria-busy="true"
    >
      <h1 className="text-[22px] font-semibold tracking-tight">저장한 글</h1>
      <Card className="gap-0 py-0">
        {["w-3/4", "w-5/6", "w-2/3"].map((w) => (
          <div key={w} className="flex flex-col gap-2 border-b px-4 py-4 last:border-b-0">
            <Skeleton className={`h-4 ${w}`} />
            <Skeleton className="h-3 w-1/3" />
          </div>
        ))}
      </Card>
    </main>
  );
}
