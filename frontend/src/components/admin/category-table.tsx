'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface CategoryRow {
  category: string;
  modelName: string;
  avgScore: number;
  winRate: number;
  count: number;
}

interface CategoryTableProps {
  data: CategoryRow[];
}

export function CategoryTable({ data }: CategoryTableProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Performance by Category</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b">
                <th className="text-left py-3 px-2 font-medium">Category</th>
                <th className="text-left py-3 px-2 font-medium">Model</th>
                <th className="text-right py-3 px-2 font-medium">Avg Score</th>
                <th className="text-right py-3 px-2 font-medium">Win Rate</th>
                <th className="text-right py-3 px-2 font-medium">Runs</th>
              </tr>
            </thead>
            <tbody>
              {data.map((row, i) => (
                <tr key={i} className="border-b last:border-0">
                  <td className="py-3 px-2 capitalize">
                    {row.category.replace(/_/g, ' ')}
                  </td>
                  <td className="py-3 px-2">{row.modelName}</td>
                  <td className="py-3 px-2 text-right">
                    {row.avgScore.toFixed(1)}
                  </td>
                  <td className="py-3 px-2 text-right">
                    {row.winRate.toFixed(1)}%
                  </td>
                  <td className="py-3 px-2 text-right">{row.count}</td>
                </tr>
              ))}
              {data.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-muted-foreground">
                    No data available
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
