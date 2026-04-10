'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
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

interface RoutedResult {
  routing: {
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
  };
  response: {
    content: string;
    latencyMs: number;
    tokenUsage?: {
      promptTokens: number;
      completionTokens: number;
      totalTokens: number;
    };
  };
  promptId: string;
}

export default function RoutedPage() {
  const params = useParams();
  const promptId = params.promptId as string;
  const [result, setResult] = useState<RoutedResult | null>(null);

  useEffect(() => {
    const stored = sessionStorage.getItem(`routed:${promptId}`);
    if (stored) {
      setResult(JSON.parse(stored));
    }
  }, [promptId]);

  if (!result) {
    return (
      <div className="container mx-auto max-w-3xl px-4 py-12 text-center">
        <p className="text-muted-foreground">Loading routed response...</p>
      </div>
    );
  }

  const { routing, response } = result;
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
                {(response.latencyMs / 1000).toFixed(1)}s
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

      {/* Response */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Response</CardTitle>
          {response.tokenUsage && (
            <CardDescription>
              {response.tokenUsage.totalTokens} tokens used
            </CardDescription>
          )}
        </CardHeader>
        <CardContent>
          <div className="bg-muted/50 rounded-md p-4 max-h-[600px] overflow-y-auto">
            <pre className="whitespace-pre-wrap text-sm font-mono leading-relaxed">
              {response.content}
            </pre>
          </div>
        </CardContent>
      </Card>

      {/* Routing Table for this category */}
      {routing.routingTable.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">
              Routing Table —{' '}
              <span className="capitalize">
                {routing.category.toLowerCase().replace(/_/g, ' ')}
              </span>
            </CardTitle>
            <CardDescription>
              Model rankings for this category based on arena evaluations
            </CardDescription>
          </CardHeader>
          <CardContent>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-2 px-2 font-medium">Model</th>
                  <th className="text-right py-2 px-2 font-medium">
                    Win Rate
                  </th>
                  <th className="text-right py-2 px-2 font-medium">
                    Avg Score
                  </th>
                  <th className="text-right py-2 px-2 font-medium">
                    Evaluations
                  </th>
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
                    <td className="py-2 px-2 text-right">
                      {row.winRate.toFixed(1)}%
                    </td>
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
      <div className="flex gap-3 justify-center">
        <Link href="/submit?mode=router">
          <Button variant="outline">Try Another Prompt</Button>
        </Link>
        <Link href="/submit?mode=arena">
          <Button>Contribute to Arena</Button>
        </Link>
      </div>
    </div>
  );
}
