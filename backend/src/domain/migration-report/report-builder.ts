import type { Rule } from '../migration-rules/rule';
import type { AstNode, Program } from '../models/ast';
import type { MigrationReport, Warning } from '../models/report';

export function buildReport(program: Program, totalLines: number, rules: readonly Rule[]): MigrationReport {
  const linesByRule = new Map<string, number[]>();
  const unsupportedLines = new Set<number>();
  const warnings: Warning[] = [];

  visit(program.body, (node) => {
    for (const warning of node.warnings) warnings.push(warning);
    if (node.kind === 'UnsupportedStatement') node.lines.forEach((line) => unsupportedLines.add(line.number));
    else if (node.ruleId) {
      const lines = linesByRule.get(node.ruleId);
      if (lines) lines.push(node.line);
      else linesByRule.set(node.ruleId, [node.line]);
    }
  });

  const migratedLines = totalLines - unsupportedLines.size;
  return {
    rulesApplied: [...linesByRule]
      .map(([ruleId, lines]) => ({
        ruleId,
        name: rules.find((rule) => rule.id === ruleId)?.name ?? ruleId,
        occurrences: lines.length,
        lines,
      }))
      .sort((a, b) => a.ruleId.localeCompare(b.ruleId)),
    warnings: warnings.sort((a, b) => a.line - b.line),
    stats: {
      totalLines,
      migratedLines,
      unsupportedLines: unsupportedLines.size,
      coveragePercent: percent(migratedLines, totalLines),
    },
  };
}

/** Nunca muestra 100 si quedó algo sin migrar. */
function percent(part: number, total: number): number {
  if (total === 0) return 0;
  const rounded = Math.round((part / total) * 100);
  return rounded === 100 && part < total ? 99 : rounded;
}

function visit(nodes: readonly AstNode[], action: (node: AstNode) => void): void {
  for (const node of nodes) {
    action(node);
    if (node.kind === 'IfStatement') {
      visit(node.thenBody, action);
      visit(node.elseBody, action);
    } else if (node.kind === 'LoopStatement') {
      visit(node.body, action);
    }
  }
}
