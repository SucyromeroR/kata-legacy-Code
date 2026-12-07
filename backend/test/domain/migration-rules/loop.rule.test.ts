import { expect } from 'chai';
import { LoopRule } from '../../../src/domain/migration-rules/loop.rule';
import { apply } from '../support';

describe('R2 loops', () => {
  it('traduce PERFORM UNTIL', () => {
    const node = apply(new LoopRule(), 'PERFORM UNTIL I > 10');
    expect(node).to.include({ kind: 'LoopStatement', ruleId: 'R2' });
    expect(node.kind === 'LoopStatement' && node.condition.map((t) => t.value)).to.deep.equal(['I', 'GT', '10']);
  });
  it('no migra una condición que no entiende', () => {
    expect(apply(new LoopRule(), 'PERFORM UNTIL FIN-ARCHIVO').kind).to.equal('UnsupportedStatement');
  });
  it('no reconoce PERFORM de un párrafo ni VARYING', () => {
    expect(() => apply(new LoopRule(), 'PERFORM CALCULAR')).to.throw();
    expect(() => apply(new LoopRule(), 'PERFORM VARYING I FROM 1 BY 1 UNTIL I > 3')).to.throw();
  });
});
