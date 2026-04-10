'use client';

import { useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ResponseCard } from '@/components/evaluation/response-card';
import { usePolling } from '@/hooks/use-polling';
import { getPromptStatus, getBlindResponses, submitEvaluation } from '@/lib/api';

interface BlindResponse {
  label: string;
  content: string;
  latencyMs: number;
  tokenCount?: number;
}

export default function EvaluatePage() {
  const params = useParams();
  const promptId = params.promptId as string;

  const [responses, setResponses] = useState<BlindResponse[]>([]);
  const [blindPresentationId, setBlindPresentationId] = useState<string | null>(null);
  const [scores, setScores] = useState<Record<string, number>>({});
  const [bestLabel, setBestLabel] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [responsesLoaded, setResponsesLoaded] = useState(false);

  const statusFetcher = useCallback(() => getPromptStatus(promptId), [promptId]);
  const isReady = useCallback(
    (data: { ready: boolean } | null) => {
      if (data?.ready && !responsesLoaded) {
        // Load blind responses
        getBlindResponses(promptId).then((result) => {
          setResponses(result.responses);
          setBlindPresentationId(result.blindPresentationId);
          setResponsesLoaded(true);
        });
        return true;
      }
      return !!data?.ready;
    },
    [promptId, responsesLoaded],
  );

  const { data: status, loading } = usePolling(statusFetcher, isReady, 1500);

  const handleSubmitEvaluation = async () => {
    if (!bestLabel || !blindPresentationId) return;
    setSubmitting(true);
    setSubmitError(null);

    try {
      const scoreArray = Object.entries(scores).map(([responseLabel, score]) => ({
        responseLabel,
        score,
      }));

      await submitEvaluation({
        blindPresentationId,
        bestResponseLabel: bestLabel,
        scores: scoreArray.length > 0 ? scoreArray : undefined,
      });

      setSubmitted(true);
    } catch (err: any) {
      setSubmitError(err.message || 'Failed to submit evaluation');
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="container mx-auto max-w-3xl px-4 py-12">
        <Card>
          <CardHeader>
            <CardTitle className="text-center">Evaluation Submitted</CardTitle>
          </CardHeader>
          <CardContent className="text-center space-y-4">
            <p className="text-muted-foreground">
              Thank you for your evaluation! You selected{' '}
              <span className="font-semibold text-foreground">{bestLabel}</span>{' '}
              as the best response.
            </p>
            {Object.keys(scores).length > 0 && (
              <div className="inline-flex flex-wrap gap-2 justify-center">
                {Object.entries(scores).map(([label, score]) => (
                  <span
                    key={label}
                    className="text-sm bg-muted px-3 py-1 rounded-full"
                  >
                    {label}: {score}/10
                  </span>
                ))}
              </div>
            )}
            <div className="pt-4">
              <Button onClick={() => (window.location.href = '/submit')}>
                Submit Another Prompt
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (loading || !responsesLoaded) {
    return (
      <div className="container mx-auto max-w-3xl px-4 py-12">
        <Card>
          <CardContent className="py-12 text-center">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent mx-auto mb-4" />
            <h3 className="text-lg font-semibold mb-2">
              Waiting for model responses...
            </h3>
            {status && (
              <p className="text-sm text-muted-foreground">
                {status.completed} of {status.total} models have responded
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto max-w-4xl px-4 py-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold mb-2">Head-to-Head Comparison</h1>
        <p className="text-muted-foreground">
          Two anonymous responses from different models. Score them optionally
          (1-10), then pick the better one. Model identities are hidden.
        </p>
      </div>

      <div className="space-y-6">
        {responses.map((response) => (
          <ResponseCard
            key={response.label}
            label={response.label}
            content={response.content}
            latencyMs={response.latencyMs}
            tokenCount={response.tokenCount}
            score={scores[response.label] ?? null}
            isSelected={bestLabel === response.label}
            onScoreChange={(score) =>
              setScores((prev) => ({ ...prev, [response.label]: score }))
            }
            onSelect={() => setBestLabel(response.label)}
          />
        ))}
      </div>

      {submitError && (
        <div className="mt-4 text-sm text-destructive bg-destructive/10 p-3 rounded-md">
          {submitError}
        </div>
      )}

      <div className="mt-8 flex justify-end">
        <Button
          size="lg"
          onClick={handleSubmitEvaluation}
          disabled={!bestLabel || submitting}
        >
          {submitting ? (
            <span className="flex items-center gap-2">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
              Submitting...
            </span>
          ) : bestLabel ? (
            'Submit Evaluation'
          ) : (
            'Select a best response first'
          )}
        </Button>
      </div>
    </div>
  );
}
