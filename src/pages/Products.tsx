import { useState, useMemo, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useProducts, ProductWithProducer } from '@/hooks/use-products';
import { useProductCategories } from '@/hooks/use-product-categories';
import { useAuth } from '@/lib/auth-context';
import { useWishlist } from '@/hooks/use-wishlist';
import { useCurrency } from '@/lib/currency-context';
import { useCart } from '@/lib/cart-context';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Slider } from '@/components/ui/slider';
import { Skeleton } from '@/components/ui/skeleton';
import { Checkbox } from '@/components/ui/checkbox';
import { Search, Package, Copy, SlidersHorizontal, X, ArrowUpDown, Heart, ShoppingCart, Minus, Plus, Star, ChevronRight, House, Shirt, Smartphone, Sparkles, ShoppingBag, Laptop, Sofa, Dumbbell, Baby, Watch, Car, Boxes } from 'lucide-react';
import { toast } from 'sonner';
import { Product } from '@/lib/types';

type SortOption = 'newest' | 'price_low' | 'price_high' | 'name_az' | 'moq_low';

export default function Products() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();
  const { isInWishlist, toggle: toggleWishlist } = useWishlist();
  const { format } = useCurrency();
  const { addItem } = useCart();
  const { data: dbProducts, isLoading, error } = useProducts();
  const { data: managedCategories = [] } = useProductCategories();

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState(searchParams.get('category') || 'all');
  const featuredOnly = searchParams.get('featured') === 'true';
  const [sort, setSort] = useState<SortOption>('newest');
  const [priceRange, setPriceRange] = useState<[number, number]>([0, 1000]);
  const [showFilters, setShowFilters] = useState(false);
  const [qtyById, setQtyById] = useState<Record<string, number>>({});
  const getQty = (p: ProductWithProducer) => qtyById[p.id] ?? p.moq;
  const setQty = (id: string, v: number) => setQtyById(prev => ({ ...prev, [id]: v }));
  const [inStockOnly, setInStockOnly] = useState(false);
  const [activeCategoryId, setActiveCategoryId] = useState<string | null>(null);

  useEffect(() => {
    setCategory(searchParams.get('category') || 'all');
  }, [searchParams]);

  const products: ProductWithProducer[] = useMemo(() => {
    if (dbProducts && dbProducts.length > 0) return dbProducts;
    return [];
  }, [dbProducts]);

  const categoryIcons = { Shirt, Smartphone, House, Sparkles, ShoppingBag, Laptop, Sofa, Dumbbell, Baby, Watch, Car };
  const categories = managedCategories.map(item => ({
    ...item,
    iconComponent: categoryIcons[item.icon as keyof typeof categoryIcons] || Boxes,
  }));
  const rootCategories = categories.filter(category => !category.parent_id);
  const childCategories = (parentId: string) => categories.filter(category => category.parent_id === parentId);
  const activeCategory = rootCategories.find(category => category.id === activeCategoryId);

  // Compute price bounds for slider
  const priceBounds = useMemo(() => {
    if (products.length === 0) return { min: 0, max: 1000 };
    const prices = products.map(p => p.base_price);
    return { min: Math.floor(Math.min(...prices)), max: Math.ceil(Math.max(...prices)) };
  }, [products]);

  const filtered = useMemo(() => {
    const result = products.filter(p => {
      if (featuredOnly && !p.is_featured) return false;
      if (category !== 'all' && p.category !== category) return false;
      if (inStockOnly && p.stock_quantity <= 0) return false;
      if (p.base_price < priceRange[0] || p.base_price > priceRange[1]) return false;
      if (search) {
        const q = search.toLowerCase();
        const matches =
          p.name.toLowerCase().includes(q) ||
          (p.description || '').toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.producer_name.toLowerCase().includes(q);
        if (!matches) return false;
      }
      return true;
    });

    // Sort
    switch (sort) {
      case 'price_low':
        result.sort((a, b) => a.base_price - b.base_price);
        break;
      case 'price_high':
        result.sort((a, b) => b.base_price - a.base_price);
        break;
      case 'name_az':
        result.sort((a, b) => a.name.localeCompare(b.name));
        break;
      case 'moq_low':
        result.sort((a, b) => a.moq - b.moq);
        break;
      case 'newest':
      default:
        // already sorted by created_at desc from DB
        break;
    }

    return result;
  }, [products, search, category, sort, priceRange, inStockOnly, featuredOnly]);

  const canRefer = user && user.role === 'referrer';

  const copyRefLink = (productId: string, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (user) {
      const link = `${window.location.origin}/products/${productId}?ref=${user.referral_code}`;
      navigator.clipboard.writeText(link);
      toast.success('Product referral link copied!');
    }
  };

  const addToCart = (p: ProductWithProducer, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const qty = Math.max(p.moq, getQty(p));
    const product: Product = {
      id: p.id,
      producer_id: p.producer_id,
      producer_name: p.producer_name,
      producer_country: p.producer_country,
      name: p.name,
      description: p.description || '',
      category: p.category,
      images: p.images || [],
      moq: p.moq,
      base_price: Number(p.base_price),
      bulk_pricing: Array.isArray(p.bulk_pricing) ? p.bulk_pricing : [],
      stock_quantity: p.stock_quantity,
      lead_time_days: p.lead_time_days,
      is_active: p.is_active,
    };
    addItem(product, qty);
    toast.success(`Added ${qty}x ${p.name} to cart`);
  };

  const activeFilterCount = [
    featuredOnly,
    category !== 'all',
    inStockOnly,
    priceRange[0] > priceBounds.min || priceRange[1] < priceBounds.max,
  ].filter(Boolean).length;

  const clearFilters = () => {
    setCategory('all');
    setInStockOnly(false);
    setPriceRange([priceBounds.min, priceBounds.max]);
    setSearch('');
    setSort('newest');
    setSearchParams({});
  };

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="mb-4 flex items-center gap-1.5 text-xs text-muted-foreground">
        <Link to="/" className="inline-flex items-center gap-1 hover:text-foreground"><House className="h-3.5 w-3.5" /> Home</Link>
        <ChevronRight className="h-3.5 w-3.5" />
        <span>{featuredOnly ? 'Odunga Featured' : category !== 'all' ? category : 'Products'}</span>
      </div>

      <div className={`mb-8 overflow-hidden rounded-2xl border ${featuredOnly ? 'bg-primary text-primary-foreground' : 'bg-card'} p-6 md:p-8`}>
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <div className={`mb-2 flex items-center gap-2 ${featuredOnly ? 'text-secondary' : 'text-primary'}`}>
              {featuredOnly && <Star className="h-5 w-5 fill-current" />}
              {!featuredOnly && <span className="text-xs font-bold uppercase tracking-[0.18em]">Odunga Marketplace</span>}
            </div>
            <h1 className="font-display text-3xl font-bold md:text-4xl">
              {featuredOnly ? 'Odunga Featured' : category !== 'all' ? category : 'Browse Products'}
            </h1>
            <p className={`mt-2 max-w-2xl ${featuredOnly ? 'text-primary-foreground/75' : 'text-muted-foreground'}`}>
              {featuredOnly
                ? 'Discover standout products selected for quality, value, and proven demand.'
                : 'Find bulk products from verified African producers and global suppliers.'}
            </p>
          </div>
          {featuredOnly && (
            <div className="rounded-xl border border-primary-foreground/15 bg-primary-foreground/10 px-5 py-4 text-sm backdrop-blur">
              <p className="font-semibold">Quality checked</p>
              <p className="mt-1 text-primary-foreground/70">Featured by the OdungaMarket team</p>
            </div>
          )}
        </div>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[270px_minmax(0,1fr)]">
        <aside
          className="relative rounded-xl border bg-card lg:sticky lg:top-32"
          onMouseLeave={() => setActiveCategoryId(null)}
        >
          <button
            type="button"
            className={`flex w-full items-center gap-3 px-4 py-3 text-left text-sm font-semibold transition-colors ${
              featuredOnly ? 'bg-secondary text-secondary-foreground' : 'bg-primary text-primary-foreground'
            }`}
            onClick={() => setSearchParams({ featured: 'true' })}
          >
            <Star className="h-4 w-4 fill-current" />
            <span className="flex-1">Odunga Featured</span>
            <ChevronRight className="h-4 w-4" />
          </button>
          <div className="p-2">
            <button
              type="button"
              className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition-colors ${
                category === 'all' && !featuredOnly ? 'bg-primary/10 font-semibold text-primary' : 'hover:bg-muted'
              }`}
              onClick={() => setSearchParams({})}
            >
              <Boxes className="h-4 w-4" />
              <span className="flex-1">All Categories</span>
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            </button>
            {rootCategories.map(({ id, name, iconComponent: Icon }) => (
              <button
                key={id}
                type="button"
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition-colors ${
                  category === name && !featuredOnly ? 'bg-primary/10 font-semibold text-primary' : 'hover:bg-muted'
                }`}
                onClick={() => setSearchParams({ category: name })}
                onMouseEnter={() => setActiveCategoryId(id)}
                onFocus={() => setActiveCategoryId(id)}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="flex-1">{name}</span>
                <ChevronRight className="h-4 w-4 text-muted-foreground" />
              </button>
            ))}
          </div>
          {activeCategory && childCategories(activeCategory.id).length > 0 && (
            <div
              className="absolute left-full top-0 z-40 hidden min-h-full w-[620px] overflow-hidden border bg-card shadow-2xl lg:block animate-in fade-in slide-in-from-left-2"
              onMouseEnter={() => setActiveCategoryId(activeCategory.id)}
            >
              <div className="flex items-center justify-between border-b bg-muted/30 px-6 py-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-primary">Shop by category</p>
                  <h2 className="mt-1 font-display text-xl font-bold">{activeCategory.name}</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setSearchParams({ category: activeCategory.name })}
                  className="flex items-center gap-1 text-sm font-medium text-primary hover:underline"
                >
                  View all <ChevronRight className="h-4 w-4" />
                </button>
              </div>
              <div className="grid grid-cols-3 gap-3 p-6">
                {childCategories(activeCategory.id).map(({ id, name, iconComponent: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setSearchParams({ category: name })}
                    className="group flex min-h-24 flex-col items-center justify-center rounded-xl border bg-background p-4 text-center transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:bg-primary/5 hover:shadow-md"
                  >
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-muted text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="mt-2 text-xs font-medium leading-snug">{name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </aside>

        <div className="min-w-0">
      {/* Search + Sort Bar */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by name, category, producer..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>

        <div className="flex gap-2">
          <Select value={sort} onValueChange={(v) => setSort(v as SortOption)}>
            <SelectTrigger className="w-44">
              <ArrowUpDown className="mr-1.5 h-3.5 w-3.5" />
              <SelectValue placeholder="Sort by" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="newest">Newest First</SelectItem>
              <SelectItem value="price_low">Price: Low → High</SelectItem>
              <SelectItem value="price_high">Price: High → Low</SelectItem>
              <SelectItem value="name_az">Name: A → Z</SelectItem>
              <SelectItem value="moq_low">MOQ: Lowest</SelectItem>
            </SelectContent>
          </Select>

          <Button
            variant={showFilters ? 'default' : 'outline'}
            size="icon"
            onClick={() => setShowFilters(!showFilters)}
            className="relative shrink-0"
            title="Advanced filters"
          >
            <SlidersHorizontal className="h-4 w-4" />
            {activeFilterCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-secondary text-[10px] font-bold text-secondary-foreground">
                {activeFilterCount}
              </span>
            )}
          </Button>
        </div>
      </div>

      {/* Advanced Filters Panel */}
      {showFilters && (
        <Card className="mb-6 animate-in slide-in-from-top-2 duration-200">
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display font-semibold text-sm">Advanced Filters</h3>
              {activeFilterCount > 0 && (
                <Button variant="ghost" size="sm" onClick={clearFilters} className="h-7 text-xs gap-1">
                  <X className="h-3 w-3" /> Clear all
                </Button>
              )}
            </div>

            <div className="grid gap-6 sm:grid-cols-2">
              {/* Price Range */}
              <div>
                <label className="mb-2 block text-xs font-medium text-muted-foreground uppercase tracking-wider">
                  Price Range: ${priceRange[0].toFixed(2)} – ${priceRange[1].toFixed(2)}
                </label>
                <Slider
                  min={priceBounds.min}
                  max={priceBounds.max}
                  step={0.5}
                  value={priceRange}
                  onValueChange={(v) => setPriceRange(v as [number, number])}
                  className="mt-3"
                />
              </div>

              {/* Stock Toggle */}
              <div className="flex items-start gap-3">
                <Checkbox
                  id="inStockOnly"
                  checked={inStockOnly}
                  onCheckedChange={(checked) => setInStockOnly(checked as boolean)}
                />
                <div className="grid gap-1 leading-none">
                  <label htmlFor="inStockOnly" className="text-sm font-medium cursor-pointer">
                    In Stock Only
                  </label>
                  <p className="text-xs text-muted-foreground">Hide products that are currently out of stock</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Active filter chips */}
      {(featuredOnly || category !== 'all' || search || inStockOnly || priceRange[0] > priceBounds.min || priceRange[1] < priceBounds.max) && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          {search && (
            <Badge variant="secondary" className="gap-1 pr-1">
              Search: "{search}"
              <button onClick={() => setSearch('')} className="ml-1 rounded-full p-0.5 hover:bg-foreground/10">
                <X className="h-3 w-3" />
              </button>
            </Badge>
          )}
          {category !== 'all' && (
            <Badge variant="secondary" className="gap-1 pr-1">
              {category}
              <button onClick={() => setCategory('all')} className="ml-1 rounded-full p-0.5 hover:bg-foreground/10">
                <X className="h-3 w-3" />
              </button>
            </Badge>
          )}
          {inStockOnly && (
            <Badge variant="secondary" className="gap-1 pr-1">
              In Stock
              <button onClick={() => setInStockOnly(false)} className="ml-1 rounded-full p-0.5 hover:bg-foreground/10">
                <X className="h-3 w-3" />
              </button>
            </Badge>
          )}
          {(priceRange[0] > priceBounds.min || priceRange[1] < priceBounds.max) && (
            <Badge variant="secondary" className="gap-1 pr-1">
              ${priceRange[0].toFixed(0)} – ${priceRange[1].toFixed(0)}
              <button onClick={() => setPriceRange([priceBounds.min, priceBounds.max])} className="ml-1 rounded-full p-0.5 hover:bg-foreground/10">
                <X className="h-3 w-3" />
              </button>
            </Badge>
          )}
          <span className="text-xs text-muted-foreground">{filtered.length} product{filtered.length !== 1 ? 's' : ''}</span>
        </div>
      )}

      {/* Loading State */}
      {isLoading && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map(i => (
            <Card key={i} className="overflow-hidden">
              <Skeleton className="aspect-[4/3] w-full" />
              <CardContent className="p-4 space-y-2">
                <Skeleton className="h-5 w-3/4" />
                <Skeleton className="h-3 w-1/2" />
                <Skeleton className="h-4 w-20" />
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Error State */}
      {error && !isLoading && (
        <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
          <Package className="h-12 w-12 mb-3" />
          <p>Failed to load products. Please try again.</p>
        </div>
      )}

      {/* Empty State */}
      {!isLoading && filtered.length === 0 && (
        <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
          <Package className="h-12 w-12 mb-3" />
          <p className="font-medium">{featuredOnly ? 'No featured products yet' : 'No products match your filters'}</p>
          <p className="mt-1 text-sm">{featuredOnly ? 'Our team is selecting standout products for this collection.' : 'Try adjusting your search or filter criteria'}</p>
          {activeFilterCount > 0 && (
            <Button variant="outline" size="sm" onClick={clearFilters} className="mt-3">
              Clear all filters
            </Button>
          )}
        </div>
      )}

      {/* Product Grid */}
      {!isLoading && filtered.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map(p => (
            <Link key={p.id} to={`/products/${p.id}`}>
              <Card className="h-full overflow-hidden transition-all hover:shadow-md hover:-translate-y-0.5">
                <div className="aspect-[4/3] bg-muted flex items-center justify-center overflow-hidden relative">
                  {p.is_featured && (
                    <div className="absolute left-2 top-2 z-10 inline-flex items-center gap-1 rounded-full bg-secondary px-2.5 py-1 text-[11px] font-bold text-secondary-foreground shadow">
                      <Star className="h-3 w-3 fill-current" /> Odunga Featured
                    </div>
                  )}
                  {p.images && p.images.length > 0 && p.images[0] !== '/placeholder.svg' ? (
                    <img src={p.images[0]} alt={p.name} className="h-full w-full object-cover" loading="lazy" />
                  ) : (
                    <Package className="h-12 w-12 text-muted-foreground/40" />
                  )}
                  {user && (
                    <button
                      className="absolute top-2 right-2 rounded-full bg-background/80 backdrop-blur-sm p-1.5 transition-colors hover:bg-background"
                      onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggleWishlist(p.id); }}
                    >
                      <Heart className={`h-4 w-4 ${isInWishlist(p.id) ? 'fill-red-500 text-red-500' : 'text-muted-foreground'}`} />
                    </button>
                  )}
                </div>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-display font-semibold leading-tight truncate">{p.name}</h3>
                      <p className="mt-0.5 text-xs text-muted-foreground truncate">{p.producer_name} · {p.producer_country}</p>
                    </div>
                    <Badge variant="secondary" className="shrink-0 text-xs">{p.category}</Badge>
                  </div>
                  <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{p.description}</p>
                  <div className="mt-3 flex items-baseline gap-2">
                    <span className="font-display text-lg font-bold">{format(p.base_price)}</span>
                    <span className="text-xs text-muted-foreground">/ unit · MOQ {p.moq}</span>
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <p className="text-xs text-muted-foreground truncate">Lead: {p.lead_time_days}d</p>
                    {canRefer && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 gap-1 px-2 text-xs text-secondary hover:text-secondary"
                        onClick={(e) => copyRefLink(p.id, e)}
                      >
                        <Copy className="h-3 w-3" /> Share
                      </Button>
                    )}
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <div className="flex items-center rounded-md border" onClick={(e) => { e.preventDefault(); e.stopPropagation(); }}>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 rounded-r-none"
                        onClick={(e) => { e.preventDefault(); e.stopPropagation(); setQty(p.id, Math.max(p.moq, getQty(p) - 1)); }}
                        aria-label="Decrease quantity"
                      >
                        <Minus className="h-3 w-3" />
                      </Button>
                      <Input
                        type="number"
                        min={p.moq}
                        value={getQty(p)}
                        onClick={(e) => { e.preventDefault(); e.stopPropagation(); }}
                        onChange={(e) => { e.stopPropagation(); const v = parseInt(e.target.value); setQty(p.id, isNaN(v) ? p.moq : Math.max(p.moq, v)); }}
                        className="h-8 w-14 rounded-none border-x-0 text-center text-sm [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 rounded-l-none"
                        onClick={(e) => { e.preventDefault(); e.stopPropagation(); setQty(p.id, getQty(p) + 1); }}
                        aria-label="Increase quantity"
                      >
                        <Plus className="h-3 w-3" />
                      </Button>
                    </div>
                    <Button
                      size="sm"
                      className="h-8 flex-1 gap-1 text-xs"
                      onClick={(e) => addToCart(p, e)}
                    >
                      <ShoppingCart className="h-3 w-3" /> Add to Cart
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
        </div>
      </div>
    </div>
  );
}
