import { db } from "@/lib/firebase";
import { doc, getDoc } from "firebase/firestore";

/**
 * Set to `false` to disable the Christmas Sale discount immediately,
 * or delete this file and remove the `// [CHRISTMAS SALE]` lines in
 * `src/app/cart/page.tsx` and `src/app/checkout/page.tsx`.
 */
export const CHRISTMAS_SALE_ENABLED = true;

export interface SaleCartItem {
  id: string;
  name: string;
  price: number;
  size?: string;
  quantity: number;
}

export interface ProductMeta {
  category: string;
  name: string;
}

export interface ChristmasDiscountResult {
  discount: number;
  masterQty: number;
  fullSleeveQty: number;
  label: string;
}

// In-memory cache so repeated cart edits don't re-fetch the same Firestore product docs
const productMetaCache = new Map<string, ProductMeta>();

export function extractProductId(item: Pick<SaleCartItem, "id" | "size">): string {
  if (item.size) {
    const suffix = `-${item.size.toUpperCase()}`;
    if (item.id.toUpperCase().endsWith(suffix)) {
      return item.id.slice(0, -suffix.length);
    }
  }
  return item.id;
}

export async function fetchCartProductMeta(
  cart: SaleCartItem[]
): Promise<Record<string, ProductMeta>> {
  if (!CHRISTMAS_SALE_ENABLED || cart.length === 0) return {};

  const uniqueProductIds = Array.from(
    new Set(cart.map((item) => extractProductId(item)))
  );

  await Promise.all(
    uniqueProductIds.map(async (productId) => {
      if (productMetaCache.has(productId)) return;
      try {
        const snap = await getDoc(doc(db, "products", productId));
        if (snap.exists()) {
          const data = snap.data();
          productMetaCache.set(productId, {
            category: String(data.category || ""),
            name: String(data.name || ""),
          });
        } else {
          productMetaCache.set(productId, { category: "", name: "" });
        }
      } catch {
        // Leave uncached on transient network errors so a future retry can succeed
      }
    })
  );

  const result: Record<string, ProductMeta> = {};
  for (const productId of uniqueProductIds) {
    const cached = productMetaCache.get(productId);
    if (cached) {
      result[productId] = cached;
    }
  }
  return result;
}

function getBundlePrice(
  qty: number,
  priceFor1: number,
  priceFor2: number,
  priceFor3: number
): number {
  if (qty <= 0) return 0;
  const threes = Math.floor(qty / 3);
  const remainder = qty % 3;
  let total = threes * priceFor3;
  if (remainder === 2) total += priceFor2;
  else if (remainder === 1) total += priceFor1;
  return total;
}

export function calculateChristmasDiscount(
  cart: SaleCartItem[],
  productMetaMap: Record<string, ProductMeta>
): ChristmasDiscountResult {
  if (!CHRISTMAS_SALE_ENABLED || cart.length === 0) {
    return { discount: 0, masterQty: 0, fullSleeveQty: 0, label: "" };
  }

  let masterQty = 0;
  let masterOriginalTotal = 0;

  let fullSleeveQty = 0;
  let fullSleeveOriginalTotal = 0;

  for (const item of cart) {
    const qty = Number(item.quantity) || 0;
    const unitPrice = Number(item.price) || 0;
    if (qty <= 0 || unitPrice <= 0) continue;

    const productId = extractProductId(item);
    const meta = productMetaMap[productId];

    const categoryLower = (meta?.category || "").toLowerCase();
    const nameLower = (meta?.name || item.name || "").toLowerCase();
    const isMaster =
      categoryLower.includes("master") || nameLower.includes("master");

    if (!isMaster) continue;

    const normalizedName = nameLower.replace(/[-_]/g, " ");
    const normalizedCategory = categoryLower.replace(/[-_]/g, " ");
    const isFullSleeve =
      normalizedName.includes("full sleeve") ||
      normalizedCategory.includes("full sleeve");

    if (isFullSleeve) {
      fullSleeveQty += qty;
      fullSleeveOriginalTotal += unitPrice * qty;
    } else {
      masterQty += qty;
      masterOriginalTotal += unitPrice * qty;
    }
  }

  // Master: 1 @ 349, 2 @ 699, 3 @ 999 (repeating for 4+)
  const masterBundleTotal = getBundlePrice(masterQty, 349, 699, 999);
  const masterDiscount = Math.max(0, masterOriginalTotal - masterBundleTotal);

  // Master Full Sleeve: 1 @ 499, 2 @ 799, 3 @ 1099 (repeating for 4+)
  const fullSleeveBundleTotal = getBundlePrice(fullSleeveQty, 499, 799, 1099);
  const fullSleeveDiscount = Math.max(
    0,
    fullSleeveOriginalTotal - fullSleeveBundleTotal
  );

  const discount = masterDiscount + fullSleeveDiscount;

  return {
    discount,
    masterQty,
    fullSleeveQty,
    label: discount > 0 ? "Christmas Sale Offer" : "",
  };
}
