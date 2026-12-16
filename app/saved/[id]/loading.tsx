import { ResultSkeleton } from "@/components/converter/result-view";

// Without this, the list skeleton from app/saved/loading.tsx shows while a detail page loads.
export default function Loading() {
  return (
    <main className="mx-auto flex w-full max-w-[1040px] flex-1 flex-col gap-4 px-4 pt-6 pb-10 @container">
      <ResultSkeleton />
    </main>
  );
}
