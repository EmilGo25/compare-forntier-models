'use client';

import Link from 'next/link';

export function Header() {
  return (
    <header className="border-b">
      <div className="container mx-auto flex h-16 items-center justify-between px-4">
        <Link href="/" className="flex items-center space-x-2">
          <div className="h-8 w-8 rounded-lg bg-primary flex items-center justify-center">
            <span className="text-primary-foreground font-bold text-sm">BB</span>
          </div>
          <span className="text-xl font-bold">BlindBench</span>
        </Link>
        <nav className="flex items-center space-x-6">
          <Link
            href="/submit?mode=router"
            className="text-sm font-medium text-emerald-600 hover:text-emerald-700 transition-colors"
          >
            Smart Router
          </Link>
          <Link
            href="/submit?mode=arena"
            className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
          >
            Arena
          </Link>
          <Link
            href="/admin"
            className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
          >
            Admin
          </Link>
        </nav>
      </div>
    </header>
  );
}
