import { useEffect, useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import {
  Shirt, Smartphone, Sparkles, Home, ShoppingBasket, Wheat, Car, Laptop, Wrench,
  KeyRound, Palette, Recycle, Baby, Dumbbell, BookOpen, HardHat, Waves, Moon,
  Footprints, Backpack, Glasses, Scissors, Brush, Flower2, BedDouble, ChefHat,
  PersonStanding, PawPrint, Carrot, Milk, Beef, CupSoda, SprayCan, Croissant,
  Tv, Gamepad2, Camera, Sofa, LampDesk, Tag, Gift, Music, Gem, Watch, Bike, Plane,
} from 'lucide-react';
import { categories as BUILT_IN } from '../app/data/mockData';
import { supabase, isSupabaseConfigured } from './supabase';

// ── The site's categories ────────────────────────────────────────────────────
// Admins add, edit, hide and remove categories from the dashboard. They are kept
// in the Supabase `categories` table, or in this browser when Supabase is not
// set up. Until anything is saved, the built-in list below is used.

export interface SiteCategory {
  id: string;
  name: string;
  /** Short label for category tiles, e.g. "Tech" for "Phones & Computers". */
  short: string;
  image: string;
  /** Which heading it sits under on the All categories page. */
  group: string;
  icon: string;
  /** Hidden categories stay in the dashboard but disappear from the shop. */
  hidden: boolean;
  sort: number;
}

/** A category ready for a page: its icon is the component itself. */
export type CategoryView = SiteCategory & { icon: string; Icon: LucideIcon; count: number };

export const CATEGORY_ICONS: Record<string, LucideIcon> = {
  Shirt, Smartphone, Sparkles, Home, ShoppingBasket, Wheat, Car, Laptop, Wrench,
  KeyRound, Palette, Recycle, Baby, Dumbbell, BookOpen, HardHat, Waves, Moon,
  Footprints, Backpack, Glasses, Scissors, Brush, Flower2, BedDouble, ChefHat,
  PersonStanding, PawPrint, Carrot, Milk, Beef, CupSoda, SprayCan, Croissant,
  Tv, Gamepad2, Camera, Sofa, LampDesk, Tag, Gift, Music, Gem, Watch, Bike, Plane,
};

export const FALLBACK_IMAGE = 'https://images.unsplash.com/photo-1596626417050-39c7f6ddd2c9?w=800&q=85&fit=crop';

const CATEGORY_IMAGES: Record<string, string> = {
  'Fashion & Clothing':     'https://images.unsplash.com/photo-1757140448293-fa0de8f449e5?w=800&q=85&fit=crop',
  'Electronics & Gadgets':  'https://images.unsplash.com/photo-1653548147224-411e742e689b?w=800&q=85&fit=crop',
  'Beauty & Personal Care': 'https://images.unsplash.com/photo-1644672014230-cf7cf1abed27?w=800&q=85&fit=crop',
  'Home & Furniture':       'https://images.unsplash.com/photo-1615402052294-a376393da320?w=800&q=85&fit=crop',
  'Food & Groceries':       'https://images.unsplash.com/photo-1694825588875-190db201a997?w=800&q=85&fit=crop',
  'Farming & Agriculture':  'https://images.unsplash.com/photo-1697470506541-33cca44496e7?w=800&q=85&fit=crop',
  'Vehicles & Auto Parts':  'https://images.unsplash.com/photo-1555140713-973b9f36cd1e?w=800&q=85&fit=crop',
  'Phones & Computers':     'https://images.unsplash.com/photo-1568746980529-9061a45c8c88?w=800&q=85&fit=crop',
  'Services':               'https://images.unsplash.com/photo-1687179185557-81b3e47cac26?w=800&q=85&fit=crop',
  'Property & Rentals':     'https://images.unsplash.com/photo-1560518883-ce09059eeffa?w=800&q=85&fit=crop',
  'Handmade & Crafts':      'https://images.unsplash.com/photo-1596626417050-39c7f6ddd2c9?w=800&q=85&fit=crop',
  'Thrift / Second Hand':   'https://images.unsplash.com/photo-1770012117468-9b1ee7aba977?w=800&q=85&fit=crop',
  'Baby Products':          'https://images.unsplash.com/photo-1766918780914-e19d9de76d85?w=800&q=85&fit=crop',
  'Sports & Fitness':       'https://images.unsplash.com/photo-1710814824560-943273e8577e?w=800&q=85&fit=crop',
  'Books & Education':      'https://images.unsplash.com/photo-1707256786130-6d028236813f?w=800&q=85&fit=crop',
  'Construction Materials': 'https://images.unsplash.com/photo-1755288271423-462a0808deb9?w=800&q=85&fit=crop',
  // Women's Fashion
  "Women's Dresses":        'https://images.unsplash.com/photo-1515372039744-b8f02a3ae446?w=800&q=85&fit=crop',
  "Women's Tops":           'https://images.unsplash.com/photo-1554568218-0f1715e72254?w=800&q=85&fit=crop',
  "Women's Bottoms":        'https://images.unsplash.com/photo-1594938298603-c8148c4b4571?w=800&q=85&fit=crop',
  'Outerwear & Jackets':    'https://images.unsplash.com/photo-1591047139829-d91aecb6caea?w=800&q=85&fit=crop',
  'Activewear':             'https://images.unsplash.com/photo-1506629082955-511b1aa562c8?w=800&q=85&fit=crop',
  "Men's Shirts & Tops":    'https://images.unsplash.com/photo-1602810316498-ab67cf68c8e1?w=800&q=85&fit=crop',
  "Men's Shorts & Pants":   'https://images.unsplash.com/photo-1542272604-787c3835535d?w=800&q=85&fit=crop',
  "Kids' Clothing":         'https://images.unsplash.com/photo-1622290291468-a28f7a7dc6a8?w=800&q=85&fit=crop',
  'Swimwear':               'https://images.unsplash.com/photo-1473187983305-f615310e7daa?w=800&q=85&fit=crop',
  'Lingerie & Sleepwear':   'https://images.unsplash.com/photo-1585487000160-6ebcfceb0d03?w=800&q=85&fit=crop',
  'Heels & Sandals':        'https://images.unsplash.com/photo-1543163521-1bf539c55dd2?w=800&q=85&fit=crop',
  'Backpacks & Luggage':    'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=800&q=85&fit=crop',
  'Sunglasses & Eyewear':   'https://images.unsplash.com/photo-1508296695146-257a814070b4?w=800&q=85&fit=crop',
  // Beauty
  'Hair Care & Wigs':       'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?w=800&q=85&fit=crop',
  'Makeup & Cosmetics':     'https://images.unsplash.com/photo-1512496015851-a90fb38ba796?w=800&q=85&fit=crop',
  'Nail Care':              'https://images.unsplash.com/photo-1604654894610-df63bc536371?w=800&q=85&fit=crop',
  // Home & Living
  'Home Decor':             'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=800&q=85&fit=crop',
  'Bedding & Pillows':      'https://images.unsplash.com/photo-1631049552057-403cdb8f0658?w=800&q=85&fit=crop',
  'Kitchen Gadgets':        'https://images.unsplash.com/photo-1556909114-f6e7ad7d3136?w=800&q=85&fit=crop',
  'Yoga & Pilates':         'https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?w=800&q=85&fit=crop',
  'Plus Size Fashion':      'https://images.unsplash.com/photo-1485230895905-ec40ba36b9bc?w=800&q=85&fit=crop',
  'Pet Supplies':           'https://images.unsplash.com/photo-1601758125946-6ec2ef64daf8?w=800&q=85&fit=crop',
  // Grocery
  'Fresh Produce':          'https://images.unsplash.com/photo-1542838132-92c53300491e?w=800&q=85&fit=crop',
  'Dairy & Eggs':           'https://images.unsplash.com/photo-1560493676-04071c5f467b?w=800&q=85&fit=crop',
  'Meat & Poultry':         'https://images.unsplash.com/photo-1607623814075-e51df1bdc82f?w=800&q=85&fit=crop',
  'Beverages & Drinks':     'https://images.unsplash.com/photo-1527960471264-932f39eb5846?w=800&q=85&fit=crop',
  'Household Cleaning':     'https://images.unsplash.com/photo-1585771724684-38269d6639fd?w=800&q=85&fit=crop',
  'Bread & Bakery':         'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=800&q=85&fit=crop',
  // Tech
  'Smart TVs & Displays':   'https://images.unsplash.com/photo-1593359677879-a4bb92f829d1?w=800&q=85&fit=crop',
  'Gaming & Consoles':      'https://images.unsplash.com/photo-1585504198199-20277593b94f?w=800&q=85&fit=crop',
  'Cameras & Photography':  'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?w=800&q=85&fit=crop',
  // Furniture
  'Living Room Furniture':  'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=800&q=85&fit=crop',
  'Bedroom Furniture':      'https://images.unsplash.com/photo-1616594039964-ae9021a400a0?w=800&q=85&fit=crop',
  'Office Furniture':       'https://images.unsplash.com/photo-1524758631624-e2822e304c36?w=800&q=85&fit=crop',
};

const SHORT_NAMES: Record<string, string> = {
  'Fashion & Clothing':     'Fashion',
  'Electronics & Gadgets':  'Electronics',
  'Beauty & Personal Care': 'Beauty',
  'Home & Furniture':       'Home',
  'Food & Groceries':       'Food',
  'Farming & Agriculture':  'Farming',
  'Vehicles & Auto Parts':  'Autos',
  'Phones & Computers':     'Tech',
  'Services':               'Services',
  'Property & Rentals':     'Property',
  'Handmade & Crafts':      'Crafts',
  'Thrift / Second Hand':   'Thrift',
  'Baby Products':          'Baby',
  'Sports & Fitness':       'Sports',
  'Books & Education':      'Books',
  'Construction Materials': 'Building',
  "Women's Dresses":        'Dresses',
  "Women's Tops":           "Women's Tops",
  "Women's Bottoms":        "Women's Bottoms",
  'Outerwear & Jackets':    'Outerwear',
  'Activewear':             'Activewear',
  "Men's Shirts & Tops":    "Men's Tops",
  "Men's Shorts & Pants":   "Men's Pants",
  "Kids' Clothing":         "Kids' Wear",
  'Swimwear':               'Swimwear',
  'Lingerie & Sleepwear':   'Lingerie',
  'Heels & Sandals':        'Heels',
  'Backpacks & Luggage':    'Bags',
  'Sunglasses & Eyewear':   'Eyewear',
  'Hair Care & Wigs':       'Hair',
  'Makeup & Cosmetics':     'Makeup',
  'Nail Care':              'Nails',
  'Home Decor':             'Decor',
  'Bedding & Pillows':      'Bedding',
  'Kitchen Gadgets':        'Kitchen',
  'Yoga & Pilates':         'Yoga',
  'Plus Size Fashion':      'Plus Size',
  'Pet Supplies':           'Pets',
  'Fresh Produce':          'Produce',
  'Dairy & Eggs':           'Dairy',
  'Meat & Poultry':         'Meat',
  'Beverages & Drinks':     'Beverages',
  'Household Cleaning':     'Cleaning',
  'Bread & Bakery':         'Bakery',
  'Smart TVs & Displays':   'Smart TVs',
  'Gaming & Consoles':      'Gaming',
  'Cameras & Photography':  'Cameras',
  'Living Room Furniture':  'Living Room',
  'Bedroom Furniture':      'Bedroom',
  'Office Furniture':       'Office',
};

const SECTIONS: { id: string; title: string; categories: string[] }[] = [
  {
    id:         'everyday',
    title:      'Everyday Favourites',
    categories: ['Fashion & Clothing', 'Food & Groceries', 'Beauty & Personal Care', 'Home & Furniture', 'Phones & Computers', 'Electronics & Gadgets'],
  },
  {
    id:         'womens',
    title:      "Women's Fashion",
    categories: ["Women's Dresses", "Women's Tops", "Women's Bottoms", 'Swimwear', 'Lingerie & Sleepwear', 'Heels & Sandals', 'Plus Size Fashion'],
  },
  {
    id:         'mens',
    title:      "Men's Fashion",
    categories: ["Men's Shirts & Tops", "Men's Shorts & Pants", 'Outerwear & Jackets', 'Activewear'],
  },
  {
    id:         'kids',
    title:      "Kids & Accessories",
    categories: ["Kids' Clothing", 'Backpacks & Luggage', 'Sunglasses & Eyewear'],
  },
  {
    id:         'beauty',
    title:      'Beauty & Wellness',
    categories: ['Hair Care & Wigs', 'Makeup & Cosmetics', 'Nail Care', 'Yoga & Pilates'],
  },
  {
    id:         'homeliving',
    title:      'Home & Living',
    categories: ['Home Decor', 'Bedding & Pillows', 'Kitchen Gadgets', 'Living Room Furniture', 'Bedroom Furniture', 'Office Furniture'],
  },
  {
    id:         'grocery',
    title:      'Food & Supermarket',
    categories: ['Fresh Produce', 'Dairy & Eggs', 'Meat & Poultry', 'Beverages & Drinks', 'Household Cleaning', 'Bread & Bakery'],
  },
  {
    id:         'tech',
    title:      'Tech & Gaming',
    categories: ['Smart TVs & Displays', 'Gaming & Consoles', 'Cameras & Photography'],
  },
  {
    id:         'pets',
    title:      'Pet Supplies',
    categories: ['Pet Supplies'],
  },
  {
    id:         'trade',
    title:      'Business & Trade',
    categories: ['Farming & Agriculture', 'Vehicles & Auto Parts', 'Services', 'Property & Rentals', 'Construction Materials'],
  },
  {
    id:         'discover',
    title:      'Discover More',
    categories: ['Handmade & Crafts', 'Thrift / Second Hand', 'Baby Products', 'Sports & Fitness', 'Books & Education'],
  },
];


/** The headings on the All categories page, in order. */
export const CATEGORY_GROUPS: { id: string; title: string }[] = SECTIONS.map(s => ({ id: s.id, title: s.title }));

const iconName = (icon: LucideIcon) => Object.keys(CATEGORY_ICONS).find(k => CATEGORY_ICONS[k] === icon) ?? 'Tag';

export const DEFAULT_CATEGORIES: SiteCategory[] = BUILT_IN.map((c, i) => ({
  id: c.id,
  name: c.name,
  short: SHORT_NAMES[c.name] ?? c.name,
  image: CATEGORY_IMAGES[c.name] ?? FALLBACK_IMAGE,
  group: SECTIONS.find(s => s.categories.includes(c.name))?.id ?? 'discover',
  icon: iconName(c.icon),
  hidden: false,
  sort: i,
}));

// ── Loading and saving ───────────────────────────────────────────────────────

const LOCAL_KEY = 'msika_categories';

function readLocal(): SiteCategory[] | null {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(LOCAL_KEY) : null;
    return raw ? JSON.parse(raw) as SiteCategory[] : null;
  } catch { return null; }
}

