import type { DirectoryItem } from '../types/directory';

export function buildPortableSingleFileHtml(items: DirectoryItem[]): string {
  const safeDataJson = JSON.stringify(items).replace(/</g, '\\u003c');
  return `<!doctype html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>PustakaLink — Arsip Portabel Offline</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <script src="https://unpkg.com/lucide@latest"></script>
</head>
<body class="bg-slate-50 text-slate-900 min-h-screen p-6">
  <div class="max-w-5xl mx-auto">
    <header class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-slate-200 mb-6">
      <div>
        <h1 class="text-2xl font-bold tracking-tight">PustakaLink — Arsip Offline</h1>
        <p class="text-sm text-slate-500 mt-1">Diekspor pada ${new Date().toLocaleString('id-ID')}</p>
      </div>
      <input id="searchInput" type="search" placeholder="Cari nama, WA, catatan, atau URL..." class="w-full sm:w-80 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
    </header>
    <div id="grid" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"></div>
  </div>
  <script>
    const ITEMS = ${safeDataJson};
    const grid = document.getElementById('grid');
    const searchInput = document.getElementById('searchInput');
    function escapeHtml(str) {
      return String(str || '').replace(/[&<>"']/g, s => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s]));
    }
    function render(query) {
      const q = (query || '').trim().toLowerCase();
      const filtered = ITEMS.filter(it => !q || [it.name, it.waNumber, it.notes, it.url, it.folder].some(v => String(v || '').toLowerCase().includes(q)));
      filtered.sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || b.updatedAt - a.updatedAt);
      grid.innerHTML = filtered.map(it => \`
        <article class="bg-white border border-slate-200 rounded-xl p-4 shadow-sm flex flex-col gap-3">
          \${it.imageDataUrl ? \`<img src="\${escapeHtml(it.imageDataUrl)}" alt="\${escapeHtml(it.name)}" class="w-full h-36 object-cover rounded-lg border border-slate-100" />\` : ''}
          <div>
            <div class="text-xs text-slate-500 mb-1">\${escapeHtml(it.folder)}\${it.pinned ? ' · Disematkan' : ''}</div>
            <h2 class="font-semibold text-base text-slate-900">\${escapeHtml(it.name)}</h2>
          </div>
          \${it.waNumber ? \`<div class="text-xs font-mono text-emerald-700">WA: \${escapeHtml(it.waNumber)}</div>\` : ''}
          <a href="\${escapeHtml(it.url)}" target="_blank" rel="noopener noreferrer" class="text-xs font-mono text-blue-600 hover:underline break-all">\${escapeHtml(it.url)}</a>
          \${it.notes ? \`<p class="text-sm text-slate-600 whitespace-pre-line">\${escapeHtml(it.notes)}</p>\` : ''}
        </article>
      \`).join('') || '<p class="text-sm text-slate-500 col-span-full">Tidak ada data yang cocok.</p>';
      if (window.lucide) window.lucide.createIcons();
    }
    searchInput.addEventListener('input', e => render(e.target.value));
    render('');
  </script>
</body>
</html>`;
}
