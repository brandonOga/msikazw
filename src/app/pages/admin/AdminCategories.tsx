import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { ArrowDown, ArrowUp, Eye, EyeOff, LayoutGrid, Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  CATEGORY_GROUPS, CATEGORY_ICONS, FALLBACK_IMAGE, newCategoryId, saveCategories, useCategories,
  type SiteCategory,
} from '../../../lib/categories';
import { fetchAllProducts, moveCategoryProducts } from '../../../lib/db/adminCatalog';
import { SearchField } from '../../components/page';
import { Dialog, Empty, Pill, SectionHead, Tabs } from './ui';

type Draft = Omit<SiteCategory, 'sort'>;
const blank = (): Draft => ({ id: newCategoryId(), name: '', short: '', image: '', group: CATEGORY_GROUPS[0].id, icon: 'Tag', hidden: false });

export function AdminCategories() {
  const all = useCategories({ includeHidden: true });
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [search, setSearch] = useState('');
  const [show, setShow] = useState<'all' | 'visible' | 'hidden'>('all');
  const [group, setGroup] = useState('all');
  const [editing, setEditing] = useState<{ draft: Draft; isNew: boolean; oldName: string } | null>(null);
  const [removing, setRemoving] = useState<SiteCategory | null>(null);
  const [busy, setBusy] = useState(false);

  const loadCounts = () => fetchAllProducts().then(ps => {
    const next: Record<string, number> = {};
    ps.forEach(p => { next[p.category] = (next[p.category] ?? 0) + 1; });
    setCounts(next);
  });
  useEffect(() => { loadCounts(); }, []);

  const list = useMemo(() => all.filter(c =>
    (show === 'all' || (show === 'hidden') === c.hidden)
    && (group === 'all' || c.group === group)
    && (!search || c.name.toLowerCase().includes(search.toLowerCase()))), [all, show, group, search]);

  const groupTitle = (id: string) => CATEGORY_GROUPS.find(g => g.id === id)?.title ?? id;
  const plain = (): SiteCategory[] => all.map(({ Icon: _i, count: _c, ...c }) => c);

  const persist = async (next: SiteCategory[], done: string) => {
    setBusy(true);
    const err = await saveCategories(next);
    setBusy(false);
    if (err) { toast.error('Not saved', { description: err }); return false; }
    toast.success(done);
    return true;
  };

  const toggleHidden = (c: SiteCategory) =>
    persist(plain().map(x => x.id === c.id ? { ...x, hidden: !x.hidden } : x),
      c.hidden ? `${c.name} is back in the shop` : `${c.name} is hidden from the shop`);

  const move = (c: SiteCategory, dir: -1 | 1) => {
    const items = plain();
    const i = items.findIndex(x => x.id === c.id);
    // Swap with the nearest category in the same group
    let j = i + dir;
    while (j >= 0 && j < items.length && items[j].group !== c.group) j += dir;
    if (j < 0 || j >= items.length) return;
    [items[i], items[j]] = [items[j], items[i]];
    persist(items, 'Order saved');
  };

  const saveDraft = async () => {
    if (!editing) return;
    const d = { ...editing.draft, name: editing.draft.name.trim(), short: editing.draft.short.trim(), image: editing.draft.image.trim() };
    if (!d.name) { toast.error('Give the category a name'); return; }
    if (all.some(c => c.id !== d.id && c.name.toLowerCase() === d.name.toLowerCase())) {
      toast.error('A category with that name already exists'); return;
    }
    const item: SiteCategory = { ...d, short: d.short || d.name, image: d.image || FALLBACK_IMAGE, sort: 0 };
    const renamed = !editing.isNew && editing.oldName !== d.name && (counts[editing.oldName] ?? 0) > 0;
    if (renamed) {
      const err = await moveCategoryProducts(editing.oldName, d.name);
      if (err) { toast.error('Products could not be moved', { description: err }); return; }
    }
    const next = editing.isNew ? [...plain(), item] : plain().map(x => x.id === item.id ? item : x);
    if (await persist(next, editing.isNew ? `${item.name} added` : renamed ? `Saved, and its ${counts[editing.oldName]} products moved with it` : `${item.name} saved`)) {
      setEditing(null);
      if (renamed) loadCounts();
    }
  };

  return (
    <div>
      <SectionHead title="Categories"
        sub="What shoppers browse by and sellers list under. Hiding a category takes it off the shop without touching its products."
        action={<button className="pg-btn" onClick={() => setEditing({ draft: blank(), isNew: true, oldName: '' })}><Plus /> Add category</button>} />

      <div className="ad-toolbar">
        <Tabs value={show} onChange={setShow} items={[
          { id: 'all', label: 'All', count: all.length },
          { id: 'visible', label: 'In the shop', count: all.filter(c => !c.hidden).length },
          { id: 'hidden', label: 'Hidden', count: all.filter(c => c.hidden).length },
        ]} />
        <div className="ad-toolbar-end">
          <select className="pg-input ad-select" value={group} onChange={e => setGroup(e.target.value)} aria-label="Group">
            <option value="all">All groups</option>
            {CATEGORY_GROUPS.map(g => <option key={g.id} value={g.id}>{g.title}</option>)}
          </select>
          <div className="w-full sm:w-64"><SearchField small value={search} onChange={setSearch} placeholder="Search categories" /></div>
        </div>
      </div>

      <div className="pg-card ad-table">
        {list.length === 0 ? <Empty icon={LayoutGrid} title="No categories found">Try another search or filter.</Empty> : list.map(c => (
          <div key={c.id} className="ad-row ad-cat-row">
            <img src={c.image} alt="" className="ad-thumb" loading="lazy" />
            <div className="min-w-0">
              <p className="ad-strong truncate">{c.name}</p>
              <p className="ad-muted truncate">{groupTitle(c.group)}{c.short !== c.name && ` · tile says “${c.short}”`}</p>
            </div>
            <p className="ad-muted ad-hide-sm">{counts[c.name] ?? 0} products</p>
            <Pill tone={c.hidden ? 'grey' : 'green'}>{c.hidden ? 'Hidden' : 'In the shop'}</Pill>
            <div className="ad-actions">
              <button onClick={() => move(c, -1)} disabled={busy} aria-label={`Move ${c.name} up`} title="Move up"><ArrowUp /></button>
              <button onClick={() => move(c, 1)} disabled={busy} aria-label={`Move ${c.name} down`} title="Move down"><ArrowDown /></button>
              <button onClick={() => toggleHidden(c)} disabled={busy} aria-label={c.hidden ? `Show ${c.name}` : `Hide ${c.name}`} title={c.hidden ? 'Show in the shop' : 'Hide from the shop'}>
                {c.hidden ? <Eye /> : <EyeOff />}
              </button>
              <button onClick={() => setEditing({ draft: { ...c }, isNew: false, oldName: c.name })} aria-label={`Edit ${c.name}`} title="Edit"><Pencil /></button>
              <button onClick={() => setRemoving(c)} className="ad-danger" aria-label={`Remove ${c.name}`} title="Remove"><Trash2 /></button>
            </div>
          </div>
        ))}
      </div>
      <p className="ad-note">Shoppers see these on <Link to="/all-categories" target="_blank">All categories</Link>, in the shop filters and in the footer. Sellers pick from them when listing a product.</p>

      {editing && (
        <Dialog title={editing.isNew ? 'Add a category' : `Edit ${editing.oldName}`} onClose={() => setEditing(null)} wide
          footer={<>
            <button className="pg-btn pg-btn-line" onClick={() => setEditing(null)}>Cancel</button>
            <button className="pg-btn" onClick={saveDraft} disabled={busy}>{editing.isNew ? 'Add category' : 'Save changes'}</button>
          </>}>
          <CategoryForm draft={editing.draft} onChange={draft => setEditing({ ...editing, draft })}
            renameNote={!editing.isNew && editing.draft.name.trim() !== editing.oldName && (counts[editing.oldName] ?? 0) > 0
              ? `Its ${counts[editing.oldName]} products will move to the new name.` : ''} />
        </Dialog>
      )}

      {removing && (
        <RemoveDialog category={removing} products={counts[removing.name] ?? 0}
          others={all.filter(c => c.id !== removing.id)}
          onClose={() => setRemoving(null)}
          onDone={async target => {
            if (target) {
              const err = await moveCategoryProducts(removing.name, target);
              if (err) { toast.error('Products could not be moved', { description: err }); return; }
            }
            if (await persist(plain().filter(c => c.id !== removing.id), target ? `${removing.name} removed and its products moved to ${target}` : `${removing.name} removed`)) {
              setRemoving(null);
              loadCounts();
            }
          }} />
      )}
    </div>
  );
}