const fromRow = (r: Record<string, unknown>): SiteCategory => ({
  id: r.id as string,
  name: r.name as string,
  short: (r.short_name as string) || (r.name as string),
  image: (r.image as string) || FALLBACK_IMAGE,
  group: (r.group_id as string) || 'discover',
  icon: (r.icon as string) || 'Tag',
  hidden: !!r.hidden,
  sort: Number(r.sort) || 0,
});

const toRow = (c: SiteCategory) => ({
  id: c.id, name: c.name, short_name: c.short, image: c.image,
  group_id: c.group, icon: c.icon, hidden: c.hidden, sort: c.sort,
});

let cache: SiteCategory[] = (!isSupabaseConfigured && readLocal()) || DEFAULT_CATEGORIES;
let loaded = !isSupabaseConfigured;
let loading: Promise<void> | null = null;
const listeners = new Set<(list: SiteCategory[]) => void>();

function publish(list: SiteCategory[]) {
  cache = [...list].sort((a, b) => a.sort - b.sort);
  listeners.forEach(fn => fn(cache));
}

/** Fetches the saved list once. A missing or empty table keeps the built-in list. */
function ensureLoaded() {
  if (loaded) return Promise.resolve();
  if (!loading) {
    loading = (async () => {
      const { data, error } = await supabase.from('categories').select('*').order('sort');
      loaded = true;
      if (error) { console.warn('[categories] using the built-in list:', error.message); return; }
      if (data && data.length) publish(data.map(fromRow));
    })();
  }
  return loading;
}

