'use client';
import { useEffect, useRef, useState, type FormEvent, type MouseEvent } from 'react';
import { Sun, Moon, Monitor, Check, Copy, KeyRound, Trash2, ArrowUpRight, Download, ImagePlus, Plus, MoreHorizontal, Pencil, Image as ImageIcon, X } from 'lucide-react';
import Modal from './Modal';
import AgentIcon from './AgentIcon';
import About from './About';
import { PALETTES, type Palette } from '@/lib/palettes';
import { api, post } from '@/lib/client';
import { SOURCES, SOURCES_BY_NAME, sourceName, type AgentKey, type CustomSource, type SourcePrefs, type Theme } from '@/lib/types';

// The browser redraws any picture the owner picks as a 64 px PNG, so Feed stores one small kind of image and never runs an SVG.
async function iconFrom(file: File) {
  if (file.size > 5_000_000) throw new Error('Choose a picture under 5 MB.');
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url; await img.decode();
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = 64;
    const ctx = canvas.getContext('2d'); if (!ctx || !img.naturalWidth) throw new Error();
    const scale = Math.min(64 / img.naturalWidth, 64 / img.naturalHeight), w = img.naturalWidth * scale, h = img.naturalHeight * scale;
    ctx.drawImage(img, (64 - w) / 2, (64 - h) / 2, w, h);
    return canvas.toDataURL('image/png');
  } catch { throw new Error('Feed could not read that picture. Try a PNG or JPEG.'); }
  finally { URL.revokeObjectURL(url); }
}

export type SettingsTab = 'appearance' | 'sources' | 'agents' | 'about';
type Props = { palette: Palette; setPalette: (palette: Palette) => void; theme: Theme; setTheme: (theme: Theme) => void; onClose: () => void; initialTab?: SettingsTab; sourcePrefs: SourcePrefs; setSourcePref: (id: string, shown: boolean | null) => void; activeSources: Set<string>; customSources: CustomSource[]; setCustomSources: (list: CustomSource[]) => void; onWhatsNew: () => void };

