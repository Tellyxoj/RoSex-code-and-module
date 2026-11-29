import { useState } from 'react';
import { IMPROVEMENTS_LIST, ImprovementItem, ORIGINAL_SCRIPT } from '../types/watermelon';

type CategoryFilter = 'All' | ImprovementItem['category'];

export function ImprovementsAudit() {
  const [filter, setFilter] = useState<CategoryFilter>('All');

  const filtered =
    filter === 'All'
      ? IMPROVEMENTS_LIST
      : IMPROVEMENTS_LIST.filter((item) => item.category === filter);

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Engineering Audit &amp; Bug Fixes
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              {filtered.length} improvements over original LocalScript
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['All', 'Physics', 'Lifecycle', 'Visuals', 'Architecture'] as const).map(
              (cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setFilter(cat)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    filter === cat
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {cat}
                </button>
              )
            )}
          </div>
        </div>

        <div className="divide-y divide-slate-200">
          {filtered.map((item, idx) => (
            <div key={item.id} className="p-5 grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-4 space-y-1">
                <div className="flex items-center gap-2 text-xs text-slate-500 tabular-nums">
                  <span>0{idx + 1}</span>
                  <span aria-hidden="true">·</span>
                  <span>{item.category}</span>
                </div>
                <h3 className="text-sm font-semibold text-slate-900">{item.title}</h3>
              </div>

              <div className="md:col-span-4 space-y-1">
                <span className="block text-xs font-medium text-slate-500">
                  Original Behavior
                </span>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {item.originalIssue}
                </p>
              </div>

              <div className="md:col-span-4 space-y-1">
                <span className="block text-xs font-medium text-emerald-700">
                  Improved Implementation
                </span>
                <p className="text-xs text-slate-800 leading-relaxed">
                  {item.improvement}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Original Input Script
            </h3>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              {ORIGINAL_SCRIPT.split('\n').length} lines · Baseline reference
            </p>
          </div>
        </div>
        <div className="bg-slate-950 text-slate-100 overflow-x-auto">
          <pre className="p-5 text-xs font-mono leading-6 tabular-nums">
            <code>
              {ORIGINAL_SCRIPT.split('\n').map((line, i) => (
                <div key={i} className="flex">
                  <span className="select-none text-slate-600 w-9 shrink-0 text-right pr-4">
                    {i + 1}
                  </span>
                  <span className="whitespace-pre text-slate-300">{line || ' '}</span>
                </div>
              ))}
            </code>
          </pre>
        </div>
      </div>
    </div>
  );
}
