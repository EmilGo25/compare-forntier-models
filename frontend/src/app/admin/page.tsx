'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { StatsCard } from '@/components/admin/stats-card';
import { ModelChart } from '@/components/admin/model-chart';
import { CategoryTable } from '@/components/admin/category-table';
import { getAdminStats, getAdminCategoryStats, getAdminRecentActivity } from '@/lib/api';

interface ModelStats {
  modelId: string;
  modelName: string;
  provider: string;
  avgScore: number;
  winRate: number;
  totalRuns: number;
  avgLatencyMs: number;
  failureRate: number;
}

interface CategoryRow {
  category: string;
  modelId: string;
  modelName: string;
  avgScore: number;
  winRate: number;
  count: number;
}

const CATEGORIES = [
  { value: '', label: 'All Categories' },
  { value: 'coding', label: 'Coding' },
  { value: 'informative_questions', label: 'Informative Questions' },
  { value: 'reasoning', label: 'Reasoning' },
  { value: 'image_analysis', label: 'Image Analysis' },
  { value: 'other', label: 'Other' },
];

export default function AdminPage() {
  const [adminKey, setAdminKey] = useState('');
  const [authenticated, setAuthenticated] = useState(false);
  const [stats, setStats] = useState<ModelStats[]>([]);
  const [categoryStats, setCategoryStats] = useState<CategoryRow[]>([]);
  const [recentActivity, setRecentActivity] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const loadData = async (key: string) => {
    setLoading(true);
    setError(null);
    try {
      const filters: { category?: string; dateFrom?: string; dateTo?: string } = {};
      if (categoryFilter) filters.category = categoryFilter;
      if (dateFrom) filters.dateFrom = dateFrom;
      if (dateTo) filters.dateTo = dateTo;

      const [statsData, catData, recentData] = await Promise.all([
        getAdminStats(key, filters),
        getAdminCategoryStats(key, categoryFilter || undefined),
        getAdminRecentActivity(key),
      ]);

      setStats(statsData);
      setCategoryStats(catData);
      setRecentActivity(recentData);
      setAuthenticated(true);
    } catch (err: any) {
      setError(err.message || 'Failed to load admin data');
      if (err.message?.includes('403') || err.message?.includes('Forbidden')) {
        setAuthenticated(false);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = () => {
    if (!adminKey.trim()) return;
    loadData(adminKey);
  };

  useEffect(() => {
    if (authenticated && adminKey) {
      loadData(adminKey);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categoryFilter, dateFrom, dateTo]);

  if (!authenticated) {
    return (
      <div className="container mx-auto max-w-md px-4 py-24">
        <Card>
          <CardHeader>
            <CardTitle>Admin Dashboard</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Input
              type="password"
              placeholder="Enter admin API key"
              value={adminKey}
              onChange={(e) => setAdminKey(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleLogin()}
            />
            {error && (
              <p className="text-sm text-destructive">{error}</p>
            )}
            <Button onClick={handleLogin} className="w-full" disabled={loading}>
              {loading ? 'Authenticating...' : 'Access Dashboard'}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const totalRuns = stats.reduce((sum, s) => sum + s.totalRuns, 0);
  const totalModels = stats.length;
  const totalEvaluations = recentActivity.filter(
    (a) => a.blindPresentation?.evaluation,
  ).length;

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-8">
        <h1 className="text-2xl font-bold">Admin Dashboard</h1>
        <div className="flex items-center gap-3">
          <div className="flex gap-2">
            {CATEGORIES.map((cat) => (
              <button key={cat.value} onClick={() => setCategoryFilter(cat.value)}>
                <Badge
                  variant={categoryFilter === cat.value ? 'default' : 'outline'}
                  className="cursor-pointer"
                >
                  {cat.label}
                </Badge>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex gap-3 mb-6">
        <Input
          type="date"
          placeholder="From"
          value={dateFrom}
          onChange={(e) => setDateFrom(e.target.value)}
          className="w-40"
        />
        <Input
          type="date"
          placeholder="To"
          value={dateTo}
          onChange={(e) => setDateTo(e.target.value)}
          className="w-40"
        />
        {(dateFrom || dateTo) && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setDateFrom('');
              setDateTo('');
            }}
          >
            Clear dates
          </Button>
        )}
      </div>

      {/* Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
        <StatsCard title="Total Model Runs" value={totalRuns} />
        <StatsCard title="Active Models" value={totalModels} />
        <StatsCard title="Evaluations" value={totalEvaluations} />
        <StatsCard
          title="Avg Latency"
          value={
            stats.length > 0
              ? `${Math.round(stats.reduce((s, m) => s + m.avgLatencyMs, 0) / stats.length)}ms`
              : '—'
          }
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        <ModelChart
          title="Average Score by Model"
          data={stats.map((s) => ({ name: s.modelName, value: s.avgScore }))}
          color="#3b82f6"
          valueLabel="Avg Score"
        />
        <ModelChart
          title="Win Rate by Model (%)"
          data={stats.map((s) => ({ name: s.modelName, value: s.winRate }))}
          color="#10b981"
          valueLabel="Win Rate %"
        />
        <ModelChart
          title="Average Latency by Model (ms)"
          data={stats.map((s) => ({
            name: s.modelName,
            value: s.avgLatencyMs,
          }))}
          color="#f59e0b"
          valueLabel="Latency (ms)"
        />
        <ModelChart
          title="Failure Rate by Model (%)"
          data={stats.map((s) => ({
            name: s.modelName,
            value: s.failureRate,
          }))}
          color="#ef4444"
          valueLabel="Failure %"
        />
      </div>

      {/* Category Table */}
      <div className="mb-8">
        <CategoryTable data={categoryStats} />
      </div>

      {/* Recent Activity */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Recent Activity</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {recentActivity.slice(0, 10).map((activity: any) => (
              <div
                key={activity.id}
                className="flex items-center justify-between p-3 rounded-lg bg-muted/50"
              >
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">
                    {activity.content?.slice(0, 80)}...
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    <Badge variant="outline" className="mr-2">
                      {activity.category?.toLowerCase().replace(/_/g, ' ')}
                    </Badge>
                    {new Date(activity.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <div className="text-right ml-4">
                  {activity.blindPresentation?.evaluation ? (
                    <Badge variant="default">Evaluated</Badge>
                  ) : activity.blindPresentation ? (
                    <Badge variant="secondary">Pending eval</Badge>
                  ) : (
                    <Badge variant="outline">Processing</Badge>
                  )}
                </div>
              </div>
            ))}
            {recentActivity.length === 0 && (
              <p className="text-center text-muted-foreground py-8">
                No activity yet
              </p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
