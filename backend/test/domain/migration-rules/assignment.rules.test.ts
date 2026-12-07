import { expect } from 'chai';
import { DeclarationRule } from '../../../src/domain/migration-rules/declaration.rule';
import { MoveRule } from '../../../src/domain/migration-rules/move.rule';
import { SymbolTable } from '../../../src/domain/models/symbol-table';
import { apply, codes } from '../support';

describe('R3 asignación', () => {
  describe('declaraciones', () => {
    const cases: [string, string, string][] = [
      ['01 A PIC 9(5).', 'integer', '0'],
      ['77 A PIC S99 VALUE 7.', 'integer', '7'],
      ['01 A PIC 9(7)V99.', 'decimal', '0'],
      ['01 A PICTURE IS 9(7)V9(2) VALUE 10.50.', 'decimal', '10.50'],
      ['01 A PIC 9(5) USAGE IS COMP-3.', 'integer', '0'],
      ['01 A COMP-2.', 'decimal', '0'],
      ['01 A PIC X(10) VALUE "HOLA".', 'text', 'HOLA'],
      ['01 A PIC X VALUE SPACES.', 'text', ''],
    ];
    for (const [cobol, type, initial] of cases) {
      it(`infiere el tipo de ${cobol}`, () => {
        const node = apply(new DeclarationRule(), cobol);
        expect(node).to.include({ kind: 'VariableDeclaration', type });
        expect(node.kind === 'VariableDeclaration' && node.initial.value).to.equal(initial);
      });
    }
    for (const cobol of [
      '01 A REDEFINES B PIC X.', '01 A.', '05 A PIC 9 OCCURS 5 TIMES.', '88 A VALUE 1.',
      '01 A PIC ZZ9.99.', '01 A PIC 9 VALUE "X".', '01 A PIC X VALUE 5.',
    ]) {
      it(`no soporta ${cobol}`, () => expect(apply(new DeclarationRule(), cobol).kind).to.equal('UnsupportedStatement'));
    }
    it('avisa de un entero que JavaScript no representa con exactitud', () => {
      expect(codes(apply(new DeclarationRule(), '01 A PIC 9(15).'))).to.deep.equal([]);
      expect(codes(apply(new DeclarationRule(), '01 A PIC 9(16).'))).to.deep.equal(['W_UNSAFE_INTEGER']);
    });
    it('no declara dos veces la misma variable', () => {
      const symbols = new SymbolTable();
      apply(new DeclarationRule(), '01 A PIC 9.', symbols);
      expect(codes(apply(new DeclarationRule(), '01 A PIC X.', symbols))).to.deep.equal(['W_DUPLICATE_VARIABLE']);
    });
  });

  describe('MOVE', () => {
    it('asigna variables, números y textos', () => {
      for (const value of ['X', '10', '-10', '"texto"', 'ZERO']) {
        expect(apply(new MoveRule(), `MOVE ${value} TO Y`)).to.include({ kind: 'AssignStatement', target: 'Y' });
      }
    });
    it('avisa cuando hay varios destinos', () => {
      expect(codes(apply(new MoveRule(), 'MOVE A TO B C'))).to.deep.equal(['W_MULTIPLE_TARGETS']);
    });
    it('avisa cuando un decimal pasa a un entero', () => {
      const symbols = new SymbolTable();
      symbols.declare('D', 'decimal');
      symbols.declare('E', 'integer');
      expect(codes(apply(new MoveRule(), 'MOVE D TO E', symbols))).to.deep.equal(['W_TRUNCATION']);
    });
    for (const cobol of ['MOVE A', 'MOVE CORR A TO B', 'MOVE A TO T(1)', 'MOVE "X TO B']) {
      it(`no soporta ${cobol}`, () => expect(apply(new MoveRule(), cobol).kind).to.equal('UnsupportedStatement'));
    }
  });
});
