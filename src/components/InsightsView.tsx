import React, { useState, useEffect } from 'react';
import { ArrowLeft } from 'lucide-react';
import type { ArticleRecord } from '../shared/types';
import { formatDateShort } from '../lib/utils';
import { ProductImage } from './ui/Primitives';

export function InsightsView({
  articles,
  initialArticleId,
  onClearInitial,
}: {
  articles: ArticleRecord[];
  initialArticleId: string | null;
  onClearInitial: () => void;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(initialArticleId);

  useEffect(() => {
    if (initialArticleId) {
      setSelectedId(initialArticleId);
      onClearInitial();
    }
  }, [initialArticleId]);

  const activeArticle = selectedId ? articles.find((a) => a.id === selectedId) : null;

  if (activeArticle) {
    return (
      <article className="max-w-3xl mx-auto px-4 sm:px-6 py-12 space-y-8">
        <button
          onClick={() => setSelectedId(null)}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Tech Insights
        </button>

        <header className="space-y-4">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {activeArticle.category} · {activeArticle.readMinutes} min read · {formatDateShort(activeArticle.publishedAt)} · By{' '}
            {activeArticle.author}
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-950 dark:text-white leading-tight">
            {activeArticle.title}
          </h1>
          <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed">
            {activeArticle.excerpt}
          </p>
        </header>

        <div className="aspect-[16/9] rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800">
          <ProductImage src={activeArticle.imageUrl} alt={activeArticle.title} className="w-full h-full object-cover" />
        </div>

        <div className="space-y-5 text-base text-slate-700 dark:text-slate-300 leading-relaxed">
          {activeArticle.content.map((para, idx) => (
            <p key={idx}>{para}</p>
          ))}
        </div>
      </article>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="max-w-2xl">
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-950 dark:text-white tracking-tight">
          Tech Insights &amp; Buying Guides
        </h1>
        <p className="mt-2 text-sm sm:text-base text-slate-600 dark:text-slate-400">
          Practical engineering guides focused on Indian INR price-to-performance, thermals, and upgrade longevity.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {articles.map((art) => (
          <button
            key={art.id}
            onClick={() => setSelectedId(art.id)}
            className="text-left group rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D121E] overflow-hidden flex flex-col cursor-pointer"
          >
            <div className="aspect-[16/10] w-full overflow-hidden bg-slate-100 dark:bg-[#131928]">
              <ProductImage
                src={art.imageUrl}
                alt={art.title}
                className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
              />
            </div>
            <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
              <div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {art.category} · {art.readMinutes} min read · {formatDateShort(art.publishedAt)}
                </div>
                <h2 className="mt-2 text-lg font-bold text-slate-950 dark:text-white group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                  {art.title}
                </h2>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{art.excerpt}</p>
              </div>
              <div className="text-xs font-semibold text-blue-600 dark:text-blue-400">Read full guide</div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
