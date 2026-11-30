import React, { useEffect, useMemo, useState } from 'react';
import { Database, Download, FileJson, Lock, Search, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { apiDownload, apiFetch } from '../lib/api';

interface DatasetInfo {
  path: string;
  recordCount: number;
}

interface SourceFileInfo {
  sourcePath: string;
  jsonPath: string;
  language: string;
  lineCount: number;
}

interface AdminManifest {
  project: string;
  generatedAt: string;
  combinedFile: string;
  bundleSizeBytes: number;
  convertedSourceFiles: SourceFileInfo[];
  datasets: Record<string, DatasetInfo>;
}

interface PublicDatasetsPayload {
  project: string;
  generatedAt: string;
  datasets: Record<string, DatasetInfo>;
}

export function JsonExportModal({
  open,
  onClose,
  onNotify,
}: {
  open: boolean;
  onClose: () => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}) {
  const { profile, signInWithGoogle } = useAuth();
  const [publicData, setPublicData] = useState<PublicDatasetsPayload | null>(null);
  const [adminManifest, setAdminManifest] = useState<AdminManifest | null>(null);
  const [search, setSearch] = useState('');
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const isAdmin = profile?.role === 'admin';

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    const tasks: Promise<void>[] = [
      apiFetch<PublicDatasetsPayload>('/api/export/datasets')
        .then((d) => setPublicData(d))
        .catch((err) => onNotify('error', err.message || 'Unable to load dataset list.')),
    ];

    if (isAdmin) {
      tasks.push(
        apiFetch<AdminManifest>('/api/admin/export/manifest')
          .then((m) => setAdminManifest(m))
          .catch((err) => onNotify('error', err.message || 'Unable to load project export manifest.'))
      );
    } else {
      setAdminManifest(null);
    }

    Promise.all(tasks).finally(() => setLoading(false));
  }, [open, isAdmin]);

  const filteredSourceFiles = useMemo(() => {
    const list = adminManifest?.convertedSourceFiles || [];
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (f) => f.sourcePath.toLowerCase().includes(q) || f.language.toLowerCase().includes(q)
    );
  }, [adminManifest, search]);

  if (!open) return null;

  const runDownload = async (key: string, url: string, fallbackName: string) => {
    setDownloadingKey(key);
    try {
      await apiDownload(url, fallbackName);
      onNotify('success', `Downloaded ${fallbackName}`);
    } catch (err: any) {
      onNotify('error', err.message || `Failed to download ${fallbackName}`);
    } finally {
      setDownloadingKey(null);
    }
  };

  const datasetsEntries = Object.entries(publicData?.datasets || {});

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm p-4">
      <div className="relative w-full max-w-4xl max-h-[88vh] flex flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D121F] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-blue-600/15 text-blue-500 flex items-center justify-center">
              <FileJson className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-slate-950 dark:text-white">
                Download JSON Exports
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Download the complete TECHVERSE project JSON bundle, individual converted source files, or catalog datasets.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close download modal"
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-8">
          {loading && !publicData && (
            <div className="text-sm text-slate-500 dark:text-slate-400 py-8 text-center">
              Loading available JSON exports...
            </div>
          )}

          {/* Section 1: Full Project Source Files (Admin-protected) */}
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-sm font-bold text-slate-950 dark:text-white">
                  Full Project Files (39 Source Files + Asset Index)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  All frontend, backend, database schema, and configuration files converted to JSON (secrets excluded).
                </p>
              </div>
              {isAdmin && adminManifest && (
                <button
                  type="button"
                  disabled={downloadingKey === 'bundle'}
                  onClick={() =>
                    runDownload(
                      'bundle',
                      '/api/admin/export/project-files',
                      'techverse-project-files.json'
                    )
                  }
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
                >
                  <Download className="w-3.5 h-3.5" />
                  {downloadingKey === 'bundle'
                    ? 'Downloading...'
                    : `Download All Files (${Math.max(1, Math.round(adminManifest.bundleSizeBytes / 1024))} KB)`}
                </button>
              )}
            </div>

            {!isAdmin ? (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#111726] p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-start gap-3 max-w-xl">
                  <Lock className="w-4 h-4 text-blue-500 mt-0.5 shrink-0" />
                  <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
                    <div className="font-semibold text-slate-900 dark:text-white">
                      Admin Sign-In Required for Full Source Code Bundle
                    </div>
                    <p>
                      {profile
                        ? `Signed in as ${profile.email} (member role). Full source code exports require administrator privileges.`
                        : 'Sign in with your administrator Google account to download the combined project-files.json bundle and all 39 individual source JSON files.'}
                    </p>
                  </div>
                </div>
                {!profile && (
                  <button
                    type="button"
                    onClick={() => signInWithGoogle()}
                    className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold cursor-pointer"
                  >
                    Sign In with Google
                  </button>
                )}
              </div>
            ) : (
              adminManifest && (
                <div className="space-y-3">
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Filter 39 converted source files (e.g., server.ts, AdminView, schema)..."
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#111726] pl-9 pr-3 py-2 text-xs text-slate-950 dark:text-white focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div className="max-h-56 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-200 dark:divide-slate-800">
                    {filteredSourceFiles.map((file) => {
                      const filename = `${file.sourcePath.split('/').pop()}.json`;
                      const key = `src:${file.jsonPath}`;
                      return (
                        <div
                          key={file.jsonPath}
                          className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs hover:bg-slate-50 dark:hover:bg-slate-900/50"
                        >
                          <div className="min-w-0">
                            <div className="font-mono text-slate-900 dark:text-slate-100 truncate">
                              {file.sourcePath}.json
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              {file.language} · {file.lineCount} lines
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={downloadingKey === key}
                            onClick={() =>
                              runDownload(
                                key,
                                `/api/admin/export/file?path=${encodeURIComponent(file.jsonPath)}`,
                                filename
                              )
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-blue-500 hover:text-blue-500 font-medium shrink-0 cursor-pointer disabled:opacity-50"
                          >
                            <Download className="w-3 h-3" />
                            {downloadingKey === key ? '...' : 'Download'}
                          </button>
                        </div>
                      );
                    })}
                    {filteredSourceFiles.length === 0 && (
                      <div className="px-4 py-6 text-center text-xs text-slate-500">
                        No source files match "{search}".
                      </div>
                    )}
                  </div>
                </div>
              )
            )}
          </section>

          {/* Section 2: Structured Catalog Datasets (Immediately downloadable) */}
          <section className="space-y-4 pt-4 border-t border-slate-200 dark:border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-sm font-bold text-slate-950 dark:text-white flex items-center gap-2">
                  <Database className="w-4 h-4 text-cyan-500" />
                  Catalog &amp; Hardware Datasets (9 JSON Files)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Structured INR hardware catalog, specs, prices, retailers, benchmarks, compatibility rules, and articles.
                </p>
              </div>
              <button
                type="button"
                disabled={downloadingKey === 'catalog'}
                onClick={() =>
                  runDownload('catalog', '/api/export/catalog', 'techverse-catalog-data.json')
                }
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-cyan-500/50 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
              >
                <Download className="w-3.5 h-3.5" />
                {downloadingKey === 'catalog' ? 'Downloading...' : 'Download All Datasets (JSON)'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {datasetsEntries.map(([name, info]) => {
                const key = `data:${name}`;
                return (
                  <div
                    key={name}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#111726] px-3.5 py-3"
                  >
                    <div className="min-w-0">
                      <div className="font-mono text-xs font-semibold text-slate-900 dark:text-white truncate">
                        {name}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {info.recordCount} records
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={downloadingKey === key}
                      onClick={() => runDownload(key, `/api/export/data/${encodeURIComponent(name)}`, name)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-white dark:bg-[#0D121F] border border-slate-300 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:border-blue-500 hover:text-blue-500 shrink-0 cursor-pointer disabled:opacity-50"
                    >
                      <Download className="w-3 h-3" />
                      {downloadingKey === key ? '...' : 'JSON'}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
