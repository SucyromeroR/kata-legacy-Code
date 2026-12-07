import type { DataType } from './ast';

/** Variables declaradas en el COBOL y su tipo. */
export class SymbolTable {
  private readonly types = new Map<string, { type: DataType; packed: boolean }>();

  declare(name: string, type: DataType, packed = false): boolean {
    if (this.types.has(name)) return false;
    this.types.set(name, { type, packed });
    return true;
  }

  typeOf(name: string): DataType | undefined {
    return this.types.get(name)?.type;
  }

  /** Decimales o COMP-3: COBOL calcula con exactitud y JavaScript no. */
  needsExactDecimals(name: string): boolean {
    const symbol = this.types.get(name);
    return symbol !== undefined && (symbol.type === 'decimal' || symbol.packed);
  }
}
