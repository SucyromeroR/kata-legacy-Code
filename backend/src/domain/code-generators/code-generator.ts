import type { Program } from '../models/ast';

/** Convierte el AST en código de un lenguaje destino. */
export interface CodeGenerator {
  readonly target: string;
  generate(program: Program): string;
}

/** Para agregar un lenguaje basta con registrar otro generador. */
export class GeneratorRegistry {
  private readonly generators: ReadonlyMap<string, CodeGenerator>;

  constructor(generators: readonly CodeGenerator[]) {
    this.generators = new Map(generators.map((generator) => [generator.target, generator]));
  }

  find(target: string): CodeGenerator | undefined {
    return this.generators.get(target);
  }
}
