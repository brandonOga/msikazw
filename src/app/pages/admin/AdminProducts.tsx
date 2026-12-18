import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { ExternalLink, Loader2, Package, PackageCheck, PackageX, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import type { Product } from '../../data/mockData';
import { fetchAllProducts, removeProduct, setProductInStock } from '../../../lib/db/adminCatalog';
import { useCategories } from '../../../lib/categories';
import { SearchField } from '../../components/page';
import { Dialog, Empty, Pill, SectionHead, Tabs } from './ui';

const PAGE = 40;

export function AdminProducts({ onCount, query }: { onCount?: (n: number) => void; query?: string }) {
  const categories = useCategories({ includeHidden: true });
  const [products, setProducts] = useState<Product[] | null>(null);
  const [stock, setStock] = useState<'all' | 'in' | 'out'>('all');
  const [category, setCategory] = useState('all');
  const [search, setSearch] = useState(query ?? '');
  useEffect(() => { if (query !== undefined) setSearch(query); }, [query]);
  const [shown, setShown] = useState(PAGE);
  const [removing, setRemoving] = useState<Product | null>(null);

  useEffect(() => { fetchAllProducts().then(ps => { setProducts(ps); onCount?.(ps.length); }); }, [onCount]);

  const list = useMemo(() => (products ?? []).filter(p =>
    (stock === 'all' || (stock === 'in') === p.inStock)
    && (category === 'all' || p.category === category)
    && (!search || `${p.name} ${p.sellerName}`.toLowerCase().includes(search.toLowerCase()))), [products, stock, category, search]);

  useEffect(() => setShown(PAGE), [stock, category, search]);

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
    toast.success(`${p.name} taken down`);
  };

  // Products can sit in a category that was renamed outside the dashboard; keep them filterable
  const categoryNames = [...new Set([...categories.map(c => c.name), ...(products ?? []).map(p => p.category)])];

  return (
    <div>
      <SectionHead title="Products"
        sub="Every listing on Msika, from every seller. Mark items sold out, or take down a listing that breaks the rules." />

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

      <div className="pg-card ad-table">
        {products === null ? (
          <div className="ad-empty"><Loader2 className="animate-spin" aria-label="Loading" /></div>
        ) : list.length === 0 ? (
          <Empty icon={Package} title={products.length ? 'No products found' : 'No products yet'}>
            {products.length ? 'Try another search or filter.' : 'Products appear here as soon as sellers list them.'}
          </Empty>
        ) : list.slice(0, shown).map(p => (
          <div key={p.id} className="ad-row ad-product-row">
            {p.image ? <img src={p.image} alt="" className="ad-thumb" loading="lazy" /> : <div className="ad-thumb" />}
            <div className="min-w-0">
              <p className="ad-strong truncate">{p.name}</p>
              <p className="ad-muted truncate">{p.sellerName || 'Unknown seller'} · {p.category}</p>
            </div>
            <p className="ad-strong ad-hide-sm">${p.price.toFixed(2)}</p>
            <Pill tone={p.inStock ? 'green' : 'grey'}>{p.inStock ? 'In stock' : 'Sold out'}</Pill>
            <div className="ad-actions">
              <Link to={`/product/${p.id}`} target="_blank" aria-label={`View ${p.name} on the site`} title="View on the site"><ExternalLink /></Link>
              <button onClick={() => toggleStock(p)} aria-label={p.inStock ? `Mark ${p.name} sold out` : `Mark ${p.name} in stock`} title={p.inStock ? 'Mark sold out' : 'Mark in stock'}>
                {p.inStock ? <PackageX /> : <PackageCheck />}
              </button>
              <button onClick={() => setRemoving(p)} className="ad-danger" aria-label={`Take down ${p.name}`} title="Take down"><Trash2 /></button>
            </div>
          </div>
        ))}
      </div>
      {list.length > shown && (
        <div className="flex justify-center mt-6">
          <button className="pg-btn pg-btn-line pg-btn-sm" onClick={() => setShown(s => s + PAGE)}>Show more ({list.length - shown} left)</button>
        </div>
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
