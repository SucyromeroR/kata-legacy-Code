import type { Statement } from '../models/token';
import { ArithmeticRule } from './arithmetic.rule';
import { DeclarationRule } from './declaration.rule';
import { DisplayRule } from './display.rule';
import { ExternalCallRule } from './external-call.rule';
import { FallbackRule } from './fallback.rule';
import { IfRule } from './if.rule';
import { LoopRule } from './loop.rule';
import { MoveRule } from './move.rule';
import { ParagraphCallRule } from './paragraph-call.rule';
import type { Rule } from './rule';

export class RuleRegistry {
  constructor(
    readonly rules: readonly Rule[],
    private readonly fallback: Rule,
  ) {}

  find(statement: Statement): Rule {
    return this.rules.find((rule) => rule.matches(statement)) ?? this.fallback;
  }
}

/** Para agregar una regla basta con crear su clase y sumarla a esta lista. */
export const createDefaultRules = (): RuleRegistry =>
  new RuleRegistry(
    [
      new IfRule(),
      new LoopRule(),
      new DeclarationRule(),
      new MoveRule(),
      new ArithmeticRule(),
      new ParagraphCallRule(),
      new ExternalCallRule(),
      new DisplayRule(),
    ],
    new FallbackRule(),
  );
