import { Card, CardContent } from "@/components/ui/card";

export function EmptyState({ message }: { message: string }) {
  return (
    <Card className="bg-zinc-900 border-zinc-800">
      <CardContent className="py-16 text-center text-sm text-zinc-500">
        {message}
      </CardContent>
    </Card>
  );
}
