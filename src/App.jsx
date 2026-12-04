import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight, ArrowUpRight, Check, ChevronDown, Download,
  Gamepad2, Gem, Image as ImageIcon, Layers3, Menu, Search,
  ShieldCheck, ShoppingBag, Sparkles, Star, WandSparkles, X
} from 'lucide-react';
import { categories } from './data/products.js';
import DownloadOptions from './components/DownloadOptions.jsx';
import { featuredWallpaper } from './wallpaperRelease.js';
import AdminModal from './components/AdminModal.jsx';
import AuthModal from './components/AuthModal.jsx';
import LibraryModal from './components/LibraryModal.jsx';
import { isSupabaseConfigured, supabase } from './lib/supabase.js';
import { publicDescription, wallpaperIdFromPath, wallpaperIdPattern, wallpaperPath } from './wallpaperSeo.js';

const money = (value) => value.toLocaleString('en-US', { style: 'currency', currency: 'USD' });

const homeTitle = 'Nexora — Digital Assets for Creative Minds';
const linkable = (product) => product.category === 'ai' && wallpaperIdPattern.test(product.id);
const catalogItem = (item) => ({
  ...item,
  description: item.id === featuredWallpaper
    ? item.description.replace(/\s*Upscaled 4K UHD \(3840 × 2160, 16:9\)\./, '')
    : item.description,
  price: item.price_cents / 100,
  categoryLabel: categories.find((category) => category.id === item.category)?.label?.toUpperCase() ?? item.category.toUpperCase(),
  art: 'icons',
  format: item.category === 'ai' ? (item.price_cents === 0 ? 'Individual wallpaper · Free download' : 'Individual wallpaper · Available formats after purchase') : 'Digital product'
});

function readLinkedWallpaper() {
  try {
    const item = JSON.parse(document.getElementById('nexora-linked-wallpaper')?.textContent ?? 'null');
    return item && linkable(item) ? catalogItem(item) : null;
  } catch { return null; }
}

function ProductArt({ art }) {
  return (
    <div className={`product-art art-${art}`} aria-hidden="true">
      {art === 'dragon' && <><span className="orb orb-one" /><span className="dragon-shape">✦</span><span className="art-caption">MYTHIC<br/>CREATURES</span></>}
      {art === 'neon' && <><span className="neon-ring" /><span className="neon-sun" /><span className="art-caption">AFTER<br/>DARK</span></>}
      {art === 'obby' && <><span className="obby-block b1" /><span className="obby-block b2" /><span className="obby-block b3" /><span className="obby-block b4" /><span className="art-caption">BUILD<br/>YOUR WORLD</span></>}
      {art === 'icons' && <><span className="icon-tile t1">✦</span><span className="icon-tile t2">◈</span><span className="icon-tile t3">✧</span><span className="icon-tile t4">⬡</span></>}
      {art === 'fantasy' && <><span className="fantasy-moon">☾</span><span className="fantasy-star s1">✦</span><span className="fantasy-star s2">✧</span><span className="art-caption">DREAM<br/>REALITIES</span></>}
      {art === 'lowpoly' && <><span className="poly p1" /><span className="poly p2" /><span className="poly p3" /><span className="poly p4" /><span className="art-caption">SHAPE<br/>THE WORLD</span></>}
      <span className="art-glow" />
    </div>
  );
}

