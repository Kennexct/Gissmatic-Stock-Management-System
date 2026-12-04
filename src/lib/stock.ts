import { supabase } from './supabase';

export interface StockChange {
  /** Serial numbers to add (SN products). */
  addSerials?: string[];
  /** Serial numbers to remove (SN products). Every one must still be in stock. */
  removeSerials?: string[];
  /** Quantity change for QTY products: positive adds, negative removes. */
  quantityDelta?: number;
}

export interface StockChangeResult {
  quantity: number;
  serialNumbers: string[];
}

const MAX_ATTEMPTS = 3;

/**
 * Applies a stock change to the product's current database row, not to a copy loaded earlier.
 *
 * The update only succeeds if the row's quantity is still the value just read, so two people
 * changing the same product cannot overwrite each other. On a clash it re-reads and retries,
 * then gives up with an error. It also refuses to remove serial numbers that are no longer in
 * stock, to add serial numbers that already exist, or to take quantity below zero.
 */
export async function applyStockChange(productId: string, change: StockChange): Promise<StockChangeResult> {
  const addSerials = change.addSerials ?? [];
  const removeSerials = change.removeSerials ?? [];
  const quantityDelta = change.quantityDelta ?? 0;

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const { data: product, error: readError } = await supabase
      .from('products')
      .select('id, quantity, serial_numbers')
      .eq('id', productId)
      .single();
    if (readError || !product) throw new Error(readError?.message || 'Product not found');

    const currentSerials: string[] = product.serial_numbers || [];
    const currentQuantity: number = product.quantity ?? 0;

    const missing = removeSerials.filter((sn) => !currentSerials.includes(sn));
    if (missing.length > 0) {
      throw new Error(`No longer in stock: ${missing.join(', ')}`);
    }
    const duplicate = addSerials.filter((sn) => currentSerials.includes(sn));
    if (duplicate.length > 0) {
      throw new Error(`Serial number already exists: ${duplicate.join(', ')}`);
    }

    const serialNumbers = [
      ...currentSerials.filter((sn) => !removeSerials.includes(sn)),
      ...addSerials,
    ];
    const quantity = currentQuantity + quantityDelta + addSerials.length - removeSerials.length;
    if (quantity < 0) {
      throw new Error(`Only ${currentQuantity} units available`);
    }

    const { data: updated, error: updateError } = await supabase
      .from('products')
      .update({ quantity, serial_numbers: serialNumbers, last_updated: new Date().toISOString() })
      .eq('id', productId)
      .eq('quantity', currentQuantity)
      .select('id');
    if (updateError) throw new Error(updateError.message);
    if (updated && updated.length > 0) return { quantity, serialNumbers };
    // Someone changed the product between our read and write: read again and retry.
  }
  throw new Error('This product was changed by someone else at the same time. Please try again.');
}

/** Escapes `%`, `_` and `\` so user text is matched literally by `ilike`. */
export function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}
