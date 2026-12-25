import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { Calendar, ExternalLink, LayoutGrid, Loader2, Package, PackageCheck, PackageX, Store, Tag, Trash2, Truck } from 'lucide-react';
import { toast } from 'sonner';
import type { Product } from '../../data/mockData';
import { fetchAllProducts, removeProduct, setProductInStock } from '../../../lib/db/adminCatalog';
import { useCategories } from '../../../lib/categories';
import { SearchField } from '../../components/page';
import { Dialog, Empty, Pill, SectionHead, Tabs, fmtDate } from './ui';
import { type Column, DataTable, Facts, Panel, PanelSection, Stats, Who, money, useOpenRow, usePanelSteps } from './table';

const PAGE = 40;

export function AdminProducts({ onCount, query, onOpenSeller }: { onCount?: (n: number) => void; query?: string; onOpenSeller?: (p: Product) => void }) {
  const [openId, setOpen] = useOpenRow();
  const categories = useCategories({ includeHidden: true });
  const [products, setProducts] = useState<Product[] | null>(null);
  const [stock, setStock] = useState<'all' | 'in' | 'out'>('all');
  const [category, setCategory] = useState('all');
  const [search, setSearch] = useState(query ?? '');
  useEffect(() => { if (query !== undefined) setSearch(query); }, [query]);
  const [removing, setRemoving] = useState<Product | null>(null);

  useEffect(() => { fetchAllProducts().then(ps => { setProducts(ps); onCount?.(ps.length); }); }, [onCount]);

  const list = useMemo(() => (products ?? []).filter(p =>
    (stock === 'all' || (stock === 'in') === p.inStock)
    && (category === 'all' || p.category === category)
    && (!search || `${p.name} ${p.sellerName}`.toLowerCase().includes(search.toLowerCase()))), [products, stock, category, search]);


  const update = (id: string, change: Partial<Product>) =>
    setProducts(ps => ps && ps.map(p => p.id === id ? { ...p, ...change } : p));

  const toggleStock = async (p: Product) => {
    const err = await setProductInStock(p.id, !p.inStock);
    if (err) { toast.error('Not saved', { description: err }); return; }
    update(p.id, { inStock: !p.inStock });
    toast.success(p.inStock ? `${p.name} marked sold out` : `${p.name} is back in stock`);
  };

  const remove = async (p: Product) => {
    const err = await removeProduct(p.id);
    if (err) { toast.error('Not removed', { description: err }); return; }
    setProducts(ps => ps && ps.filter(x => x.id !== p.id));
    onCount?.((products?.length ?? 1) - 1);
    setRemoving(null);
    if (openId === p.id) setOpen(null);
    toast.success(`${p.name} taken down`);
  };

  // Products can sit in a category that was renamed outside the dashboard; keep them filterable
  const categoryNames = [...new Set([...categories.map(c => c.name), ...(products ?? []).map(p => p.category)])];

  const columns: Column<Product>[] = [
    { id: 'name', label: 'Product', primary: true, sort: p => p.name.toLowerCase(), cell: p => <Who picture={p.image} name={p.name} sub={p.category} square /> },
    { id: 'seller', label: 'Seller', sort: p => (p.sellerName || '').toLowerCase(), cell: p => p.sellerName || <span className="ad-dim">Unknown</span> },
    { id: 'price', label: 'Price', align: 'end', sort: p => p.price, cell: p => <b className="text-brand-black">{money(p.price)}</b> },
    { id: 'rating', label: 'Rating', align: 'end', hideSm: true, sort: p => p.rating, cell: p => p.reviewCount ? <>{p.rating.toFixed(1)} <span className="ad-dim">({p.reviewCount})</span></> : <span className="ad-dim">No reviews</span> },
    { id: 'stock', label: 'Stock', sort: p => (p.inStock ? 0 : 1), cell: p => <Pill tone={p.inStock ? 'green' : 'grey'}>{p.inStock ? 'In stock' : 'Sold out'}</Pill> },
  ];
  const open = (products ?? []).find(p => p.id === openId) ?? null;
  const steps = usePanelSteps(list, p => p.id, openId, setOpen);

  return (
    <div>
      <SectionHead title="Products"
        sub="Every listing on Msika, from every seller. Open a product to mark it sold out, or take down a listing that breaks the rules." />

      <div className="ad-toolbar">
        <Tabs value={stock} onChange={setStock} items={[
          { id: 'all', label: 'All', count: products?.length ?? 0 },
          { id: 'in', label: 'In stock', count: (products ?? []).filter(p => p.inStock).length },
          { id: 'out', label: 'Sold out', count: (products ?? []).filter(p => !p.inStock).length },
        ]} />
        <div className="ad-toolbar-end">
          <select className="pg-input ad-select" value={category} onChange={e => setCategory(e.target.value)} aria-label="Category">
            <option value="all">All categories</option>
            {categoryNames.map(n => <option key={n}>{n}</option>)}
          </select>
          <div className="w-full sm:w-64"><SearchField small value={search} onChange={setSearch} placeholder="Search products or sellers" /></div>
        </div>
      </div>

      {products === null ? (
        <div className="pg-card ad-table"><div className="ad-empty"><Loader2 className="animate-spin" aria-label="Loading" /></div></div>
      ) : (
        <DataTable label="Products" rows={list} columns={columns} rowKey={p => p.id} onOpen={p => setOpen(p.id)} openKey={openId} pageSize={PAGE}
          empty={<Empty icon={Package} title={products.length ? 'No products found' : 'No products yet'}>
            {products.length ? 'Try another search or filter.' : 'Products appear here as soon as sellers list them.'}
          </Empty>} />
      )}

      {open && (
        <Panel title={open.name} onClose={() => setOpen(null)} {...steps}
          picture={open.image ? <img src={open.image} alt="" /> : <i aria-hidden="true"><Package /></i>}
          sub={<>{money(open.price)}{open.originalPrice && open.originalPrice > open.price && <> · was {money(open.originalPrice)}</>}</>}
          status={<><Pill tone={open.inStock ? 'green' : 'grey'}>{open.inStock ? 'In stock' : 'Sold out'}</Pill>{open.isDeal && <Pill tone="red">Deal</Pill>}{open.isNew && <Pill tone="blue">New</Pill>}</>}
          footer={<>
            <Link to={`/product/${open.id}`} target="_blank" className="pg-btn pg-btn-line"><ExternalLink aria-hidden="true" /> View</Link>
            <button className="pg-btn pg-btn-line" onClick={() => toggleStock(open)}>{open.inStock ? <><PackageX aria-hidden="true" /> Mark sold out</> : <><PackageCheck aria-hidden="true" /> Back in stock</>}</button>
            <button className="pg-btn pg-btn-line ad-btn-danger-line" onClick={() => setRemoving(open)}><Trash2 aria-hidden="true" /> Take down</button>
          </>}>
          {open.images?.length > 1 && (
            <div className="ad-thumbs mt-5">{open.images.slice(0, 4).map(src => <a key={src} href={src} target="_blank" rel="noreferrer"><img src={src} alt="" loading="lazy" /></a>)}</div>
          )}
          <Stats items={[
            { label: 'Price', value: money(open.price) },
            { label: 'Rating', value: open.reviewCount ? open.rating.toFixed(1) : 'None', sub: `${open.reviewCount} review${open.reviewCount === 1 ? '' : 's'}` },
          ]} />
          <PanelSection title="Details">
            <Facts items={[
              { Icon: Store, label: 'Seller', value: open.sellerName && (onOpenSeller ? <button type="button" className="underline" onClick={() => onOpenSeller(open)}>{open.sellerName}</button> : open.sellerName) },
              { Icon: LayoutGrid, label: 'Category', value: open.category },
              { Icon: Truck, label: 'Delivery', value: open.deliveryBadge },
              { Icon: Calendar, label: 'Listed', value: open.createdAt && fmtDate(open.createdAt) },
              { Icon: Tag, label: 'Tags', value: open.tags?.length ? open.tags.join(', ') : undefined },
            ]} />
          </PanelSection>
          <PanelSection title="Description"><p>{open.description || <span className="ad-dim">No description.</span>}</p></PanelSection>
        </Panel>
      )}

      {removing && (
        <Dialog title={`Take down ${removing.name}?`} onClose={() => setRemoving(null)}
          footer={<>
            <button className="pg-btn pg-btn-line" onClick={() => setRemoving(null)}>Cancel</button>
            <button className="pg-btn ad-btn-danger" onClick={() => remove(removing)}>Take down</button>
          </>}>
          <p>The listing is deleted for good and {removing.sellerName || 'the seller'} would have to list it again. To pause it instead, mark it sold out.</p>
        </Dialog>
      )}
    </div>
  );
}
