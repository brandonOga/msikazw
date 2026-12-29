import { describe, expect, it } from 'vitest';
import type { Product } from '../app/data/mockData';
import { getProductBadge, withAutoFlags } from '../lib/productBadge';

const product = (daysOld: number, changes: Partial<Product> = {}): Product => ({
  id: 'p1', name: 'Basket', description: '', price: 18, category: 'Handmade & Crafts', image: '', images: [],
  rating: 4, reviews: [], reviewCount: 0, sellerId: 's1', sellerName: '', tags: [], inStock: true,
  deliveryBadge: '', paymentMethods: [], createdAt: new Date(Date.now() - daysOld * 86_400_000).toISOString(),
  ...changes,
});
const label = (p: Product) => getProductBadge(p)?.label;

describe('getProductBadge', () => {
  it('gives each badge from the product data', () => {
    expect(label(product(200, { inStock: false }))).toBe('Sold out');
    expect(label(product(200, { originalPrice: 24 }))).toBe('25% off');
    expect(label(product(29))).toBe('New');
    expect(label(product(60, { reviewCount: 20 }))).toBe('Trending');
    expect(label(product(200, { reviewCount: 50 }))).toBe('Best seller');
    expect(label(product(200, { reviewCount: 20, rating: 4.7 }))).toBe('Top rated');
    expect(label(product(200))).toBeUndefined();
  });

  it('shows only the most important badge', () => {
    const everything = { originalPrice: 24, reviewCount: 80, rating: 5 };
    expect(label(product(1, { ...everything, inStock: false }))).toBe('Sold out');
    expect(label(product(1, everything))).toBe('25% off');
    expect(label(product(1, { ...everything, originalPrice: undefined }))).toBe('New');
  });

  it('ignores an original price that is not higher', () => {
    expect(label(product(200, { originalPrice: 18 }))).toBeUndefined();
  });

  it('drops a stored "new" flag once the product is over 30 days old', () => {
    expect(withAutoFlags(product(31, { isNew: true })).isNew).toBe(false);
  });
});