/** Every category, hidden ones included. For the admin dashboard. */
export function getAllCategories() { return cache; }

/**
 * Saves the whole list. On Supabase the first save also writes the built-in
 * categories, so the table always holds the complete list.
 * Returns an error message, or null.
 */
export async function saveCategories(next: SiteCategory[]): Promise<string | null> {
  const ordered = next.map((c, i) => ({ ...c, sort: i }));
  if (!isSupabaseConfigured) {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(ordered));
    publish(ordered);
    return null;
  }
  const removed = cache.filter(c => !ordered.some(n => n.id === c.id)).map(c => c.id);
  const { error } = await supabase.from('categories').upsert(ordered.map(toRow));
  if (error) return error.message;
  if (removed.length) {
    const { error: delError } = await supabase.from('categories').delete().in('id', removed);
    if (delError) return delError.message;
  }
  publish(ordered);
  return null;
}

export const newCategoryId = () => `cat-${Date.now().toString(36)}`;

// ── Hook ─────────────────────────────────────────────────────────────────────

/** Categories shown on the site: hidden ones are left out unless asked for. */
export function useCategories(opts: { includeHidden?: boolean } = {}): CategoryView[] {
  const [list, setList] = useState(cache);
  useEffect(() => {
    listeners.add(setList);
    setList(cache);
    ensureLoaded();
    return () => { listeners.delete(setList); };
  }, []);
  return list
    .filter(c => opts.includeHidden || !c.hidden)
    .map(c => ({ ...c, Icon: CATEGORY_ICONS[c.icon] ?? Tag, count: 0 }));
}
