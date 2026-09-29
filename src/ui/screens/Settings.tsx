import { useRef, useState, type ReactNode } from 'react';
import { useStore, exportProgress, importProgress, type ThemePref, type AnimSpeed } from '../store';
import { listProfiles, activeProfile, switchProfile, deleteProfile, renameProfile, type Profile } from '../profiles';
import { navigate, href } from '../router';
import { play } from '../sound';
import { Icon, type IconName } from '../components/Icon';
import { ConfirmDialog, Dialog, PageHeader, Segmented, Toggle } from '../components/ui';
import { CardTile } from '../components/CardTile';

function Group(props: { title: string; icon: IconName; children: ReactNode; description?: string }) {
  return (
    <section className="panel p-5 sm:p-6">
      <h2 className="flex items-center gap-2 font-display text-xl text-ink-100"><Icon name={props.icon} size={19} className="text-crystal-400" />{props.title}</h2>
      {props.description && <p className="mt-1 text-sm text-ink-400">{props.description}</p>}
      <div className="mt-4 space-y-4">{props.children}</div>
    </section>
  );
}
function Row(props: { label: ReactNode; description?: ReactNode; children: ReactNode }) {
  return <div className="flex flex-wrap items-center justify-between gap-3"><div className="min-w-0"><div className="text-base text-ink-100">{props.label}</div>{props.description && <div className="text-sm text-ink-400">{props.description}</div>}</div>{props.children}</div>;
}

