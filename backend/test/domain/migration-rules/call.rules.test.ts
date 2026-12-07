import { expect } from 'chai';
import { ExternalCallRule } from '../../../src/domain/migration-rules/external-call.rule';
import { ParagraphCallRule } from '../../../src/domain/migration-rules/paragraph-call.rule';
import { apply, codes } from '../support';

describe('R5 llamadas', () => {
  it('traduce PERFORM de un párrafo', () => {
    const node = apply(new ParagraphCallRule(), 'PERFORM CALCULAR-TOTAL');
    expect(node).to.include({ kind: 'CallStatement', name: 'CALCULAR-TOTAL', external: false });
    expect(codes(node)).to.deep.equal(['W_PARAGRAPH_CALL']);
  });
  for (const cobol of ['PERFORM A THRU B', 'PERFORM A 5 TIMES', 'PERFORM A UNTIL B > 1']) {
    it(`no soporta ${cobol}`, () => expect(() => apply(new ParagraphCallRule(), cobol)).to.throw());
  }

  it('traduce CALL y avisa de la dependencia externa', () => {
    const node = apply(new ExternalCallRule(), "CALL 'PROG'");
    expect(node).to.include({ kind: 'CallStatement', name: 'PROG', external: true });
    expect(codes(node)).to.deep.equal(['W_EXTERNAL_CALL']);
  });
  it('avisa de que USING pasa por referencia', () => {
    const node = apply(new ExternalCallRule(), "CALL 'PROG' USING A, B");
    expect(node.kind === 'CallStatement' && node.args.map((a) => a.value)).to.deep.equal(['A', 'B']);
    expect(codes(node)).to.deep.equal(['W_EXTERNAL_CALL', 'W_BY_REFERENCE']);
  });
  for (const cobol of ['CALL PROG', "CALL 'a;b()'", "CALL 'PROG' USING", "CALL 'PROG' USING BY CONTENT A"]) {
    it(`no soporta ${cobol}`, () => {
      const node = apply(new ExternalCallRule(), cobol);
      expect(node.kind).to.equal('UnsupportedStatement');
      expect(codes(node)).to.deep.equal(['W_EXTERNAL_CALL']);
    });
  }
});
