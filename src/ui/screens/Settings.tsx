import { useRef } from 'react';
import { useStore, exportProgress, importProgress } from '../store';
import { listProfiles, activeProfile, switchProfile, deleteProfile, renameProfile } from '../profiles';
import { navigate } from '../router';
import { play } from '../sound';
export default function Settings() {
  const settings = useStore((s) => s.settings);
  const set = useStore((s) => s.setSettings);
  const reset = useStore((s) => s.resetProgress);
  const fileRef = useRef<HTMLInputElement>(null);
  const prof = activeProfile();
  const profiles = listProfiles();
  const download = () => { const blob = new Blob([exportProgress()], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `dfs-${prof?.name ?? 'pilot'}-${new Date().toISOString().slice(0, 10)}.json`; a.click(); };
  const upload = async (f: File) => { if (importProgress(await f.text())) alert('Progress imported.'); else alert('That file is not a Duel Flight School export.'); };
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="rise"><div className="eyebrow">Settings</div><h1 className="font-display text-3xl">Cockpit</h1></div>
      <div className="panel space-y-3 p-5">
        <div className="font-display text-lg">Pilots on this device</div>
        <p className="text-sm text-moon-300">Progress is stored in this browser only. Each pilot has separate stats. To move progress to another device, export it here and import it there.</p>
        <div className="space-y-2">{profiles.map((p) => <div key={p.id} className="flex flex-wrap items-center gap-2 rounded-xl bg-white/[0.05] px-3 py-2 hairline"><span className="flex-1 font-medium">{p.name}{p.id === prof?.id && <span className="chip-luna ml-2 !min-h-0 !py-0.5 text-2xs">active</span>}</span>{p.id !== prof?.id && <button className="btn-ghost !min-h-[34px] !py-1 text-xs" onClick={() => switchProfile(p.id)}>Switch</button>}<button className="btn-ghost !min-h-[34px] !py-1 text-xs" onClick={() => { const n = prompt('New name', p.name); if (n) { renameProfile(p.id, n); location.reload(); } }}>Rename</button>{profiles.length > 1 && <button className="btn-ghost !min-h-[34px] !py-1 text-xs !text-rose-200" onClick={() => { if (confirm(`Remove ${p.name}? Their progress stays in storage but is no longer listed.`)) { deleteProfile(p.id); location.reload(); } }}>Remove</button>}</div>)}</div>
        <div className="flex flex-wrap gap-2"><button className="btn-ghost" onClick={() => navigate('welcome')}>+ New pilot / switch</button><button className="btn-ghost" onClick={download}>Export progress</button><button className="btn-ghost" onClick={() => fileRef.current?.click()}>Import progress</button><input ref={fileRef} type="file" accept="application/json" className="hidden" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} /><button className="btn-ghost" onClick={() => navigate('welcome', { force: '1' })}>Replay orientation</button><a className="btn-ghost" href="#/glossary">Glossary</a></div>
      </div>
      <div className="panel space-y-4 p-5">
        <div className="font-display text-lg">Sound & motion</div>
        <label className="flex items-center justify-between gap-3"><span>Sound cues</span><input type="checkbox" checked={settings.sound} onChange={(e) => { set({ sound: e.target.checked }); if (e.target.checked) setTimeout(() => play('good'), 50); }} /></label>
        <label className="flex items-center justify-between gap-3"><span>Volume</span><input type="range" min={0} max={1} step={0.05} value={settings.volume} onChange={(e) => set({ volume: Number(e.target.value) })} onMouseUp={() => play('select')} onTouchEnd={() => play('select')} /></label>
        <label className="flex items-center justify-between gap-3"><span>Animation speed</span><select className="rounded-lg bg-night-700 px-2 py-1" value={settings.animSpeed} onChange={(e) => set({ animSpeed: e.target.value as 'off' | 'fast' | 'normal' })}><option value="off">Off</option><option value="fast">Fast</option><option value="normal">Normal</option></select></label>
        <label className="flex items-center justify-between gap-3"><span>Auto-confirm prompts that have a single option</span><input type="checkbox" checked={settings.autoSingleChoice} onChange={(e) => set({ autoSingleChoice: e.target.checked })} /></label>
        <label className="flex items-center justify-between gap-3"><span>Show rule hints next to actions</span><input type="checkbox" checked={settings.showRuleHints} onChange={(e) => set({ showRuleHints: e.target.checked })} /></label>
        <label className="block"><span className="block">Card image URL template (optional, lawful sources / your own scans)</span><input className="mt-1 w-full rounded-lg bg-night-700 px-2 py-1 text-sm" placeholder="bundled images (default) — type none for text-only cards" value={settings.imageTemplate} onChange={(e) => set({ imageTemplate: e.target.value })} /><span className="text-xs text-moon-400">Empty = bundled local images. Type <b>none</b> for text-only cards. Placeholders for your own scans: {'{passcode}'}, {'{id}'}, {'{konamiId}'}.</span></label>
      </div>
      <div className="panel p-5">
        <div className="font-display text-lg">Danger zone</div>
        <button className="btn-danger mt-2" onClick={() => { if (confirm(`Reset all training progress for ${prof?.name ?? 'this pilot'}?`)) reset(); }}>Reset this pilot's progress</button>
      </div>
      <div className="panel p-5 text-sm text-moon-300">Developer: <a className="text-luna-200 underline" href="#/rules">Rules Test Dashboard</a></div>
    </div>
  );
}