export default function Settings() {
  const settings = useStore((s) => s.settings);
  const set = useStore((s) => s.setSettings);
  const reset = useStore((s) => s.resetProgress);
  const fileRef = useRef<HTMLInputElement>(null);
  const prof = activeProfile();
  const profiles = listProfiles();
  const [renaming, setRenaming] = useState<Profile | null>(null);
  const [newName, setNewName] = useState('');
  const [removing, setRemoving] = useState<Profile | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const download = () => { const blob = new Blob([exportProgress()], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `dfs-${prof?.name ?? 'pilot'}-${new Date().toISOString().slice(0, 10)}.json`; a.click(); };
  const upload = async (f: File) => { const ok = importProgress(await f.text()); setNotice(ok ? { ok, text: 'Progress imported.' } : { ok, text: 'That file is not a Duel Flight School export.' }); };
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <PageHeader eyebrow="Settings" title="Cockpit" />
      <Group title="Appearance" icon="sun">
        <Row label="Theme" description="Cavern at night, or quarry by day.">
          <Segmented<ThemePref> label="Theme" value={settings.theme ?? 'system'} onChange={(v) => set({ theme: v })} options={[{ value: 'system', label: <><Icon name="monitor" size={15} />System</> }, { value: 'light', label: <><Icon name="sun" size={15} />Light</> }, { value: 'dark', label: <><Icon name="moon" size={15} />Dark</> }]} />
        </Row>
        <Row label="Animations" description="Duel effects and transitions. Your system's reduced-motion setting is always respected.">
          <Segmented<AnimSpeed> label="Animation speed" value={settings.animSpeed} onChange={(v) => set({ animSpeed: v })} options={[{ value: 'off', label: 'Off' }, { value: 'fast', label: 'Fast' }, { value: 'normal', label: 'Normal' }]} />
        </Row>
      </Group>
      <Group title="Duel table" icon="cards">
        <Toggle checked={settings.autoPassQuick ?? false} onChange={(v) => set({ autoPassQuick: v })} label="Auto-pass open windows" description="Free play only (Sandbox, Duel): skip the open-state windows on the opponent's turn. Chains and Summons still ask you. Drills never auto-pass." />
        <Toggle checked={settings.autoSingleChoice} onChange={(v) => set({ autoSingleChoice: v })} label="Auto-confirm single-option prompts" description="When a decision has only one possible answer, take it." />
        <Toggle checked={settings.showRuleHints} onChange={(v) => set({ showRuleHints: v })} label="Rule explanations next to actions" description="An info button on every action that has a teaching note." />
      </Group>
      <Group title="Sound" icon="volume">
        <Toggle checked={settings.sound} onChange={(v) => { set({ sound: v }); if (v) setTimeout(() => play('good'), 50); }} label="Sound cues" description="Synthesized in the browser: summons, chains, negations, damage, grades." />
        <Row label="Volume">
          <div className="flex items-center gap-3">
            <Icon name="mute" size={16} className="text-ink-400" />
            <input type="range" aria-label="Volume" min={0} max={1} step={0.05} value={settings.volume} disabled={!settings.sound} onChange={(e) => set({ volume: Number(e.target.value) })} onMouseUp={() => play('summon')} onTouchEnd={() => play('summon')} className="w-40 accent-[rgb(var(--arcane-500))]" />
            <Icon name="volume" size={16} className="text-ink-400" />
            <button className="btn-ghost btn-sm" disabled={!settings.sound} onClick={() => play('summon-extra')}>Test</button>
          </div>
        </Row>
      </Group>
      <Group title="Card images" icon="cards" description="Bundled images are used by default. Point at your own scans if you prefer.">
        <label className="block"><span className="sr-only">Card image URL template</span><input className="input text-sm" placeholder="bundled images (default) — type none for text-only cards" value={settings.imageTemplate} onChange={(e) => set({ imageTemplate: e.target.value })} /></label>
        <p className="text-xs text-ink-400">Empty = bundled local images. <b>none</b> = text-only cards. Placeholders: {'{passcode}'}, {'{id}'}, {'{konamiId}'}.</p>
      </Group>
      <Group title="Pilots on this device" icon="users" description="Progress is stored in this browser only. Each pilot has separate stats; export to move progress to another device.">
        <ul className="space-y-2">{profiles.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center gap-3 rounded-2xl bg-white/[0.04] p-2.5 shadow-[0_0_0_1px_var(--hairline)]">
            <CardTile cardId={p.avatar} size="xs" static />
            <span className="min-w-0 flex-1"><span className="block font-medium text-ink-100">{p.name}</span>{p.id === prof?.id && <span className="text-xs text-arcane-300">Active pilot</span>}</span>
            <span className="flex gap-1.5">
              {p.id !== prof?.id && <button className="btn-ghost btn-sm" onClick={() => switchProfile(p.id)}>Switch</button>}
              <button className="btn-quiet btn-sm" onClick={() => { setRenaming(p); setNewName(p.name); }}><Icon name="pencil" size={14} />Rename</button>
              {profiles.length > 1 && <button className="btn-quiet btn-sm !text-rose-300" onClick={() => setRemoving(p)}><Icon name="trash" size={14} />Remove</button>}
            </span>
          </li>))}</ul>
        <div className="flex flex-wrap gap-2">
          <button className="btn-ghost" onClick={() => navigate('welcome')}><Icon name="plus" size={16} />New pilot / switch</button>
          <button className="btn-ghost" onClick={() => navigate('welcome', { force: '1' })}><Icon name="compass" size={16} />Replay orientation</button>
          <a className="btn-ghost" href="#/glossary"><Icon name="book" size={16} />Glossary</a>
        </div>
      </Group>
      <Group title="Your data" icon="download">
        <div className="flex flex-wrap gap-2">
          <button className="btn-ghost" onClick={download}><Icon name="download" size={16} />Export progress</button>
          <button className="btn-ghost" onClick={() => fileRef.current?.click()}><Icon name="upload" size={16} />Import progress</button>
          <input ref={fileRef} type="file" accept="application/json" className="hidden" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
        </div>
        {notice && <div className={`pop flex items-center gap-2 rounded-xl px-3 py-2 text-sm ${notice.ok ? 'bg-emerald-500/10 text-emerald-100' : 'bg-rose-500/10 text-rose-100'}`} role="status"><Icon name={notice.ok ? 'check' : 'alert'} size={16} />{notice.text}</div>}
        <div className="divider" />
        <Row label={<span className="text-rose-200">Reset this pilot's progress</span>} description="Lessons, ratings, reviews and badges. Cannot be undone.">
          <button className="btn-danger btn-sm" onClick={() => setConfirmReset(true)}><Icon name="trash" size={14} />Reset…</button>
        </Row>
      </Group>
      <div className="px-1 text-sm text-ink-400">Developer: <a className="link" href={href('rules')}>Rules Test Dashboard</a></div>
      {renaming && (
        <Dialog title="Rename pilot" onClose={() => setRenaming(null)} size="sm" footer={<><button className="btn-ghost" onClick={() => setRenaming(null)}>Cancel</button><button className="btn-primary" disabled={!newName.trim()} onClick={() => { renameProfile(renaming.id, newName.trim()); location.reload(); }}>Save</button></>}>
          <label className="block"><span className="label">Name</span><input autoFocus className="input mt-2" value={newName} maxLength={24} onChange={(e) => setNewName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && newName.trim()) { renameProfile(renaming.id, newName.trim()); location.reload(); } }} /></label>
        </Dialog>
      )}
      {removing && <ConfirmDialog title={`Remove ${removing.name}?`} tone="danger" confirmLabel="Remove pilot" onCancel={() => setRemoving(null)} onConfirm={() => { deleteProfile(removing.id); location.reload(); }}><p className="text-base text-ink-200">Their progress stays in this browser's storage but is no longer listed.</p></ConfirmDialog>}
      {confirmReset && <ConfirmDialog title={`Reset ${prof?.name ?? 'this pilot'}'s progress?`} tone="danger" confirmLabel="Reset progress" onCancel={() => setConfirmReset(false)} onConfirm={() => { reset(); setConfirmReset(false); setNotice({ ok: true, text: 'Progress reset.' }); }}><p className="text-base text-ink-200">All lessons, ratings, reviews, badges and statistics for this pilot are erased. Export first if you might want them back.</p></ConfirmDialog>}
    </div>
  );
}
