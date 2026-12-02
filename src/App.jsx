import { useMemo, useState } from 'react';
import {
  ArrowRight, ArrowUpRight, Check, ChevronDown, Download,
  Gamepad2, Gem, Image as ImageIcon, Layers3, Menu, Search,
  ShieldCheck, ShoppingBag, Sparkles, Star, WandSparkles, X
} from 'lucide-react';
import { categories, products } from './data/products.js';

const money = (value) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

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
  const [mobileMenu, setMobileMenu] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [cart, setCart] = useState([]);

  const filteredProducts = useMemo(() => products.filter((product) => {
    const matchesCategory = activeCategory === 'all' || product.category === activeCategory;
    const matchesSearch = `${product.title} ${product.description} ${product.categoryLabel}`.toLowerCase().includes(search.toLowerCase());
    return matchesCategory && matchesSearch;
  }), [activeCategory, search]);

  const addToCart = (product) => setCart((items) => items.some((item) => item.id === product.id) ? items : [...items, product]);
  const cartTotal = cart.reduce((sum, item) => sum + item.price, 0);

  return (
    <div className="site-shell">
      <div className="announcement"><Sparkles size={14} /> SEU UNIVERSO CRIATIVO COMEÇA AQUI <span>—</span> Assets digitais para ideias extraordinárias</div>
      <header className="topbar">
        <a className="brand" href="#" aria-label="Gift Hub início"><span className="brand-mark"><Gem size={21} /></span><span>gift<span className="brand-accent">hub</span><small>THE DIGITAL GOODS STORE</small></span></a>
        <nav className={mobileMenu ? 'nav-links nav-open' : 'nav-links'}>
          <a href="#catalog" onClick={() => setMobileMenu(false)}>Explorar</a>
          <a href="#categories" onClick={() => setMobileMenu(false)}>Categorias</a>
          <a href="#about" onClick={() => setMobileMenu(false)}>Sobre</a>
        </nav>
        <div className="top-actions">
          <label className="search-box"><Search size={17} /><input value={search} onChange={(e) => { setSearch(e.target.value); document.getElementById('catalog')?.scrollIntoView({ behavior: 'smooth' }); }} placeholder="Buscar assets..." aria-label="Buscar produtos" /></label>
          <button className="cart-button" onClick={() => document.getElementById('cart-panel')?.showModal()}><ShoppingBag size={17} /><span>Sacola</span><b>{cart.length}</b></button>
          <button className="mobile-toggle" onClick={() => setMobileMenu(!mobileMenu)} aria-label="Abrir menu">{mobileMenu ? <X /> : <Menu />}</button>
        </div>
      </header>

      <main>
        <section className="hero">
          <div className="hero-noise" />
          <div className="hero-copy">
            <div className="eyebrow"><span className="eyebrow-dot" /> MARKETPLACE DE CRIADORES</div>
            <h1>Ideias incríveis.<br/><span>Assets extraordinários.</span></h1>
            <p>Descubra recursos digitais, arte criada com IA e assets para seus próximos projetos. Tudo em um só lugar.</p>
            <div className="hero-buttons"><a className="button-primary" href="#catalog">Explorar coleção <ArrowRight size={17} /></a><a className="button-quiet" href="#about">Conheça a Gift Hub <ArrowUpRight size={16} /></a></div>
            <div className="hero-proof"><div className="proof-avatars"><i>✦</i><i>◈</i><i>✧</i></div><span><strong>Feito para criadores</strong><br/>Recursos para tirar ideias do papel</span></div>
          </div>
          <div className="hero-visual" aria-label="Arte digital abstrata decorativa">
            <div className="hero-orbit orbit-a" /><div className="hero-orbit orbit-b" />
            <div className="hero-glass"><div className="glass-top"><span>GIFT HUB / COLLECTION 001</span><Sparkles size={16}/></div><div className="hero-crystal">✧</div><div className="glass-bottom"><span>CREATE<br/>WITHOUT LIMITS</span><b>GH—001</b></div></div>
            <div className="float-tag tag-top"><WandSparkles size={15}/> AI GENERATED</div><div className="float-tag tag-bottom"><Layers3 size={15}/> DIGITAL ASSETS</div>
          </div>
          <div className="hero-index"><span>01</span> / 04 <div /></div>
        </section>

        <section className="category-strip" id="categories">
          <div className="section-kicker">EXPLORE POR UNIVERSO</div>
          <div className="category-list">
            <button onClick={() => {setActiveCategory('ai');document.getElementById('catalog').scrollIntoView({behavior:'smooth'});}}><span className="category-icon purple"><ImageIcon /></span><span>Arte com IA<small>Imagens e wallpapers</small></span><ArrowUpRight size={16}/></button>
            <button onClick={() => {setActiveCategory('3d');document.getElementById('catalog').scrollIntoView({behavior:'smooth'});}}><span className="category-icon blue"><Layers3 /></span><span>Assets 3D<small>Modelos e cenários</small></span><ArrowUpRight size={16}/></button>
            <button onClick={() => {setActiveCategory('roblox');document.getElementById('catalog').scrollIntoView({behavior:'smooth'});}}><span className="category-icon pink"><Gamepad2 /></span><span>Roblox<small>Crie experiências</small></span><ArrowUpRight size={16}/></button>
            <button onClick={() => {setActiveCategory('bundles');document.getElementById('catalog').scrollIntoView({behavior:'smooth'});}}><span className="category-icon gold"><Gem /></span><span>Combos<small>Mais por menos</small></span><ArrowUpRight size={16}/></button>
          </div>
        </section>

        <section className="catalog section-wrap" id="catalog">
          <div className="catalog-heading"><div><div className="section-kicker">CURADORIA GIFT HUB</div><h2>Encontre sua próxima <span>inspiração.</span></h2><p>Recursos selecionados para transformar seus projetos.</p></div><a className="view-all" href="#catalog" onClick={() => {setActiveCategory('all');setSearch('');}}>Ver coleção completa <ArrowUpRight size={16}/></a></div>
          <div className="filter-row">
            <div className="filter-tabs">{categories.map((category) => <button key={category.id} className={activeCategory === category.id ? 'active' : ''} onClick={() => setActiveCategory(category.id)}>{category.label}</button>)}</div>
            <span className="result-count">{filteredProducts.length} PRODUTOS</span>
          </div>
          {filteredProducts.length ? <div className="product-grid">{filteredProducts.map((product) => <article className="product-card" key={product.id}>
            <button className="product-image-button" onClick={() => setSelectedProduct(product)} aria-label={`Ver ${product.title}`}><ProductArt art={product.art}/>{product.badge && <span className="product-badge">{product.badge}</span>}<span className="quick-view">Ver detalhes <ArrowUpRight size={14}/></span></button>
            <div className="product-meta"><span>{product.categoryLabel}</span><span className="rating"><Star size={12} fill="currentColor"/> NOVO</span></div>
            <button className="product-title" onClick={() => setSelectedProduct(product)}>{product.title}</button><p>{product.description}</p>
            <div className="product-bottom"><div><strong>{money(product.price)}</strong>{product.oldPrice && <del>{money(product.oldPrice)}</del>}</div><button className="add-button" onClick={() => addToCart(product)} aria-label={`Adicionar ${product.title} à sacola`}><ShoppingBag size={17}/></button></div>
          </article>)}</div> : <div className="empty-state">Nenhum produto encontrado. Tente outra busca ou categoria.</div>}
        </section>

        <section className="creator-banner" id="about"><div className="banner-decoration">✳</div><div className="banner-content"><div className="section-kicker">PARA QUEM CRIA</div><h2>Seu próximo grande projeto<br/>merece <span>bons recursos.</span></h2><p>A Gift Hub reúne ferramentas e criações digitais para dar mais possibilidades à sua imaginação.</p><a className="button-primary" href="#catalog">Descobrir produtos <ArrowRight size={17}/></a></div><div className="banner-side"><div className="banner-stat"><strong>01</strong><span>Um só lugar<br/>para criar</span></div><div className="banner-stat"><strong>∞</strong><span>Possibilidades<br/>para explorar</span></div></div></section>

        <section className="trust-row"><div><ShieldCheck/><span><strong>Compra com clareza</strong><small>Informações transparentes sobre cada item</small></span></div><div><Download/><span><strong>Produtos digitais</strong><small>Arquivos preparados para download</small></span></div><div><WandSparkles/><span><strong>Feito para criar</strong><small>Inspiração para projetos autorais</small></span></div></section>
      </main>

      <footer><a className="brand footer-brand" href="#"><span className="brand-mark"><Gem size={19}/></span><span>gift<span className="brand-accent">hub</span><small>THE DIGITAL GOODS STORE</small></span></a><span>© 2026 Gift Hub. Criatividade sem limites.</span><a href="#catalog">Voltar ao topo ↑</a></footer>

      {selectedProduct && <div className="modal-backdrop" onClick={() => setSelectedProduct(null)}><section className="product-modal" onClick={(e) => e.stopPropagation()}><button className="modal-close" onClick={() => setSelectedProduct(null)} aria-label="Fechar"><X/></button><ProductArt art={selectedProduct.art}/><div className="modal-info"><div className="section-kicker">{selectedProduct.categoryLabel}</div><h2>{selectedProduct.title}</h2><p>{selectedProduct.description}</p><span className="modal-format">{selectedProduct.format}</span><div className="modal-price">{money(selectedProduct.price)}</div><button className="button-primary" onClick={() => {addToCart(selectedProduct);setSelectedProduct(null);}}>Adicionar à sacola <ShoppingBag size={17}/></button></div></section></div>}

      <dialog className="cart-dialog" id="cart-panel"><div className="cart-head"><div><span className="section-kicker">GIFT HUB</span><h2>Sua sacola</h2></div><button className="modal-close" onClick={() => document.getElementById('cart-panel')?.close()}><X/></button></div>{cart.length ? <><div className="cart-items">{cart.map((item) => <div className="cart-item" key={item.id}><div><strong>{item.title}</strong><small>{item.categoryLabel}</small></div><b>{money(item.price)}</b><button onClick={() => setCart((items) => items.filter((entry) => entry.id !== item.id))} aria-label={`Remover ${item.title}`}><X size={16}/></button></div>)}</div><div className="cart-total"><span>Total demonstrativo</span><strong>{money(cartTotal)}</strong></div><p className="cart-notice">Esta é uma sacola demonstrativa. O checkout e o processamento de pagamentos ainda não estão conectados.</p><button className="button-primary full-button" onClick={() => document.getElementById('cart-panel')?.close()}>Continuar explorando</button></> : <div className="empty-cart"><ShoppingBag size={32}/><p>Sua sacola está vazia.</p><button className="button-primary" onClick={() => document.getElementById('cart-panel')?.close()}>Explorar produtos</button></div>}</dialog>
    </div>
  );
}

export default App;