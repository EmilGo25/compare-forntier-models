import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';

export default function HomePage() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[calc(100vh-4rem)]">
      <div className="text-center max-w-4xl mx-auto px-4">
        <div className="mb-12">
          <h1 className="text-5xl font-bold tracking-tight mb-4 bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">
            BlindBench
          </h1>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
            Two ways to get the best answer from LLMs. Let our smart router pick
            the best model, or run a blind head-to-head comparison yourself.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-12">
          {/* Smart Router */}
          <Card className="relative overflow-hidden border-2 hover:border-primary/50 transition-colors">
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-emerald-500 to-teal-500" />
            <CardHeader className="pb-3">
              <CardTitle className="text-2xl">Smart Router</CardTitle>
              <CardDescription className="text-base">
                Our front model classifies your prompt and routes it to the
                best-performing model for that category.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="text-left space-y-3">
                <div className="flex items-start gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 text-xs font-bold">
                    1
                  </span>
                  <p className="text-sm text-muted-foreground">
                    Front model analyzes your prompt and detects the category
                    (coding, reasoning, Q&A, etc.)
                  </p>
                </div>
                <div className="flex items-start gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 text-xs font-bold">
                    2
                  </span>
                  <p className="text-sm text-muted-foreground">
                    Looks up the routing table — which model has the highest win
                    rate for that category
                  </p>
                </div>
                <div className="flex items-start gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 text-xs font-bold">
                    3
                  </span>
                  <p className="text-sm text-muted-foreground">
                    Routes to the best model and returns a single optimized
                    response
                  </p>
                </div>
              </div>
              <Link href="/submit?mode=router" className="block">
                <Button className="w-full bg-emerald-600 hover:bg-emerald-700" size="lg">
                  Use Smart Router
                </Button>
              </Link>
            </CardContent>
          </Card>

          {/* Arena Mode */}
          <Card className="relative overflow-hidden border-2 hover:border-primary/50 transition-colors">
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-blue-500 to-indigo-500" />
            <CardHeader className="pb-3">
              <CardTitle className="text-2xl">Arena Mode</CardTitle>
              <CardDescription className="text-base">
                Blind head-to-head comparison. Two anonymous responses — you
                pick the winner. Feeds the routing table.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="text-left space-y-3">
                <div className="flex items-start gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-100 text-blue-700 text-xs font-bold">
                    1
                  </span>
                  <p className="text-sm text-muted-foreground">
                    Your prompt is sent to all active models simultaneously
                  </p>
                </div>
                <div className="flex items-start gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-100 text-blue-700 text-xs font-bold">
                    2
                  </span>
                  <p className="text-sm text-muted-foreground">
                    Two random responses shown anonymously — Response A vs
                    Response B
                  </p>
                </div>
                <div className="flex items-start gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-100 text-blue-700 text-xs font-bold">
                    3
                  </span>
                  <p className="text-sm text-muted-foreground">
                    Your vote improves the routing table for the Smart Router
                  </p>
                </div>
              </div>
              <Link href="/submit?mode=arena" className="block">
                <Button className="w-full" size="lg" variant="outline">
                  Enter the Arena
                </Button>
              </Link>
            </CardContent>
          </Card>
        </div>

        <p className="text-sm text-muted-foreground max-w-lg mx-auto">
          Arena evaluations train the Smart Router. The more comparisons made,
          the better the router gets at picking the right model for each task.
        </p>
      </div>
    </div>
  );
}
