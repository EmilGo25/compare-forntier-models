'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

interface RoutingDecision {
  category: string;
  tags: string[];
  selectedModelId: string;
  selectedModelName: string;
  reason: string;
  confidence: number;
  routingTable: {
    category: string;
    modelId: string;
    modelName: string;
    winRate: number;
    avgScore: number;
    sampleSize: number;
  }[];
}

interface DonePayload {
  promptId: string;
  latencyMs: number;
  tokenUsage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
}

export default function StreamPage() {
  const [routing, setRouting] = useState<RoutingDecision | null>(null);
  const [content, setContent] = useState('');
  const [done, setDone] = useState(false);
  const [doneData, setDoneData] = useState<DonePayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const startedRef = useRef(false);
  const contentRef = useRef('');
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;

    const stored = sessionStorage.getItem('router:pending');
    if (!stored) {
      setError('No prompt data found. Please submit a prompt first.');
      return;
    }
    sessionStorage.removeItem('router:pending');
    const { content: promptContent, category } = JSON.parse(stored);

    const startStream = async () => {
      try {
        const res = await fetch(`${API_URL}/api/router/stream`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ content: promptContent, category }),
        });

        if (!res.ok) {
          setError(`API error: ${res.status}`);
          return;
        }

        const reader = res.body?.getReader();
        if (!reader) {
          setError('No response body');
          return;
        }

        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { done: readerDone, value } = await reader.read();
          if (readerDone) break;

          buffer += decoder.decode(value, { stream: true });
          const parts = buffer.split('\n\n');
          buffer = parts.pop() || '';

          for (const part of parts) {
            if (!part.trim()) continue;

            const eventMatch = part.match(/^event:\s*(.+)$/m);
            const dataMatch = part.match(/^data:\s*(.+)$/m);
            if (!eventMatch || !dataMatch) continue;

            const eventType = eventMatch[1].trim();
            const data = dataMatch[1].trim();

            switch (eventType) {
              case 'routing':
                setRouting(JSON.parse(data));
                break;
              case 'token': {
                const { token } = JSON.parse(data);
                contentRef.current += token;
                setContent(contentRef.current);
                // Auto-scroll
                if (scrollRef.current) {
                  scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
                }
                break;
              }
              case 'done':
                setDoneData(JSON.parse(data));
                setDone(true);
                break;
              case 'error':
                setError(JSON.parse(data).message);
                setDone(true);
                break;
            }
          }
        }
      } catch (err: any) {
        setError(err.message || 'Stream connection failed');
      }
    };

    startStream();
  }, []);

  if (error && !routing) {
    return (
      <div className="container mx-auto max-w-3xl px-4 py-12 text-center">
        <Card>
          <CardContent className="py-8">
            <p className="text-destructive">{error}</p>
            <Link href="/submit?mode=router" className="mt-4 inline-block">
              <Button>Try Again</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!routing) {
    return (
      <div className="container mx-auto max-w-3xl px-4 py-12 text-center">
        <Card>
          <CardContent className="py-12">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-emerald-500 border-t-transparent mx-auto mb-4" />
            <p className="text-muted-foreground">Classifying prompt and selecting best model...</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const confidencePct = Math.round(routing.confidence * 100);

  return (
    <div className="container mx-auto max-w-4xl px-4 py-8 space-y-6">
      {/* Routing Decision */}
      <Card className="border-emerald-200">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg">Routing Decision</CardTitle>
            <Badge
              variant="outline"
              className="border-emerald-500 text-emerald-700"
            >
              Smart Router
            </Badge>
          </div>
          <CardDescription>{routing.reason}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div>
              <p className="text-xs text-muted-foreground">Category</p>
              <p className="text-sm font-medium capitalize">
                {routing.category.toLowerCase().replace(/_/g, ' ')}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Selected Model</p>
              <p className="text-sm font-medium">{routing.selectedModelName}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Confidence</p>
              <div className="flex items-center gap-2">
                <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 rounded-full"
                    style={{ width: `${confidencePct}%` }}
                  />
                </div>
                <span className="text-sm font-medium">{confidencePct}%</span>
              </div>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Latency</p>
              <p className="text-sm font-medium">
                {doneData
                  ? `${(doneData.latencyMs / 1000).toFixed(1)}s`
                  : '...'}
              </p>
            </div>
          </div>
          {routing.tags.length > 0 && (
            <div className="flex gap-1 mt-3">
              {routing.tags.map((tag) => (
                <Badge key={tag} variant="secondary" className="text-xs">
                  {tag}
                </Badge>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Streaming Response */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg">Response</CardTitle>
            {!done && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                Streaming...
              </div>
            )}
            {done && doneData?.tokenUsage && (
              <CardDescription>
                {doneData.tokenUsage.totalTokens} tokens
              </CardDescription>
            )}
          </div>
        </CardHeader>
        <CardContent>
          <div
            ref={scrollRef}
            className="bg-muted/50 rounded-md p-4 max-h-[600px] overflow-y-auto"
          >
            <pre className="whitespace-pre-wrap text-sm font-mono leading-relaxed">
              {content}
              {!done && (
                <span className="inline-block w-2 h-4 bg-foreground/70 animate-pulse ml-0.5" />
              )}
            </pre>
          </div>
          {error && done && (
            <p className="mt-2 text-sm text-destructive">{error}</p>
          )}
        </CardContent>
      </Card>

      {/* Routing Table */}
      {done && routing.routingTable.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">
              Routing Table —{' '}
              <span className="capitalize">
                {routing.category.toLowerCase().replace(/_/g, ' ')}
              </span>
            </CardTitle>
            <CardDescription>
              Model rankings based on arena evaluations
            </CardDescription>
          </CardHeader>
          <CardContent>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-2 px-2 font-medium">Model</th>
                  <th className="text-right py-2 px-2 font-medium">Win Rate</th>
                  <th className="text-right py-2 px-2 font-medium">Avg Score</th>
                  <th className="text-right py-2 px-2 font-medium">Evaluations</th>
                </tr>
              </thead>
              <tbody>
                {routing.routingTable.map((row) => (
                  <tr
                    key={row.modelId}
                    className={`border-b last:border-0 ${
                      row.modelId === routing.selectedModelId
                        ? 'bg-emerald-50'
                        : ''
                    }`}
                  >
                    <td className="py-2 px-2">
                      {row.modelName}
                      {row.modelId === routing.selectedModelId && (
                        <Badge
                          variant="outline"
                          className="ml-2 text-xs border-emerald-500 text-emerald-700"
                        >
                          selected
                        </Badge>
                      )}
                    </td>
                    <td className="py-2 px-2 text-right">{row.winRate.toFixed(1)}%</td>
                    <td className="py-2 px-2 text-right">
                      {row.avgScore > 0 ? row.avgScore.toFixed(1) : '—'}
                    </td>
                    <td className="py-2 px-2 text-right">{row.sampleSize}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {/* Actions */}
      {done && (
        <div className="flex gap-3 justify-center">
          <Link href="/submit?mode=router">
            <Button variant="outline">Try Another Prompt</Button>
          </Link>
          <Link href="/submit?mode=arena">
            <Button>Contribute to Arena</Button>
          </Link>
        </div>
      )}
    </div>
  );
}