export default function Settings({ palette, setPalette, theme, setTheme, onClose, initialTab = 'appearance', sourcePrefs, setSourcePref, activeSources, customSources, setCustomSources, onWhatsNew }: Props) {
  const [tab, setTab] = useState<SettingsTab>(initialTab);
  const [keys, setKeys] = useState<AgentKey[]>([]), [source, setSource] = useState<string>('claude');
  const [instructions, setInstructions] = useState(''), [showInstructions, setShowInstructions] = useState(false), [busy, setBusy] = useState(false), [copied, setCopied] = useState(false), [loadError, setLoadError] = useState('');
  const [origin, setOrigin] = useState(''), [guideCopied, setGuideCopied] = useState(false), [readSources, setReadSources] = useState<string[]>([]);
  const [draftName, setDraftName] = useState(''), [draftIcon, setDraftIcon] = useState<string | null>(null), [menuFor, setMenuFor] = useState<{ id: string; x?: number; y?: number } | null>(null), [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);
  const iconInput = useRef<HTMLInputElement>(null), iconTarget = useRef<string | null>(null);
  const showError = (message: string) => setLoadError(message);
  const current = customSources.filter(s => !s.removed);
  useEffect(() => { setOrigin(location.origin); api<{ keys: AgentKey[]; read_sources: string[] }>('/keys').then(d => { setKeys(d.keys); setReadSources(d.read_sources); }).catch(e => setLoadError(e.message)); }, []);
  async function create(id = source) { setSource(id); setBusy(true); setLoadError(''); try { const d = await api<{ instructions: string; key: AgentKey }>('/keys', post({ source: id, label: sourceName(id) })); setKeys(k => [d.key, ...k]); setInstructions(d.instructions); setShowInstructions(false); setCopied(false); } catch (e) { showError((e as Error).message); } finally { setBusy(false); } }
  async function revoke(key: AgentKey) { if (!confirm(`Revoke this ${key.label} key? Agents using it will no longer be able to publish.`)) return; setBusy(true); try { await api(`/keys/${key.id}`, { method: 'DELETE' }); setKeys(k => k.filter(x => x.id !== key.id)); setInstructions(''); } catch (e) { showError((e as Error).message); } finally { setBusy(false); } }
  // Agents not on the list: add, rename, change the icon, remove. Every answer brings the whole list back.
  async function addCustom(e: FormEvent) {
    e.preventDefault(); if (!draftName.trim()) return; setBusy(true); setLoadError('');
    try { const d = await api<{ source: CustomSource; sources: CustomSource[] }>('/sources', post({ name: draftName.trim(), ...(draftIcon ? { icon: draftIcon } : {}) })); setCustomSources(d.sources); setDraftName(''); setDraftIcon(null); setSource(d.source.id); setInstructions(''); }
    catch (e) { showError((e as Error).message); } finally { setBusy(false); }
  }
  async function updateCustom(id: string, change: { name?: string; icon?: string | null }) {
    setBusy(true); setLoadError('');
    try { const d = await api<{ sources: CustomSource[] }>(`/sources/${id}`, { method: 'PATCH', body: JSON.stringify(change) }); setCustomSources(d.sources); return true; }
    catch (e) { showError((e as Error).message); return false; } finally { setBusy(false); }
  }
  async function removeCustom(agent: CustomSource) {
    if (!confirm(`Remove ${agent.name}? Its keys stop working now. Reports it already sent stay in Feed.`)) return;
    setBusy(true); setLoadError('');
    try { const d = await api<{ sources: CustomSource[] }>(`/sources/${agent.id}`, { method: 'DELETE' }); setCustomSources(d.sources); setKeys(k => k.filter(x => x.source !== agent.id)); if (source === agent.id) { setSource('claude'); setInstructions(''); } }
    catch (e) { showError((e as Error).message); } finally { setBusy(false); }
  }
  function pickIcon(id: string | null) { iconTarget.current = id; setMenuFor(null); iconInput.current?.click(); }
  async function iconChosen(file: File | undefined) {
    if (!file) return; setLoadError('');
    try { const icon = await iconFrom(file); if (iconTarget.current) await updateCustom(iconTarget.current, { icon }); else setDraftIcon(icon); }
    catch (e) { showError((e as Error).message); }
  }
  async function saveRename() { if (!renaming) return; const name = renaming.name.trim(), was = customSources.find(s => s.id === renaming.id)?.name; if (!name || name === was) { setRenaming(null); return; } if (await updateCustom(renaming.id, { name })) setRenaming(null); }
  function openMenu(id: string, e?: MouseEvent) { if (e) { e.preventDefault(); setMenuFor({ id, x: e.clientX, y: e.clientY }); } else setMenuFor(m => m?.id === id ? null : { id }); }
  async function copyGuide() { try { const text = await (await fetch('/downloads/LOCAL-PUBLISHING.md', { cache: 'no-store' })).text(); await navigator.clipboard.writeText(text); setGuideCopied(true); setTimeout(() => setGuideCopied(false), 1800); } catch { showError('Could not copy the guide. Use the download link instead.'); } }
  async function copy(text: string) { try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { setShowInstructions(true); showError('Select the instructions below to copy them in this browser.'); } }
  const overrides = Object.keys(sourcePrefs).length;
  const tabs: { id: SettingsTab; label: string }[] = [{ id: 'appearance', label: 'Appearance' }, { id: 'sources', label: 'Sidebar' }, { id: 'agents', label: 'Agent connections' }, { id: 'about', label: 'About' }];
  return <Modal title="Settings" onClose={onClose}>
    <div className="settings-tabs" role="tablist" aria-label="Settings sections">{tabs.map(t => <button key={t.id} role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'selected' : ''} onClick={() => setTab(t.id)}>{t.label}</button>)}</div>
    {tab === 'appearance' ? <section className="appearance"><h3>Make yourself comfortable.</h3><p className="muted">Choose how Feed looks on this device.</p><div className="theme-options">
      {([{ id: 'light', name: 'Light', icon: Sun }, { id: 'soft-dark', name: 'Soft Dark', icon: Moon }, { id: 'system', name: 'System', icon: Monitor }] as const).map(({ id, name, icon: Icon }) => <button key={id} className={`theme-option ${theme === id ? 'chosen' : ''}`} onClick={() => setTheme(id)} aria-pressed={theme === id}>
        <span className={`theme-preview preview-${id}`} aria-hidden="true"><span className="preview-nav"/><span className="preview-list"><i/><i/><i/></span><span className="preview-article"><b/><i/><i/><i/></span></span>
        <span className="theme-caption"><Icon size={17}/>{name}{theme === id && <Check size={16}/>}</span></button>)}
    </div><p className="settings-note">System follows your device. When it switches to dark, Feed uses Soft Dark.</p>
    <details className="palette-details"><summary><span className="palette-heading">Color palette</span><span className="palette-current"><span className="palette-swatches" aria-hidden="true">{PALETTES.find(p => p.id === palette)?.colors.map((color, i) => <i key={i} style={{ background: color }}/>)}</span>{PALETTES.find(p => p.id === palette)?.name}</span></summary><div className="palette-options">{PALETTES.map(p => <button key={p.id} className={`palette-option ${palette === p.id ? 'chosen' : ''}`} aria-pressed={palette === p.id} onClick={() => setPalette(p.id)}><span className="palette-swatches" aria-hidden="true">{p.colors.map((color, i) => <i key={i} style={{ background: color }}/>)}</span><span>{p.name}</span>{palette === p.id && <Check size={14}/>}</button>)}</div></details><div className="settings-footer"><span>Feed</span><span>Your agents’ routines, in one quiet place.</span></div></section>
    : tab === 'sources' ? <section className="sources"><h3>Choose who sits in the sidebar.</h3><p className="muted">A source appears on its own once it has reports. Switch one off to hide it, or on to show it before its first report. Saved on this device.</p>
      <div className="source-toggles" role="list">{[...SOURCES, ...customSources.filter(s => !s.removed || activeSources.has(s.id))].map(s => { const pref = sourcePrefs[s.id]; const shown = pref ?? activeSources.has(s.id); const state = pref === undefined ? (shown ? 'Automatic, has reports' : 'Automatic, no reports yet') : pref ? 'Always shown' : 'Hidden'; return <div className="source-toggle" role="listitem" key={s.id}><AgentIcon source={s.id}/><div className="source-text"><strong>{s.name}</strong><small>{state}</small></div><button type="button" role="switch" className="switch" aria-checked={shown} aria-label={`${shown ? 'Hide' : 'Show'} ${s.name} in the sidebar`} onClick={() => setSourcePref(s.id, !shown)}/></div>; })}</div>
      {overrides > 0 && <button type="button" className="sources-reset" onClick={() => { for (const id of Object.keys(sourcePrefs)) setSourcePref(id, null); }}>Back to automatic for every source</button>}
      <p className="settings-note">To connect a new agent, open Agent connections and prepare its instructions. Its reports place it in the sidebar automatically.</p></section>
    : tab === 'about' ? <About onWhatsNew={onWhatsNew}/>
    : <section className="connections">
      <h3>A home for every routine.</h3><p className="muted">Choose an agent and copy everything it needs to connect. Paste the instructions into that agent’s private conversation.</p>
      {loadError && <p role="alert" className="inline-error">{loadError}</p>}
      <div className="create-key"><label>Source<select disabled={busy} value={source} onChange={e => { setSource(e.target.value as SourceId); setInstructions(''); }}>{SOURCES_BY_NAME.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}{current.length > 0 && <optgroup label="Your agents">{current.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</optgroup>}</select></label><button className="primary-button" disabled={busy} onClick={() => void create()}><KeyRound size={16}/>{busy ? 'Preparing…' : 'Prepare instructions'}</button></div>
      {instructions && <div className="new-key"><strong>{sourceName(source)} is ready to connect.</strong><p>Includes the key, the addresses, the publishing tool and a connection check. Copy before closing; the key is only shown once.</p><button className="primary-button copy-instructions" onClick={() => copy(instructions)}>{copied ? <Check size={17}/> : <Copy size={17}/>}<span aria-live="polite">{copied ? 'Copied — paste into your agent' : 'Copy connection instructions'}</span></button><details open={showInstructions} onToggle={e => setShowInstructions(e.currentTarget.open)}><summary>View instructions</summary><textarea aria-label="Complete private connection instructions" readOnly value={instructions} onFocus={e => e.currentTarget.select()} spellCheck={false}/></details></div>}
      <div className="custom-agents"><h4>Agent not on the list</h4><p>Add any other agent by its name. It gets its own key and the same instructions as the agents above, and its reports show under this name.</p>
        <form className="custom-add" onSubmit={e => void addCustom(e)}><button type="button" className="custom-icon-pick" disabled={busy} aria-label={draftIcon ? 'Change the icon for the new agent' : 'Choose an icon for the new agent (optional)'} title={draftIcon ? 'Change icon' : 'Choose an icon (optional)'} onClick={() => pickIcon(null)}>{draftIcon ? <img src={draftIcon} alt="" width={20} height={20}/> : <ImagePlus size={17}/>}</button>{draftIcon && <button type="button" className="custom-icon-clear" aria-label="Remove the chosen icon" onClick={() => setDraftIcon(null)}><X size={13}/></button>}<input aria-label="Agent name" placeholder="Agent name" maxLength={40} value={draftName} disabled={busy} onChange={e => setDraftName(e.target.value)}/><button type="submit" className="primary-button" disabled={busy || !draftName.trim()}><Plus size={16}/>Add agent</button></form>
        <input ref={iconInput} type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml,image/x-icon,.ico" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={e => { void iconChosen(e.currentTarget.files?.[0]); e.currentTarget.value = ''; }}/>
        {current.length > 0 && <div className="custom-list" role="list" aria-label="Agents you added">{current.map(agent => <div className="custom-row" role="listitem" key={agent.id} onContextMenu={e => openMenu(agent.id, e)}>
          <AgentIcon source={agent.id}/>
          {renaming?.id === agent.id ? <form className="custom-rename" onSubmit={e => { e.preventDefault(); void saveRename(); }}><input autoFocus aria-label={`New name for ${agent.name}`} maxLength={40} value={renaming.name} onChange={e => setRenaming({ id: agent.id, name: e.target.value })} onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); setRenaming(null); } }} onBlur={() => void saveRename()}/></form>
          : <div className="source-text"><strong>{agent.name}</strong><small>{keys.some(k => k.source === agent.id) ? 'Connected' : 'No key yet'}{readSources.includes(agent.id) ? ' · Can read on this Mac' : ''}</small></div>}
          <div className="more-wrap"><button type="button" className="icon-button" disabled={busy} aria-label={`More actions for ${agent.name}`} aria-haspopup="menu" aria-expanded={menuFor?.id === agent.id} onClick={() => openMenu(agent.id)}><MoreHorizontal size={19}/></button>
          {menuFor?.id === agent.id && <><button type="button" className="menu-dismiss" aria-label="Close the menu" onClick={() => setMenuFor(null)} onContextMenu={e => { e.preventDefault(); setMenuFor(null); }}/><div className={`action-menu ${menuFor.x !== undefined ? 'at-pointer' : ''}`} role="menu" aria-label={`${agent.name} actions`} style={menuFor.x !== undefined ? { left: Math.min(menuFor.x, innerWidth - 240), top: Math.min(menuFor.y!, innerHeight - 230) } : undefined} onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); setMenuFor(null); } }}>
            <button role="menuitem" autoFocus onClick={() => { setMenuFor(null); void create(agent.id); }}><KeyRound size={16}/>Prepare instructions</button>
            <button role="menuitem" onClick={() => { setMenuFor(null); setRenaming({ id: agent.id, name: agent.name }); }}><Pencil size={16}/>Rename</button>
            <button role="menuitem" onClick={() => pickIcon(agent.id)}><ImageIcon size={16}/>{agent.icon ? 'Change icon' : 'Choose icon'}</button>
            {agent.icon && <button role="menuitem" onClick={() => { setMenuFor(null); void updateCustom(agent.id, { icon: null }); }}><X size={16}/>Remove icon</button>}
            <button role="menuitem" className="danger" onClick={() => { setMenuFor(null); void removeCustom(agent); }}><Trash2 size={16}/>Remove agent</button>
          </div></>}</div>
        </div>)}</div>}
      </div>
      <div className="skill-download"><h4>Publishing guide</h4><p>Give your agent the publishing guide and its private connection instructions above. Publish the complete report from the routine itself.</p><div className="guide-actions"><button type="button" className="guide-copy" onClick={() => void copyGuide()}>{guideCopied ? <Check size={15}/> : <Copy size={15}/>}<span aria-live="polite">{guideCopied ? 'Copied' : 'Copy publishing guide'}</span></button><a href="/downloads/LOCAL-PUBLISHING.md" download><Download size={15}/>Download</a></div></div><div className="key-list">{keys.map(key => <div className="key-row" key={key.id}><span><strong className="key-name"><AgentIcon source={key.source}/>{key.label}</strong><small>{key.last_used_at ? `Last delivery ${new Date(key.last_used_at).toLocaleString()}` : 'No deliveries yet'}{readSources.includes(key.source) ? ' · Can read on this Mac' : ''}</small></span><button className="icon-button" disabled={busy} aria-label={`Revoke ${key.label} key`} onClick={() => revoke(key)}><Trash2 size={17}/></button></div>)}</div>
      <details className="delivery-details"><summary>Connect an agent <ArrowUpRight size={15}/></summary>
      <p>Prepare instructions above, copy them, and paste them into your agent. The instructions include the credentials and ask the agent to send one connection-check report. A last-delivery time below its name confirms a report reached Feed.</p>
      <label>MCP endpoint<code className="endpoint">{origin}/api/mcp</code></label><label>HTTP endpoint<code className="endpoint">POST {origin}/api/publish</code></label>
      <p>Each agent gets its own publishing key. It can submit reports but cannot read your reports or comments. The exception is a source you add to readSources in config.json on this Mac: its keys can open a report by ID, with your comments and ticks on it, and list Saved, on this Mac only, through the read address in their instructions, never your favourites. Revoke a key to stop that connection.</p><p>Existing keys cannot be displayed again. Prepare a new set of instructions if you need to reconnect, then revoke the old key when you no longer need it.</p>
      </details>
    </section>}
  </Modal>;
}
