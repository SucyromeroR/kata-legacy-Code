import type { DataType } from './ast';

/** Variables declaradas en el COBOL y su tipo. */
export class SymbolTable {
  private readonly types = new Map<string, DataType>();

  declare(name: string, type: DataType): boolean {
    if (this.types.has(name)) return false;
    this.types.set(name, type);
    return true;
  }

  typeOf(name: string): DataType | undefined {
    return this.types.get(name);
  }
}
