'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { submitPrompt } from '@/lib/api';

const CATEGORIES = [
  { value: '', label: 'Auto-detect' },
  { value: 'coding', label: 'Coding' },
  { value: 'informative_questions', label: 'Informative Questions' },
  { value: 'reasoning', label: 'Reasoning' },
  { value: 'image_analysis', label: 'Image Analysis' },
  { value: 'other', label: 'Other' },
];

export default function SubmitPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialMode = searchParams.get('mode') === 'router' ? 'router' : 'arena';

  const [content, setContent] = useState('');
  const [category, setCategory] = useState('');
  const [mode, setMode] = useState<'arena' | 'router'>(initialMode);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    if (!content.trim()) return;
    setLoading(true);
    setError(null);

    try {
      if (mode === 'router') {
        // Pass prompt data via sessionStorage — the routed page streams directly
        const streamPayload = {
          content: content.trim(),
          category: category || undefined,
        };
        sessionStorage.setItem('router:pending', JSON.stringify(streamPayload));
        router.push('/routed/stream');
      } else {
        const result = await submitPrompt(content.trim(), category || undefined);
        router.push(`/evaluate/${result.id}`);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to submit prompt');
      setLoading(false);
    }
  };

  return (
    <div className="container mx-auto max-w-3xl px-4 py-12">
      <Card>
        <CardHeader>
          <CardTitle>Submit a Prompt</CardTitle>
          <CardDescription>
            {mode === 'router'
              ? 'The smart router will classify your prompt and route it to the best model.'
              : 'Your prompt will be sent to all models for a blind head-to-head comparison.'}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Mode Toggle */}
          <div className="flex rounded-lg border p-1 bg-muted/50">
            <button
              onClick={() => setMode('router')}
              className={`flex-1 py-2 px-4 rounded-md text-sm font-medium transition-colors ${
                mode === 'router'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
              disabled={loading}
            >
              Smart Router
            </button>
            <button
              onClick={() => setMode('arena')}
              className={`flex-1 py-2 px-4 rounded-md text-sm font-medium transition-colors ${
                mode === 'arena'
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
              disabled={loading}
            >
              Arena Mode
            </button>
          </div>

          <div>
            <Textarea
              placeholder="Enter your prompt here... Ask anything — a coding question, a reasoning puzzle, a general knowledge question."
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="min-h-[200px] text-base"
              disabled={loading}
            />
            <p className="text-xs text-muted-foreground mt-2">
              {content.length} characters
            </p>
          </div>

          <div>
            <label className="text-sm font-medium mb-2 block">
              Category{' '}
              {mode === 'router' ? '(helps routing)' : '(optional)'}
            </label>
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.value}
                  onClick={() => setCategory(cat.value)}
                  disabled={loading}
                  className="focus:outline-none"
                >
                  <Badge
                    variant={category === cat.value ? 'default' : 'outline'}
                    className="cursor-pointer hover:bg-primary/10 transition-colors px-3 py-1"
                  >
                    {cat.label}
                  </Badge>
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="text-sm text-destructive bg-destructive/10 p-3 rounded-md">
              {error}
            </div>
          )}

          <Button
            onClick={handleSubmit}
            disabled={!content.trim() || loading}
            className={`w-full ${mode === 'router' ? 'bg-emerald-600 hover:bg-emerald-700' : ''}`}
            size="lg"
          >
            {loading ? (
              <span className="flex items-center gap-2">
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                {mode === 'router'
                  ? 'Classifying & routing...'
                  : 'Sending to models...'}
              </span>
            ) : mode === 'router' ? (
              'Route to Best Model'
            ) : (
              'Submit to Arena'
            )}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
