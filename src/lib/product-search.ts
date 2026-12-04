import { supabase } from './supabase';
import { escapeLike } from './stock';
import { Product } from './types';

export function toProduct(db: any): Product {
  return {
    id: db.id,
    partNumber: db.part_number,
    name: db.name,
    description: db.description,
    imageUrl: db.image_url,
    category: db.category,
    trackingType: db.tracking_type,
    quantity: db.quantity,
    serialNumbers: db.serial_numbers || [],
    supplierName: db.supplier_name,
    lastUpdated: db.last_updated || db.created_at || new Date().toISOString(),
  };
}

/** Products whose name or part number contains the text, best for pickers and quick search. */
export async function searchProducts(text: string, limit = 8): Promise<Product[]> {
  const q = text.trim();
  if (q.length < 2) return [];
  // Quote the pattern so commas, brackets and dots in the search text cannot change the filter.
  const pattern = `%${escapeLike(q)}%`.replace(/["\\]/g, (ch) => `\\${ch}`);
  const { data, error } = await supabase
    .from('products')
    .select('*')
    .or(`name.ilike."${pattern}",part_number.ilike."${pattern}"`)
    .order('name', { ascending: true })
    .limit(limit);
  if (error || !data) return [];
  return data.map(toProduct);
}
