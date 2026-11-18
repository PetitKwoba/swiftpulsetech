import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/lib/auth-context';
import { useCart } from '@/lib/cart-context';
import { Button } from '@/components/ui/button';
import { ShoppingCart, Menu, LogOut, LayoutDashboard, UserCircle, Heart, Sun, Moon, ChevronDown, Star, Shirt, Smartphone, House, Baby, Sparkles, Dumbbell, Sofa, Laptop, Watch, ShoppingBag, Car, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { useTheme } from 'next-themes';
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from '@/components/ui/sheet';
import { Badge } from '@/components/ui/badge';
import NotificationCenter from '@/components/NotificationCenter';
import CurrencySelector from '@/components/CurrencySelector';
import { useProductCategories } from '@/hooks/use-product-categories';

export default function Navbar() {
  const { user, logout } = useAuth();
  const { itemCount } = useCart();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [categoryOpen, setCategoryOpen] = useState(false);
  const { theme, setTheme } = useTheme();
  const { data: managedCategories = [] } = useProductCategories();

  const categoryIcons = { Shirt, Smartphone, House, Sparkles, ShoppingBag, Laptop, Sofa, Dumbbell, Baby, Watch, Car };
  const categories = managedCategories.filter(category => !category.parent_id).map(category => ({
    label: category.name,
    value: category.name,
    icon: categoryIcons[category.icon as keyof typeof categoryIcons] || ShoppingBag,
  }));

  const dashboardPath = user ? (
    user.role === 'admin' ? '/admin' :
    user.role === 'producer' ? '/dashboard/producer' :
    user.role === 'wholesaler' ? '/dashboard/wholesaler' :
    '/dashboard/referrer'
  ) : '/login';

  const navLinks = [
    { label: 'Browse Products', href: '/products' },
    { label: 'Help Center', href: '/help' },
  ];

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-50 border-b bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/80">
      <div className="container flex h-16 items-center justify-between">
        <Link to="/" className="font-display text-xl font-bold tracking-tight text-primary">
          Odunga<span className="text-secondary">Market</span>
        </Link>

        {/* Desktop nav */}
        <nav className="hidden items-center gap-4 md:flex">
          {navLinks.map(l => (
            <Link key={l.href} to={l.href} className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground">{l.label}</Link>
          ))}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          <Button variant="ghost" size="icon" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} title="Toggle theme">
            <Sun className="h-4 w-4 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
            <Moon className="absolute h-4 w-4 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
          </Button>
          <CurrencySelector />
          {user && (
            <Button variant="ghost" size="icon" onClick={() => navigate('/products?tab=wishlist')} title="Wishlist">
              <Heart className="h-5 w-5" />
            </Button>
          )}
          <Button variant="ghost" size="icon" className="relative" onClick={() => navigate('/checkout')}>
            <ShoppingCart className="h-5 w-5" />
            {itemCount > 0 && (
              <Badge className="absolute -right-1 -top-1 h-5 w-5 rounded-full p-0 text-[10px] flex items-center justify-center bg-secondary text-secondary-foreground">
                {itemCount}
              </Badge>
            )}
          </Button>
          {user ? (
            <>
              <NotificationCenter />
              <Button variant="outline" size="sm" onClick={() => navigate(dashboardPath)}>
                <LayoutDashboard className="mr-1 h-4 w-4" /> Dashboard
              </Button>
              <Button variant="ghost" size="sm" onClick={() => navigate('/profile')}>
                <UserCircle className="mr-1 h-4 w-4" /> Profile
              </Button>
              <Button variant="ghost" size="sm" onClick={handleLogout}>
                <LogOut className="mr-1 h-4 w-4" /> Logout
              </Button>
            </>
          ) : (
            <>
              <Button variant="ghost" size="sm" onClick={() => navigate('/login')}>Log in</Button>
              <Button size="sm" onClick={() => navigate('/signup')}>Sign Up</Button>
            </>
          )}
        </div>

        {/* Mobile */}
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild className="md:hidden">
            <Button variant="ghost" size="icon"><Menu className="h-5 w-5" /></Button>
          </SheetTrigger>
          <SheetContent side="right" className="w-72">
            <SheetTitle className="font-display text-lg font-bold text-primary">Odunga<span className="text-secondary">Market</span></SheetTitle>
            <nav className="mt-6 flex flex-col gap-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Categories</p>
              <div className="grid grid-cols-2 gap-1">
                {categories.map(({ label, value, icon: Icon }) => (
                  <Link
                    key={label}
                    to={`/products?category=${encodeURIComponent(value)}`}
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-2 rounded-md p-2 text-xs hover:bg-muted"
                  >
                    <Icon className="h-4 w-4 text-primary" />
                    {label}
                  </Link>
                ))}
              </div>
              <div className="border-t" />
              {navLinks.map(l => (
                <Link key={l.href} to={l.href} onClick={() => setOpen(false)} className="text-sm font-medium hover:text-primary">{l.label}</Link>
              ))}
              <Link to="/checkout" onClick={() => setOpen(false)} className="flex items-center gap-2 text-sm font-medium">
                <ShoppingCart className="h-4 w-4" /> Cart ({itemCount})
              </Link>
              {user ? (
                <>
                  <Link to={dashboardPath} onClick={() => setOpen(false)} className="text-sm font-medium">Dashboard</Link>
                  <Link to="/profile" onClick={() => setOpen(false)} className="text-sm font-medium">Profile</Link>
                  <button onClick={async () => { await logout(); navigate('/'); setOpen(false); }} className="text-left text-sm font-medium text-destructive">Logout</button>
                </>
              ) : (
                <>
                  <Link to="/login" onClick={() => setOpen(false)} className="text-sm font-medium">Log in</Link>
                  <Link to="/signup" onClick={() => setOpen(false)} className="text-sm font-medium text-primary">Sign Up</Link>
                </>
              )}
            </nav>
          </SheetContent>
        </Sheet>
      </div>

      {/* Desktop category bar directly below the brand */}
      <div className="hidden border-t bg-card md:block">
        <div className="container flex h-12 items-center gap-6">
          <div
            className="relative h-full w-64 shrink-0"
            onMouseEnter={() => setCategoryOpen(true)}
            onMouseLeave={() => setCategoryOpen(false)}
          >
            <button
              className="flex h-full w-full items-center gap-3 bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
              onClick={() => setCategoryOpen(value => !value)}
              aria-expanded={categoryOpen}
            >
              <Menu className="h-5 w-5" />
              <span className="flex-1 text-left">Categories</span>
              <ChevronDown className={`h-4 w-4 transition-transform ${categoryOpen ? 'rotate-180' : ''}`} />
            </button>

            {categoryOpen && (
              <div className="absolute left-0 top-full z-[60] w-[920px] overflow-hidden border border-t-0 bg-popover text-popover-foreground shadow-2xl animate-in fade-in slide-in-from-top-1 duration-150">
                <div className="grid grid-cols-[256px_1fr]">
                  <div className="border-r bg-card py-2">
                    {categories.map(({ label, value, icon: Icon }) => (
                      <Link
                        key={label}
                        to={`/products?category=${encodeURIComponent(value)}`}
                        onClick={() => setCategoryOpen(false)}
                        className="group flex items-center gap-3 px-4 py-2.5 text-sm transition-colors hover:bg-primary/10 hover:text-primary"
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="flex-1">{label}</span>
                        <ChevronRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                      </Link>
                    ))}
                  </div>
                  <div className="grid grid-cols-[1fr_220px] bg-muted/20">
                    <div className="p-6">
                      <div className="flex items-center justify-between">
                        <h2 className="font-display text-lg font-bold">Shop top categories</h2>
                        <Link to="/products" onClick={() => setCategoryOpen(false)} className="text-sm font-medium text-primary hover:underline">View all</Link>
                      </div>
                      <div className="mt-5 grid grid-cols-3 gap-3">
                        {categories.slice(0, 6).map(({ label, value, icon: Icon }) => (
                          <Link
                            key={label}
                            to={`/products?category=${encodeURIComponent(value)}`}
                            onClick={() => setCategoryOpen(false)}
                            className="group rounded-xl border bg-card p-4 text-center transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
                          >
                            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                              <Icon className="h-5 w-5" />
                            </span>
                            <p className="mt-3 text-xs font-medium leading-snug">{label}</p>
                          </Link>
                        ))}
                      </div>
                    </div>
                    <Link
                      to="/products?featured=true"
                      onClick={() => setCategoryOpen(false)}
                      className="relative flex flex-col justify-end bg-primary p-5 text-primary-foreground"
                    >
                      <Star className="mb-8 h-10 w-10 fill-secondary text-secondary" />
                      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-secondary">Curated by Odunga</p>
                      <h3 className="mt-2 font-display text-xl font-bold">Odunga Featured</h3>
                      <p className="mt-2 text-sm text-primary-foreground/75">Quality, value, and reliable suppliers.</p>
                      <span className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-secondary">Explore <ChevronRight className="h-4 w-4" /></span>
                    </Link>
                  </div>
                </div>
              </div>
            )}
          </div>
          {categories.slice(0, 5).map(({ label, value }) => (
            <Link key={value} to={`/products?category=${encodeURIComponent(value)}`} className="whitespace-nowrap text-sm font-medium text-muted-foreground hover:text-primary">
              {label}
            </Link>
          ))}
          <Link to="/products?featured=true" className="ml-auto flex items-center gap-1.5 whitespace-nowrap text-sm font-semibold text-primary">
            <Star className="h-4 w-4 fill-secondary text-secondary" /> Odunga Featured
          </Link>
          <Link to="/products?sort=newest" className="text-sm font-medium text-muted-foreground hover:text-foreground">What's New</Link>
        </div>
      </div>
    </header>
  );
}
