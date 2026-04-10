'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

interface ResponseCardProps {
  label: string;
  content: string;
  latencyMs: number;
  tokenCount?: number;
  score: number | null;
  isSelected: boolean;
  onScoreChange: (score: number) => void;
  onSelect: () => void;
}

export function ResponseCard({
  label,
  content,
  latencyMs,
  score,
  isSelected,
  onScoreChange,
  onSelect,
}: ResponseCardProps) {
  return (
    <Card
      className={`transition-all ${
        isSelected ? 'ring-2 ring-primary border-primary' : ''
      }`}
    >
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg">{label}</CardTitle>
          <div className="flex items-center gap-2">
            <Badge variant="secondary">{(latencyMs / 1000).toFixed(1)}s</Badge>
            {isSelected && <Badge variant="default">Best</Badge>}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="bg-muted/50 rounded-md p-4 max-h-96 overflow-y-auto">
          <pre className="whitespace-pre-wrap text-sm font-mono leading-relaxed">
            {content}
          </pre>
        </div>

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="text-sm font-medium">Score:</span>
            <div className="flex gap-1">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                <button
                  key={n}
                  onClick={() => onScoreChange(n)}
                  className={`w-8 h-8 rounded text-xs font-medium transition-colors ${
                    score === n
                      ? 'bg-primary text-primary-foreground'
                      : 'bg-muted hover:bg-muted-foreground/20'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          <Button
            variant={isSelected ? 'default' : 'outline'}
            onClick={onSelect}
            size="sm"
          >
            {isSelected ? 'Selected as Best' : 'Select as Best'}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