function CategoryForm({ draft, onChange, renameNote }: { draft: Draft; onChange: (d: Draft) => void; renameNote: string }) {
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => onChange({ ...draft, [k]: v });
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <label className="pg-form-row">
        <span>Name</span>
        <input className="pg-input" value={draft.name} onChange={e => set('name', e.target.value)} placeholder="e.g. School Uniforms" autoFocus />
        {renameNote && <small className="ad-muted">{renameNote}</small>}
      </label>
      <label className="pg-form-row">
        <span>Short label <small>(on the tile)</small></span>
        <input className="pg-input" value={draft.short} onChange={e => set('short', e.target.value)} placeholder={draft.name || 'e.g. Uniforms'} />
      </label>
      <label className="pg-form-row">
        <span>Group</span>
        <select className="pg-input" value={draft.group} onChange={e => set('group', e.target.value)}>
          {CATEGORY_GROUPS.map(g => <option key={g.id} value={g.id}>{g.title}</option>)}
        </select>
      </label>
      <label className="pg-form-row">
        <span>Show in the shop</span>
        <select className="pg-input" value={draft.hidden ? 'no' : 'yes'} onChange={e => set('hidden', e.target.value === 'no')}>
          <option value="yes">Yes</option>
          <option value="no">No, keep it hidden</option>
        </select>
      </label>
      <label className="pg-form-row sm:col-span-2">
        <span>Photo link <small>(an image address starting with https://)</small></span>
        <div className="flex gap-3 items-center">
          <img src={draft.image || FALLBACK_IMAGE} alt="" className="ad-thumb ad-thumb-lg" />
          <input className="pg-input" value={draft.image} onChange={e => set('image', e.target.value)} placeholder="https://images.unsplash.com/…" />
        </div>
      </label>
      <fieldset className="pg-form-row sm:col-span-2">
        <span>Icon</span>
        <div className="ad-icons">
          {Object.entries(CATEGORY_ICONS).map(([name, Icon]) => (
            <button key={name} type="button" aria-pressed={draft.icon === name} aria-label={name} title={name} onClick={() => set('icon', name)}><Icon /></button>
          ))}
        </div>
      </fieldset>
    </div>
  );
}

function RemoveDialog({ category, products, others, onClose, onDone }: {
  category: SiteCategory; products: number; others: SiteCategory[]; onClose: () => void; onDone: (moveTo: string | null) => void;
}) {
  const [target, setTarget] = useState(others[0]?.name ?? '');
  return (
    <Dialog title={`Remove ${category.name}?`} onClose={onClose}
      footer={<>
        <button className="pg-btn pg-btn-line" onClick={onClose}>Cancel</button>
        <button className="pg-btn ad-btn-danger" onClick={() => onDone(products > 0 ? target : null)}>Remove category</button>
      </>}>
      {products > 0 ? (
        <div className="grid gap-4">
          <p>{products} {products === 1 ? 'product is' : 'products are'} listed in {category.name}. Choose where {products === 1 ? 'it goes' : 'they go'}:</p>
          <select className="pg-input" value={target} onChange={e => setTarget(e.target.value)} aria-label="Move products to">
            {others.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
          </select>
          <p className="ad-muted">To take it off the shop for now instead, use Hide. You can bring it back later.</p>
        </div>
      ) : (
        <p>No products are listed in it. You can add it again later if you need it.</p>
      )}
    </Dialog>
  );
}
