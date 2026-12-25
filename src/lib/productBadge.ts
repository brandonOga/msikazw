import type { Product } from '../app/data/mockData';

export interface ProductBadge {
  kind: 'sold-out' | 'discount' | 'new' | 'trending' | 'best-seller' | 'top-rated';
  label: string;
}

const NEW_DAYS = 30;
const TRENDING_DAYS = 90;
const TRENDING_REVIEWS = 20;
const BEST_SELLER_REVIEWS = 50;
const TOP_RATED_REVIEWS = 20;
const TOP_RATED_RATING = 4.7;

const ageInDays = (createdAt: string) => (Date.now() - new Date(createdAt).getTime()) / 86_400_000;

export const getDiscount = ({ price, originalPrice }: Pick<Product, 'price' | 'originalPrice'>): number =>
  originalPrice && originalPrice > price ? Math.round(((originalPrice - price) / originalPrice) * 100) : 0;

export const isProductNew = ({ createdAt, isNew }: Pick<Product, 'createdAt' | 'isNew'>): boolean =>
  createdAt ? ageInDays(createdAt) <= NEW_DAYS : isNew ?? false;

/**
 * The one badge a product shows, worked out from its own data so sellers never
 * set it by hand. The first rule that matches wins.
 */
export function getProductBadge(product: Product): ProductBadge | null {
  const { inStock, createdAt, reviewCount, rating } = product;
  const discount = getDiscount(product);

  if (!inStock) return { kind: 'sold-out', label: 'Sold out' };
  if (discount > 0) return { kind: 'discount', label: `${discount}% off` };
  if (isProductNew(product)) return { kind: 'new', label: 'New' };
  if (createdAt && ageInDays(createdAt) <= TRENDING_DAYS && reviewCount >= TRENDING_REVIEWS) return { kind: 'trending', label: 'Trending' };
  if (reviewCount >= BEST_SELLER_REVIEWS) return { kind: 'best-seller', label: 'Best seller' };
  if (reviewCount >= TOP_RATED_REVIEWS && rating >= TOP_RATED_RATING) return { kind: 'top-rated', label: 'Top rated' };
  return null;
}

/** Keeps the "new" and "deal" shelves in step with the badges. */
export const withAutoFlags = (product: Product): Product => ({
  ...product,
  isNew: isProductNew(product),
  isDeal: getDiscount(product) > 0,
});