function App() {
  const [activeCategory, setActiveCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [theme, setTheme] = useState('all');
  const [priceFilter, setPriceFilter] = useState('all');
  const [sort, setSort] = useState('newest');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const themeOf = (p) => /\[Anime\]/i.test(p.description) ? 'anime' : /\[Cars\]/i.test(p.description) ? 'cars' : /\[Landscape\]/i.test(p.description) ? 'landscape' : 'other';
  const [mobileMenu, setMobileMenu] = useState(false);
  const previewTrigger = useRef(null);
  const [quickView, setQuickView] = useState(null);
  const [routeId, setRouteId] = useState(() => wallpaperIdFromPath(window.location.pathname));
  const [linkedWallpaper] = useState(readLinkedWallpaper);
  const [copyStatus, setCopyStatus] = useState('');
  const [showShareUrl, setShowShareUrl] = useState(false);
  const [cart, setCart] = useState([]);
  const [catalog, setCatalog] = useState([]);
  const [catalogLoading, setCatalogLoading] = useState(Boolean(supabase));
  const [catalogError, setCatalogError] = useState('');
  const [user, setUser] = useState(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [adminOpen,setAdminOpen]=useState(false);
  const [isAdmin,setIsAdmin]=useState(false);
  useEffect(()=>{let live=true;setIsAdmin(false);if(user&&supabase)supabase.rpc('is_store_admin').then(({data})=>{if(live)setIsAdmin(data===true)});return()=>{live=false}},[user]);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [checkoutMessage, setCheckoutMessage] = useState('');

  useEffect(() => {
    if (!supabase) return undefined;
    supabase.auth.getSession().then(({ data }) => setUser(data.session?.user ?? null));
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    supabase.from('products')
      .select('id,title,description,category,price_cents,cover_image_url,created_at')
      .eq('is_published', true)
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (!active) return;
        if (error) setCatalogError('Não foi possível carregar os produtos.');
        else setCatalog((data ?? []).map(catalogItem));
        setCatalogLoading(false);
      });
    return () => { active = false; };
  }, []);

  const selectedProduct = routeId
    ? catalog.find((item) => item.id === routeId && linkable(item)) ?? (linkedWallpaper?.id === routeId ? linkedWallpaper : null)
    : quickView;

  useEffect(() => {
    const onPop = () => {
      setRouteId(wallpaperIdFromPath(window.location.pathname));
      setQuickView(null);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    if (routeId && !selectedProduct) return;
    document.title = routeId ? selectedProduct.title + ' | Nexora Wallpapers' : homeTitle;
    const tag = document.querySelector('link[rel="canonical"]');
    if (routeId) {
      const canonical = tag ?? Object.assign(document.createElement('link'), { rel: 'canonical' });
      canonical.href = new URL(wallpaperPath(routeId), window.location.origin).href;
      if (!tag) document.head.appendChild(canonical);
    } else {
      tag?.remove();
    }
  }, [routeId, selectedProduct?.title]);

  useEffect(() => {
    setCopyStatus('');
    setShowShareUrl(false);
  }, [selectedProduct?.id]);

  function openProduct(product, trigger) {
    previewTrigger.current = trigger ?? null;
    if (!linkable(product)) { setQuickView(product); return; }
    window.history.pushState({ nexoraPreview: true }, '', wallpaperPath(product.id));
    setRouteId(product.id);
  }

  function closeProduct() {
    setQuickView(null);
    if (!routeId) return;
    if (window.history.state?.nexoraPreview) {
      window.history.back();
    } else {
      window.history.replaceState(window.history.state, '', '/#catalog');
      setRouteId(null);
      requestAnimationFrame(() => document.getElementById('catalog')?.scrollIntoView());
    }
  }

  useEffect(() => {
    if (!selectedProduct) return;
    const previous = previewTrigger.current ?? document.activeElement;
    document.getElementById('product-preview-close')?.focus({ preventScroll: true });
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (event) => {
      if (document.querySelector('dialog[open]')) return;
      if (event.key === 'Escape') closeProduct();
      if (event.key !== 'Tab') return;
      const controls = [...(document.querySelector('#product-preview')?.querySelectorAll('button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), [tabindex="0"]') ?? [])];
      const first = controls[0], last = controls.at(-1);
      if (!first) return;
      if (!controls.includes(document.activeElement) || (event.shiftKey ? document.activeElement === first : document.activeElement === last)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
      if (previous instanceof HTMLElement) previous.focus({ preventScroll: true });
    };
  }, [selectedProduct?.id, routeId]);

  const productLinkProps = (product) => ({
    href: wallpaperPath(product.id),
    onClick: (event) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      openProduct(product, event.currentTarget);
    }
  });

  async function copyProductLink(product) {
    const url = new URL(wallpaperPath(product.id), window.location.origin).href;
    try {
      await navigator.clipboard.writeText(url);
      setCopyStatus('Link copied');
    } catch {
      setShowShareUrl(true);
      setCopyStatus('Select the link to copy it.');
    }
  }

  const filteredProducts = useMemo(() => catalog.filter((product) => {
    const matchesCategory = activeCategory === 'all' || (activeCategory === 'free' ? product.price === 0 : product.category === activeCategory);
    const matchesSearch = `${product.title} ${product.description} ${product.categoryLabel}`.toLowerCase().includes(search.toLowerCase());
    return matchesCategory && matchesSearch && (theme === 'all' || themeOf(product) === theme) && (priceFilter === 'all' || (priceFilter === 'free' ? product.price === 0 : product.price > 0));
  }).sort((a,b) => sort === 'price-low' ? a.price-b.price : sort === 'price-high' ? b.price-a.price : sort === 'az' ? a.title.localeCompare(b.title) : new Date(b.created_at)-new Date(a.created_at)), [activeCategory, search, catalog, theme, priceFilter, sort]);

  const addToCart = (product) => setCart((items) => items.some((item) => item.id === product.id) ? items : [...items, product]);
  const fullEdition = catalog.find((product) => product.id === `${featuredWallpaper}-full-edition` && product.price > 0);
  const cartTotal = cart.reduce((sum, item) => sum + item.price, 0);

  const handleAccountAction = async () => {
    if (user && supabase) {
      await supabase.auth.signOut();
      return;
    }
    setAuthOpen(true);
  };

  const handleCheckout = async () => {
    setCheckoutMessage('');
    if (!cart.length) return;
    if (!isSupabaseConfigured || !supabase) {
      setCheckoutMessage('Customer accounts and checkout are not connected yet. The store owner must configure Supabase first.');
      return;
    }
    if (!user) {
      document.getElementById('cart-panel')?.close();
      setAuthOpen(true);
      return;
    }

    setCheckoutLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('create-checkout-session', {
        body: { items: cart.map((item) => ({ productId: item.id, quantity: 1 })) }
      });
      if (error) throw error;
      if (!data?.url) throw new Error('The payment provider did not return a checkout link.');
      window.location.assign(data.url);
    } catch (error) {
      setCheckoutMessage(error.message || 'Could not start secure card checkout. Please try again.');
    } finally {
      setCheckoutLoading(false);
    }
  };

  return (
    <div className="site-shell">
      <div className="announcement"><Sparkles size={14} /> A WORLD OF CREATIVE POSSIBILITIES <span>—</span> Digital assets for extraordinary ideas</div>
      <header className="topbar">
        <a className="brand" href="#" aria-label="Nexora home"><span className="brand-mark"><Gem size={21} /></span><span>nex<span className="brand-accent">ora</span><small>THE DIGITAL GOODS STORE</small></span></a>
        <nav className={mobileMenu ? 'nav-links nav-open' : 'nav-links'}>
          <a href="#catalog" onClick={() => setMobileMenu(false)}>Explore</a>
          <a href="#categories" onClick={() => setMobileMenu(false)}>Categories</a><a href="#catalog" onClick={() => {setActiveCategory("free");setTheme("all");setPriceFilter("all");setSearch("");setMobileMenu(false);}}>Free Downloads</a>
          <a href="#about" onClick={() => setMobileMenu(false)}>About</a>
        </nav>
        <div className="top-actions">
          <label className="search-box"><Search size={17} /><input value={search} onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' }); } }} placeholder="Search digital assets..." aria-label="Search products" /></label>
          {user ? <>{isAdmin&&<button className="account-button" onClick={()=>setAdminOpen(true)}>Admin</button>}<button className="account-button" onClick={() => setLibraryOpen(true)}>My Library</button><button className="signout-button" onClick={handleAccountAction}>Sign out</button></> : <button className="account-button" onClick={handleAccountAction}>Sign in</button>}
          <button className="cart-button" onClick={() => document.getElementById('cart-panel')?.showModal()}><ShoppingBag size={17} /><span>Bag</span><b>{cart.length}</b></button>
          <button className="mobile-toggle" onClick={() => setMobileMenu(!mobileMenu)} aria-label="Open menu">{mobileMenu ? <X /> : <Menu />}</button>
        </div>
      </header>

      <main>
        <section className="hero">
          <div className="hero-noise" />
          <div className="hero-copy">
            <div className="eyebrow"><span className="eyebrow-dot" /> THE DIGITAL MARKETPLACE</div>
            <h1>Creative ideas.<br/><span>Extraordinary assets.</span></h1>
            <p>Discover digital resources, AI-generated art, and creative assets for your next project — all in one place.</p>
            <div className="hero-buttons"><a className="button-primary" href="#catalog">Explore collection <ArrowRight size={17} /></a><a className="button-quiet" href="#about">About Nexora <ArrowUpRight size={16} /></a></div>
            <div className="hero-proof"><div className="proof-avatars"><i>✦</i><i>◈</i><i>✧</i></div><span><strong>Made for creators worldwide</strong><br/>USD pricing • Card payments only</span></div>
          </div>
          <div className="hero-visual" aria-label="Abstract digital artwork">
            <div className="hero-orbit orbit-a" /><div className="hero-orbit orbit-b" />
            <div className="hero-glass"><div className="glass-top"><span>NEXORA / COLLECTION 001</span><Sparkles size={16}/></div><div className="hero-crystal">✧</div><div className="glass-bottom"><span>CREATE<br/>WITHOUT LIMITS</span><b>NX—001</b></div></div>
            <div className="float-tag tag-top"><WandSparkles size={15}/> AI GENERATED</div><div className="float-tag tag-bottom"><Layers3 size={15}/> DIGITAL ASSETS</div>
          </div>
          <div className="hero-index"><span>01</span> / 04 <div /></div>
        </section>

        <section className="category-strip" id="categories">
          <div className="section-kicker">EXPLORE BY CATEGORY</div>
          <div className="category-list">
            <button onClick={() => {setActiveCategory('ai');setTheme('all');setPriceFilter('all');document.getElementById('catalog').scrollIntoView({behavior:'smooth'});}}><span className="category-icon purple"><ImageIcon /></span><span>Wallpapers<small>Individual digital artworks</small></span><ArrowUpRight size={16}/></button>
            <button onClick={() => {setActiveCategory('3d');setTheme('all');setPriceFilter('all');document.getElementById('catalog').scrollIntoView({behavior:'smooth'});}}><span className="category-icon blue"><Layers3 /></span><span>3D Assets<small>Models & environments</small></span><ArrowUpRight size={16}/></button>
            <button onClick={() => {setActiveCategory('roblox');setTheme('all');setPriceFilter('all');document.getElementById('catalog').scrollIntoView({behavior:'smooth'});}}><span className="category-icon pink"><Gamepad2 /></span><span>Roblox<small>Build experiences</small></span><ArrowUpRight size={16}/></button>
            <button onClick={() => {setActiveCategory('bundles');setTheme('all');setPriceFilter('all');document.getElementById('catalog').scrollIntoView({behavior:'smooth'});}}><span className="category-icon gold"><Gem /></span><span>Bundles<small>More value in one pack</small></span><ArrowUpRight size={16}/></button>
          </div>
        </section>

        <section className="catalog section-wrap" id="catalog">
          <div className="catalog-heading"><div><div className="section-kicker">THE NEXORA COLLECTION</div><h2>Find your next <span>inspiration.</span></h2><p>Curated digital goods to bring your projects to life.</p></div><a className="view-all" href="#catalog" onClick={() => {setActiveCategory('all');setTheme('all');setPriceFilter('all');setSearch('');}}>View full collection <ArrowUpRight size={16}/></a></div>
          <div className="filter-row">
            <div style={{display:'flex',alignItems:'center',gap:10,flexWrap:'wrap',flex:1}}>
              <label className="search-box" style={{display:'flex',flex:'1 1 180px',maxWidth:340}}><Search size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search wallpapers and assets..." aria-label="Search collection"/></label>
              <button className="account-button" aria-expanded={filtersOpen} onClick={()=>setFiltersOpen(!filtersOpen)}>Filters{(activeCategory!=='all'||theme!=='all'||priceFilter!=='all'||sort!=='newest')?' •':''} <ChevronDown size={15}/></button>
            </div>
            <span className="result-count">{filteredProducts.length} PRODUCTS</span>
          </div>
          {filtersOpen && <div style={{display:'flex',flexWrap:'wrap',gap:12,padding:16,marginBottom:18,border:'1px solid #352945',borderRadius:12,background:'#171320'}}>
            {[['Category',activeCategory,setActiveCategory,categories.map(c=>[c.id,c.label])],['Theme',theme,setTheme,[['all','All themes'],['anime','Anime'],['cars','Cars'],['landscape','Landscapes'],['other','Other']]],['Price',priceFilter,setPriceFilter,[['all','Any price'],['free','Free'],['paid','Paid']]],['Sort',sort,setSort,[['newest','Newest'],['az','Name A–Z'],['price-low','Lowest price'],['price-high','Highest price']]]].map(([label,value,change,options])=><label key={label} style={{display:'grid',gap:5,flex:'1 1 130px',fontSize:12}}>{label}<select value={value} onChange={e=>change(e.target.value)} style={{background:'#100d18',color:'#eee',padding:9,border:'1px solid #453555',borderRadius:6}}>{options.map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>)}
            <button className="button-quiet" onClick={()=>{setActiveCategory('all');setTheme('all');setPriceFilter('all');setSort('newest');setSearch('');}}>Reset</button>
          </div>}
          {catalogError && <p className="auth-error" role="alert">{catalogError}</p>}
          {catalogLoading ? <div className="empty-state">Carregando produtos...</div> : filteredProducts.length ? <div className="product-grid">{filteredProducts.map((product) => <article className="product-card" key={product.id}>
            {(() => { const Preview = linkable(product) ? "a" : "button"; return <Preview className="product-image-button" {...(linkable(product) ? productLinkProps(product) : { onClick: (event) => openProduct(product, event.currentTarget) })} aria-label={`Preview ${product.title}`}>{product.cover_image_url ? <img className="product-cover" src={product.cover_image_url} alt={product.title} loading="lazy" /> : <ProductArt art={product.art}/>} {product.badge && <span className="product-badge">{product.badge}</span>}<span className="quick-view">Quick view <ArrowUpRight size={14}/></span></Preview>; })()}
            <div className="product-meta"><span>{product.categoryLabel}</span><span className="rating"><Star size={12} fill="currentColor"/> NEW</span></div>
            {linkable(product) ? <a className="product-title" {...productLinkProps(product)}>{product.title}</a> : <button className="product-title" onClick={(event) => openProduct(product, event.currentTarget)}>{product.title}</button>}<p>{publicDescription(product.description)}</p>
            <div className="product-bottom"><div><strong>{product.price === 0 ? "Free" : money(product.price)}</strong>{product.oldPrice && <del>{money(product.oldPrice)}</del>}</div><button className="add-button" onClick={(event) => product.price === 0 ? openProduct(product, event.currentTarget) : addToCart(product)} aria-label={product.price === 0 ? `Download ${product.title}` : `Add ${product.title} to bag`}>{product.price === 0 ? <Download size={17}/> : <ShoppingBag size={17}/>}</button></div>
          </article>)}</div> : <div className="empty-state">No products available in this collection yet.</div>}
        </section>

        <section className="creator-banner" id="about"><div className="banner-decoration">✳</div><div className="banner-content"><div className="section-kicker">MADE FOR CREATORS</div><h2>Your next big project<br/>deserves <span>great resources.</span></h2><p>Nexora brings together digital tools and creative resources to expand what you can make.</p><a className="button-primary" href="#catalog">Discover products <ArrowRight size={17}/></a></div><div className="banner-side"><div className="banner-stat"><strong>01</strong><span>One place<br/>to create</span></div><div className="banner-stat"><strong>∞</strong><span>Endless ways<br/>to explore</span></div></div></section>

        <section className="trust-row"><div><ShieldCheck/><span><strong>Clear product details</strong><small>Know exactly what each product includes</small></span></div><div><Download/><span><strong>Digital products</strong><small>Digital files, ready to download</small></span></div><div><WandSparkles/><span><strong>Built for creators</strong><small>Resources for original projects</small></span></div></section>
      </main>

      <footer><a className="brand footer-brand" href="#"><span className="brand-mark"><Gem size={19}/></span><span>nex<span className="brand-accent">ora</span><small>THE DIGITAL GOODS STORE</small></span></a><span>© 2026 Nexora. Made for creators everywhere.</span><a href="#catalog">Back to top ↑</a></footer>

      {selectedProduct && <div className="modal-backdrop" onClick={closeProduct}><section id="product-preview" className="product-modal" role="dialog" aria-modal="true" aria-labelledby="product-preview-title" onClick={(e) => e.stopPropagation()}><button id="product-preview-close" className="modal-close" onClick={closeProduct} aria-label="Close preview"><X/></button>{selectedProduct.cover_image_url ? <img className="modal-cover" src={selectedProduct.cover_image_url} alt={selectedProduct.title} /> : <ProductArt art={selectedProduct.art}/>}<div className="modal-info"><div className="section-kicker">{selectedProduct.categoryLabel}</div><h2 id="product-preview-title">{selectedProduct.title}</h2><p>{publicDescription(selectedProduct.description)}</p><span className="modal-format">{selectedProduct.format}</span><div className="modal-price">{selectedProduct.price === 0 ? "Free" : money(selectedProduct.price)}</div>{selectedProduct.price === 0 ? <><DownloadOptions productId={selectedProduct.id}/>{selectedProduct.id === featuredWallpaper && fullEdition && <button className="button-quiet" onClick={() => {addToCart(fullEdition);closeProduct();document.getElementById('cart-panel')?.showModal();}}>Get full edition · {money(fullEdition.price)}</button>}</> : <button className="button-primary" onClick={() => {addToCart(selectedProduct);closeProduct();}}>Add to bag <ShoppingBag size={17}/></button>}{linkable(selectedProduct) && <div className="product-share"><button type="button" className="button-quiet" onClick={() => copyProductLink(selectedProduct)}>Copy link</button><span role="status">{copyStatus}</span>{showShareUrl && <input aria-label="Wallpaper link" readOnly value={new URL(wallpaperPath(selectedProduct.id), window.location.origin).href} onFocus={(event) => event.target.select()} />}</div>}</div></section></div>}

      {adminOpen && isAdmin && <AdminModal onClose={()=>setAdminOpen(false)}/>}
      {authOpen && <AuthModal onClose={() => setAuthOpen(false)} />}
      {libraryOpen && user && <LibraryModal user={user} onClose={() => setLibraryOpen(false)} />}

      <dialog className="cart-dialog" id="cart-panel"><div className="cart-head"><div><span className="section-kicker">NEXORA</span><h2>Your bag</h2></div><button className="modal-close" onClick={() => document.getElementById('cart-panel')?.close()}><X/></button></div>{cart.length ? <><div className="cart-items">{cart.map((item) => <div className="cart-item" key={item.id}><div><strong>{item.title}</strong><small>{item.categoryLabel}</small></div><b>{money(item.price)}</b><button onClick={() => setCart((items) => items.filter((entry) => entry.id !== item.id))} aria-label={`Remove ${item.title}`}><X size={16}/></button></div>)}</div><div className="cart-total"><span>Subtotal</span><strong>{money(cartTotal)}</strong></div><p className="cart-notice">Secure checkout is designed for USD card payments. Card details are entered on the payment provider's hosted checkout — Nexora never stores card numbers.</p>{checkoutMessage && <p className="checkout-message" role="alert">{checkoutMessage}</p>}<button className="button-primary full-button" onClick={handleCheckout} disabled={checkoutLoading}>{checkoutLoading ? 'Connecting to checkout...' : 'Checkout with card'}</button><button className="continue-button" onClick={() => document.getElementById('cart-panel')?.close()}>Continue shopping</button></> : <div className="empty-cart"><ShoppingBag size={32}/><p>Your bag is empty.</p><button className="button-primary" onClick={() => document.getElementById('cart-panel')?.close()}>Browse products</button></div>}</dialog>
    </div>
  );
}

export default App;
