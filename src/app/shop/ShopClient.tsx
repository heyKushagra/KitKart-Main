"use client";

import { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import Image from "next/image";
import { db } from "@/lib/firebase";
import { collection, getDocs } from "firebase/firestore";
import { useSearchParams } from "next/navigation";

interface Product {
  id: string;
  name: string;
  price: number;
  mrp?: number;
  image: string;
  badge?: string;
  status?: string;
  category?: string;
  createdAt?: any;
  stock?: number;
  contactForPrice?: boolean;
  jerseyYear?: string;
}

const getTimestamp = (createdAt: any): number => {
  if (!createdAt) return 0;
  if (typeof createdAt === 'object' && createdAt.seconds !== undefined) {
    return createdAt.seconds * 1000;
  }
  if (typeof createdAt === 'object' && typeof createdAt.toDate === 'function') {
    return createdAt.toDate().getTime();
  }
  const parsed = Date.parse(createdAt);
  if (!isNaN(parsed)) return parsed;
  return Number(createdAt) || 0;
};

const LOCAL_PRODUCTS: Product[] = [

];

const CATEGORIES = [
  "All Products",
  "Football",
  "Jackets",
  "Player Version",
  "Fan Version",
  "Retro Version",
  "Master Version",
  "Football Boots",
  "Shin Guard",
  "Socks",
  "Others",
  "Oversized T Shirt"
];

const SORT_OPTIONS = [
  { value: "featured", label: "Featured" },
  { value: "newest", label: "Newest" },
  { value: "oldest", label: "Oldest" },
  { value: "price-asc", label: "Price: Low to High" },
  { value: "price-desc", label: "Price: High to Low" }
];

export default function ShopClient() {
  const searchParams = useSearchParams();
  const categoryParam = searchParams.get("category");

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  const [activeCategory, setActiveCategory] = useState("All Products");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortOption, setSortOption] = useState("featured");
  const [selectedYear, setSelectedYear] = useState("All Years");

  const JERSEY_YEAR_CATEGORIES = ["Fan Version", "Player Version", "Retro Version", "Master Version"];
  const YEAR_OPTIONS = ["All Years", "2027", "2026", "2025", "2024"];
  const showYearFilter = JERSEY_YEAR_CATEGORIES.includes(activeCategory);

  const [currentPage, setCurrentPage] = useState(1);
  const productsPerPage = 16;

  const [showPopup, setShowPopup] = useState(false);
  const [copied, setCopied] = useState(false);

  // Sync category query parameter on mount/load
  useEffect(() => {
    if (categoryParam) {
      const lowerParam = categoryParam.toLowerCase();
      if (lowerParam === "football jerseys" || lowerParam === "football") {
        setActiveCategory("Football");
      } else if (lowerParam === "cricket jerseys" || lowerParam === "cricket") {
        setActiveCategory("Cricket");
      } else if (lowerParam === "player jerseys" || lowerParam === "player version" || lowerParam === "player") {
        setActiveCategory("Player Version");
      } else if (lowerParam === "club jerseys" || lowerParam === "fan version" || lowerParam === "club" || lowerParam === "fan") {
        setActiveCategory("Fan Version");
      } else if (lowerParam === "retro jerseys" || lowerParam === "retro version" || lowerParam === "retro") {
        setActiveCategory("Retro Version");
      } else if (lowerParam === "master jerseys" || lowerParam === "master version" || lowerParam === "master") {
        setActiveCategory("Master Version");
      } else if (lowerParam === "boots" || lowerParam === "football boots") {
        setActiveCategory("Football Boots");
      } else {
        const matched = CATEGORIES.find(
          (c) => c.toLowerCase() === lowerParam
        );
        if (matched) {
          setActiveCategory(matched);
        }
      }
    }
  }, [categoryParam]);

  // Sync search query parameter on mount/load
  useEffect(() => {
    const searchParam = searchParams.get("search");
    if (searchParam) {
      setSearchQuery(searchParam);
    }
  }, [searchParams]);

  useEffect(() => {
    const fetchProducts = async () => {
      try {
        const querySnapshot = await getDocs(collection(db, "products"));
        const fbProducts: any[] = [];
        querySnapshot.forEach((docSnap) => {
          fbProducts.push({ id: docSnap.id, ...docSnap.data() });
        });

        // Merge keeping local products first, updating them with Firebase data if exists
        const merged = LOCAL_PRODUCTS.map(lp => {
          const fp = fbProducts.find(f => f.id === lp.id);
          if (fp) {
            return {
              ...lp,
              price: typeof fp.price === 'string' ? parseFloat(fp.price) : fp.price,
              mrp: fp.mrp ? (typeof fp.mrp === 'string' ? parseFloat(fp.mrp) : fp.mrp) : undefined,
              image: fp.mainImage || fp.image || lp.image,
              badge: fp.badge || fp.tag || lp.badge || "",
              stock: fp.stock !== undefined ? Number(fp.stock) : 10,
              status: fp.status || "In Stock",
              category: fp.category || lp.category || "",
              createdAt: fp.createdAt || lp.createdAt || "2024-01-01",
              contactForPrice: fp.contactForPrice === true,
              jerseyYear: fp.jerseyYear || undefined
            };
          }
          return {
            ...lp,
            stock: 10,
            status: "In Stock",
            contactForPrice: false
          };
        });

        fbProducts.forEach((fp) => {
          if (fp.status === "Draft") return;
          if (!merged.some((lp) => lp.id === fp.id)) {
            merged.push({
              id: fp.id,
              name: fp.name,
              price: typeof fp.price === 'string' ? parseFloat(fp.price) : fp.price,
              mrp: fp.mrp ? (typeof fp.mrp === 'string' ? parseFloat(fp.mrp) : fp.mrp) : undefined,
              image: fp.mainImage || fp.image,
              badge: fp.badge || fp.tag || "",
              stock: fp.stock !== undefined ? Number(fp.stock) : 10,
              status: fp.status || "In Stock",
              category: fp.category || "",
              createdAt: fp.createdAt || "2024-01-01",
              contactForPrice: fp.contactForPrice === true,
              jerseyYear: fp.jerseyYear || undefined
            });
          }
        });

        // Sort descending (newest first)
        merged.sort((a, b) => getTimestamp(b.createdAt) - getTimestamp(a.createdAt));

        setProducts(merged);
        setLoading(false);
      } catch (err: any) {
        console.error("Error fetching products:", err);
        // Fallback to local products on error
        setProducts([...LOCAL_PRODUCTS]);
        setLoading(false);
      }
    };

    fetchProducts();
  }, []);

  useEffect(() => {
    const isShown = sessionStorage.getItem("kitkart_shop_popup_shown");
    if (!isShown) {
      const timer = setTimeout(() => {
        setShowPopup(true);
        sessionStorage.setItem("kitkart_shop_popup_shown", "true");
      }, 800);
      return () => clearTimeout(timer);
    }
  }, []);

  const handleQuickAdd = (
    e: React.MouseEvent,
    product: { id: string; name: string; price: number; image: string; stock?: number; status?: string }
  ) => {
    e.preventDefault();
    e.stopPropagation();

    const isOutOfStock = product.stock !== undefined ? (product.stock <= 0 || product.status === "Out of Stock") : false;
    if (isOutOfStock) return;

    const cart = JSON.parse(localStorage.getItem("kitkart_cart") || "[]");
    const existingIndex = cart.findIndex((cItem: any) => cItem.id === product.id);

    if (existingIndex > -1) {
      cart[existingIndex].quantity += 1;
    } else {
      cart.push({ ...product, quantity: 1, size: "M" });
    }

    localStorage.setItem("kitkart_cart", JSON.stringify(cart));
    window.dispatchEvent(new Event("cart_updated"));

    const svg = (e.currentTarget as HTMLElement).querySelector("svg");
    if (svg) {
      const originalStroke = svg.style.stroke || "";
      svg.style.stroke = "var(--clr-gold)";
      setTimeout(() => {
        svg.style.stroke = originalStroke;
      }, 1000);
    }
  };

  const filteredAndSortedProducts = useMemo(() => {
    let result = [...products];

    if (activeCategory !== "All Products") {
      const lowerActive = activeCategory.toLowerCase();
      if (lowerActive === "football") {
        result = result.filter(
          (p) => {
            const cat = p.category?.toLowerCase() || "";
            const isFootballOrJersey = cat.includes("football") || cat.includes("jersey") || cat.includes("club") || cat.includes("player") || cat.includes("retro");
            const isExcluded = cat.includes("boot") || cat.includes("cricket") || cat.includes("uncategorized");
            return isFootballOrJersey && !isExcluded;
          }
        );
      } else if (lowerActive === "cricket") {
        result = result.filter(
          (p) => {
            const cat = p.category?.toLowerCase() || "";
            return cat.includes("cricket") || cat === "cricket jerseys";
          }
        );
      } else if (lowerActive === "player version") {
        result = result.filter(
          (p) => {
            const cat = p.category?.toLowerCase() || "";
            return cat.includes("player") || cat === "player jerseys";
          }
        );
      } else if (lowerActive === "fan version") {
        result = result.filter(
          (p) => {
            const cat = p.category?.toLowerCase() || "";
            const name = p.name?.toLowerCase() || "";
            const isMaster = name.includes("master");
            return (cat.includes("club") || cat.includes("fan") || cat === "club jerseys") && !isMaster;
          }
        );
      } else if (lowerActive === "retro version") {
        result = result.filter(
          (p) => {
            const cat = p.category?.toLowerCase() || "";
            return cat.includes("retro") || cat === "retro jerseys";
          }
        );
      } else if (lowerActive === "master version") {
        result = result.filter(
          (p) => {
            const cat = p.category?.toLowerCase() || "";
            const name = p.name?.toLowerCase() || "";
            return cat.includes("master") || name.includes("master");
          }
        );
      } else if (lowerActive === "football boots" || lowerActive === "boots") {
        result = result.filter(
          (p) => p.category?.toLowerCase().includes("boot")
        );
      } else {
        result = result.filter(
          (p) => p.category?.toLowerCase() === lowerActive
        );
      }
    }

    // Year sub-filter (only applies for jersey version categories)
    if (showYearFilter && selectedYear !== "All Years") {
      result = result.filter((p) => p.jerseyYear === selectedYear);
    }

    if (searchQuery.trim()) {
      const lowerQuery = searchQuery.toLowerCase();
      result = result.filter((p) => p.name.toLowerCase().includes(lowerQuery));
    }

    switch (sortOption) {
      case "price-asc":
        result.sort((a, b) => a.price - b.price);
        break;
      case "price-desc":
        result.sort((a, b) => b.price - a.price);
        break;
      case "newest":
        result.sort((a, b) => getTimestamp(b.createdAt) - getTimestamp(a.createdAt));
        break;
      case "oldest":
        result.sort((a, b) => getTimestamp(a.createdAt) - getTimestamp(b.createdAt));
        break;
      case "featured":
      default:
        // Keep merged order
        break;
    }

    return result;
  }, [products, activeCategory, searchQuery, sortOption, selectedYear, showYearFilter]);

  const indexOfLastProduct = currentPage * productsPerPage;
  const indexOfFirstProduct = indexOfLastProduct - productsPerPage;
  const visibleProducts = filteredAndSortedProducts.slice(indexOfFirstProduct, indexOfLastProduct);
  const totalPages = Math.ceil(filteredAndSortedProducts.length / productsPerPage);

  return (
    <main>
      {/* Hero Section */}
      <section className="shop-hero">
        <div className="breadcrumb">
          <Link href="/">Home</Link>
          <span>/</span>
          <span className="current">Shop</span>
        </div>
        <h1 className="shop-title">Premium Sports Jerseys & Fan Merchandise</h1>
        <p className="shop-subtitle">
          Explore authentic football, cricket and custom team jerseys. Shop premium-quality sports apparel with fast delivery across whole India & Free Shipping.
        </p>
      </section>

      <section className="shop-controls">
        <div className="filters-bar">
          <div className="category-pills">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                className={`pill-btn ${activeCategory === cat ? "active" : ""}`}
                onClick={() => {
                  setActiveCategory(cat);
                  setSelectedYear("All Years");
                  setCurrentPage(1);
                }}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Year Sub-Filter */}
          {showYearFilter && (
            <div className="year-pills">
              {YEAR_OPTIONS.map((year) => (
                <button
                  key={year}
                  className={`year-pill-btn ${selectedYear === year ? "active" : ""}`}
                  onClick={() => {
                    setSelectedYear(year);
                    setCurrentPage(1);
                  }}
                >
                  {year}
                </button>
              ))}
            </div>
          )}

          <div className="search-sort-group">
            <div className="search-wrapper">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="11" cy="11" r="8"></circle>
                <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
              </svg>
              <input
                type="text"
                placeholder="Search products..."
                className="search-input"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
              />
            </div>

            <select
              className="sort-select"
              value={sortOption}
              onChange={(e) => {
                setSortOption(e.target.value);
                setCurrentPage(1);
              }}
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="shop-results-meta">
          <span>
            {filteredAndSortedProducts.length > 0
              ? `Showing ${indexOfFirstProduct + 1}-${Math.min(indexOfLastProduct, filteredAndSortedProducts.length)} of ${filteredAndSortedProducts.length} products`
              : "Showing 0 products"}
          </span>
        </div>

        {/* Product Grid */}
        {loading ? (
          <div className="products-grid">
            {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
              <div key={n} className="product-card skeleton" style={{ animation: 'pulse 1.5s infinite' }}>
                <div className="product-img-wrapper" style={{ background: 'var(--clr-border)' }}></div>
                <div className="product-meta">
                  <div style={{ background: 'var(--clr-border)', height: '20px', width: '70%', borderRadius: '4px' }}></div>
                  <div style={{ background: 'var(--clr-border)', height: '20px', width: '40px', borderRadius: '4px' }}></div>
                </div>
              </div>
            ))}
          </div>
        ) : filteredAndSortedProducts.length === 0 ? (
          <div className="empty-state">
            <h3>No products found</h3>
            <p>Try adjusting your search or filter criteria.</p>
            <button
              className="btn-secondary"
              style={{ marginTop: 'var(--sp-4)' }}
              onClick={() => {
                setSearchQuery("");
                setActiveCategory("All Products");
                setSelectedYear("All Years");
              }}
            >
              Clear Filters
            </button>
          </div>
        ) : (
          <div className="products-grid">
            {visibleProducts.map((product) => {
              const isOutOfStock = product.stock !== undefined ? (product.stock <= 0 || product.status === "Out of Stock") : false;
              const isBootCategory = product.category?.toLowerCase() === "boots" ||
                product.category?.toLowerCase() === "football boots" ||
                product.category?.toLowerCase().includes("boot") ||
                product.name?.toLowerCase().includes("boot");
              const isExcludedBootBrand = product.name?.toLowerCase().includes("anza") ||
                product.name?.toLowerCase().includes("puks") ||
                product.name?.toLowerCase().includes("spika");
              const isContactForPrice = isBootCategory ? !isExcludedBootBrand : (product.contactForPrice === true);
              return (
                <Link href={`/product/${product.id}`} className="product-card" key={product.id}>
                  <div className="product-img-wrapper">
                    {product.badge && <span className="product-badge">{product.badge}</span>}
                    <Image
                      src={product.image || "/assets/jersey1.jpg"}
                      alt={product.name}
                      width={400}
                      height={500}
                      className="product-img"
                    />
                  </div>
                  <div className="product-meta">
                    <div>
                      <h3 className="product-name">{product.name}</h3>
                      <p className="product-category" style={{ fontSize: '0.8rem', color: 'var(--clr-text-secondary)', marginBottom: '4px' }}>
                        {product.category || "Uncategorized"}
                      </p>
                      {isContactForPrice ? (
                        <div className="product-price" style={{ color: "var(--clr-gold)", fontSize: "0.9rem", fontWeight: "600" }}>Contact for Price</div>
                      ) : (
                        <div className="product-price">
                          {product.mrp && product.mrp > product.price ? (
                            <>
                              <span style={{ textDecoration: "line-through", color: "var(--clr-text-secondary)", marginRight: "8px", fontSize: "0.85em" }}>₹{product.mrp.toLocaleString("en-IN")}</span>
                              ₹{product.price.toLocaleString("en-IN")}
                              <span style={{ marginLeft: "8px", color: "#25D366", fontSize: "0.85em", fontWeight: "bold", whiteSpace: "nowrap" }}>
                                {Math.round(((product.mrp - product.price) / product.mrp) * 100)}% OFF
                              </span>
                            </>
                          ) : (
                            <>₹{product.price.toLocaleString("en-IN")}</>
                          )}
                        </div>
                      )}
                    </div>
                    {!isContactForPrice && (
                      <button
                        className="quick-add-btn"
                        onClick={(e) => {
                          if (isOutOfStock) {
                            // Let the click propagate to the card Link, taking them to the product detail page!
                            return;
                          }
                          e.preventDefault();
                          e.stopPropagation();
                          handleQuickAdd(e, product);
                        }}
                        aria-label="Quick Add to Cart"
                      >
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <line x1="12" y1="5" x2="12" y2="19"></line>
                          <line x1="5" y1="12" x2="19" y2="12"></line>
                        </svg>
                      </button>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        )}

        {!loading && totalPages > 1 && (
          <div className="pagination-container" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.5rem', marginTop: '2rem', paddingBottom: '2rem' }}>
            <button
              onClick={() => {
                setCurrentPage((prev) => Math.max(prev - 1, 1));
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              disabled={currentPage === 1}
              style={{
                width: '40px', height: '40px', borderRadius: '50%', border: '1px solid var(--clr-border)',
                background: 'transparent', color: 'var(--clr-text)', display: 'flex', justifyContent: 'center', alignItems: 'center',
                opacity: currentPage === 1 ? 0.5 : 1, cursor: currentPage === 1 ? 'not-allowed' : 'pointer'
              }}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"></polyline></svg>
            </button>

            {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
              <button
                key={pageNum}
                onClick={() => {
                  setCurrentPage(pageNum);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                style={{
                  width: '40px', height: '40px', borderRadius: '50%',
                  border: pageNum === currentPage ? '1px solid var(--clr-gold)' : '1px solid var(--clr-border)',
                  background: pageNum === currentPage ? 'var(--clr-gold)' : 'transparent',
                  color: pageNum === currentPage ? 'var(--clr-bg)' : 'var(--clr-text)',
                  display: 'flex', justifyContent: 'center', alignItems: 'center',
                  cursor: 'pointer', fontWeight: 'bold'
                }}
              >
                {pageNum}
              </button>
            ))}

            <button
              onClick={() => {
                setCurrentPage((prev) => Math.min(prev + 1, totalPages));
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              disabled={currentPage === totalPages}
              style={{
                width: '40px', height: '40px', borderRadius: '50%', border: '1px solid var(--clr-border)',
                background: 'transparent', color: 'var(--clr-text)', display: 'flex', justifyContent: 'center', alignItems: 'center',
                opacity: currentPage === totalPages ? 0.5 : 1, cursor: currentPage === totalPages ? 'not-allowed' : 'pointer'
              }}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg>
            </button>
          </div>
        )}
      </section>
      {showPopup && (
        <div className="shop-popup-overlay" onClick={() => setShowPopup(false)}>
          <div className="shop-popup-content" onClick={(e) => e.stopPropagation()}>
            <button className="shop-popup-close" onClick={() => setShowPopup(false)} aria-label="Close Pop-up">
              &times;
            </button>
            <div className="shop-popup-badge">LIMITED TIME OFFER</div>
            <h2 className="shop-popup-title">Exclusive Discount</h2>
            <p className="shop-popup-text">
              Get <span className="highlight-gold">FLAT 5% Off</span> on your First Order.
            </p>
            <div className="coupon-box">
              <span className="coupon-code">NEW5</span>
              <button
                className="coupon-copy-btn"
                onClick={() => {
                  navigator.clipboard.writeText("NEW5");
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }}
              >
                {copied ? "Copied!" : "Copy Code"}
              </button>
            </div>
            <button className="btn-popup-cta" onClick={() => setShowPopup(false)}>
              Start Shopping
            </button>
          </div>
        </div>
      )}
      <style>{`
        .shop-popup-overlay {
          position: fixed;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          background: rgba(0, 0, 0, 0.8);
          backdrop-filter: blur(8px);
          z-index: 9999;
          display: flex;
          align-items: center;
          justify-content: center;
          opacity: 0;
          animation: fadeIn 0.4s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }

        .shop-popup-content {
          background: var(--clr-surface);
          border: 1px solid var(--clr-border);
          padding: var(--sp-8) var(--sp-6);
          border-radius: var(--r-lg);
          max-width: 400px;
          width: 90%;
          text-align: center;
          position: relative;
          box-shadow: 0 20px 40px rgba(0, 0, 0, 0.6);
          transform: translateY(30px) scale(0.9);
          animation: slideUp 0.5s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
          font-family: var(--ff-body);
        }

        .shop-popup-close {
          position: absolute;
          top: 12px;
          right: 16px;
          background: transparent;
          border: none;
          color: var(--clr-text-secondary);
          font-size: 1.8rem;
          cursor: pointer;
          line-height: 1;
          transition: color 0.2s ease, transform 0.2s ease;
        }
        
        .shop-popup-close:hover {
          color: var(--clr-text);
          transform: scale(1.1);
        }

        .shop-popup-badge {
          display: inline-block;
          font-family: var(--ff-heading);
          font-size: 0.75rem;
          font-weight: 700;
          letter-spacing: 0.15em;
          color: var(--clr-gold);
          background: var(--clr-gold-dim);
          border: 1px solid var(--clr-gold);
          padding: 4px 12px;
          border-radius: var(--r-full);
          margin-bottom: var(--sp-4);
        }

        .shop-popup-title {
          font-family: var(--ff-heading);
          color: var(--clr-text);
          font-size: 1.6rem;
          font-weight: 600;
          margin-bottom: var(--sp-2);
        }

        .shop-popup-text {
          color: var(--clr-text-secondary);
          font-size: 1.05rem;
          margin-bottom: var(--sp-6);
          line-height: 1.5;
        }

        .highlight-gold {
          color: var(--clr-gold);
          font-weight: 700;
        }

        .coupon-box {
          background: var(--clr-card);
          border: 1px dashed var(--clr-gold);
          border-radius: var(--r-md);
          padding: 8px 16px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: var(--sp-6);
        }

        .coupon-code {
          font-family: var(--ff-heading);
          font-size: 1.3rem;
          font-weight: 700;
          color: var(--clr-text);
          letter-spacing: 1px;
        }

        .coupon-copy-btn {
          background: var(--clr-gold);
          color: var(--clr-bg);
          border: none;
          font-family: var(--ff-heading);
          font-size: 0.85rem;
          font-weight: 600;
          padding: 8px 16px;
          border-radius: var(--r-sm);
          cursor: pointer;
          transition: background 0.2s ease;
        }

        .coupon-copy-btn:hover {
          background: var(--clr-gold-hover);
        }

        .btn-popup-cta {
          width: 100%;
          background: transparent;
          color: var(--clr-text);
          border: 1px solid var(--clr-border);
          font-family: var(--ff-heading);
          font-size: 0.95rem;
          font-weight: 600;
          padding: 12px;
          border-radius: var(--r-md);
          cursor: pointer;
          transition: all 0.3s ease;
        }

        .btn-popup-cta:hover {
          background: var(--clr-text);
          color: var(--clr-bg);
          border-color: var(--clr-text);
        }

        @keyframes fadeIn {
          to {
            opacity: 1;
          }
        }

        @keyframes slideUp {
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }
      `}</style>
    </main>
  );
}
