import { Converter } from "@/components/converter/converter";

export default async function Home({ searchParams }: PageProps<"/">) {
  // 로그인 뒤 돌아올 때 같은 URL을 다시 변환한다.
  const { url } = await searchParams;
  return (
    <main className="flex flex-1 flex-col">
      <Converter initialUrl={typeof url === "string" && url ? url : undefined} />
    </main>
  );
}
