import { expect } from 'chai';
import { tokenizeLine } from '../../../src/domain/cobol-reader/tokenizer';
import { readStatements } from '../../../src/domain/cobol-reader/statement-reader';

const types = (text: string) => tokenizeLine(text).map((t) => t.type);
const values = (text: string) => tokenizeLine(text).map((t) => t.value);

describe('tokenizer', () => {
  it('clasifica palabras clave, identificadores, operadores y números', () => {
    expect(types('IF AMOUNT > 0')).to.deep.equal(['KEYWORD', 'IDENTIFIER', 'OPERATOR', 'NUMBER']);
  });
  it('normaliza mayúsculas y espacios', () => {
    expect(values('  if    amount  >=  10.5 ')).to.deep.equal(['IF', 'AMOUNT', '>=', '10.5']);
  });
  it('conserva el contenido de los textos y las comillas dobladas', () => {
    expect(values(`DISPLAY "Hola  mundo" 'it''s'`)).to.deep.equal(['DISPLAY', 'Hola  mundo', "it's"]);
  });
  it('marca como desconocido un texto sin cerrar o un carácter extraño', () => {
    expect(types('DISPLAY "abierto')).to.deep.equal(['KEYWORD', 'UNKNOWN']);
    expect(types('MOVE ñ')).to.deep.equal(['KEYWORD', 'UNKNOWN']);
  });
  it('separa el punto final de un número', () => {
    expect(values('MOVE 5.')).to.deep.equal(['MOVE', '5', '.']);
  });
  it('ignora comentarios en línea', () => {
    expect(values('MOVE A TO B *> nota')).to.deep.equal(['MOVE', 'A', 'TO', 'B']);
  });
  it('procesa una línea enorme en tiempo acotado', () => {
    const started = Date.now();
    tokenizeLine('IF ' + '"'.repeat(50_000) + '('.repeat(50_000) + 'A-'.repeat(50_000));
    expect(Date.now() - started).to.be.lessThan(1000);
  });
});

describe('lector de sentencias', () => {
  it('ignora líneas vacías y comentarios, y conserva el número de línea', () => {
    const { statements, codeLines } = readStatements('* nota\n\n      * otra\n000100* tercera\nMOVE A TO B.');
    expect(codeLines).to.equal(1);
    expect(statements[0]).to.include({ line: 5, endsSentence: true });
  });
  it('quita la numeración de las columnas 1 a 6', () => {
    expect(readStatements('000100 MOVE A TO B').statements[0]!.tokens[0]!.value).to.equal('MOVE');
  });
  it('une una condición que continúa en la línea siguiente', () => {
    const { statements } = readStatements('IF A > 0\n   AND B > 0\nDISPLAY A\nEND-IF');
    expect(statements).to.have.length(3);
    expect(statements[0]!.lines.map((l) => l.number)).to.deep.equal([1, 2]);
  });
  it('separa ELSE de la sentencia que lo acompaña', () => {
    const { statements } = readStatements('ELSE IF A > 0');
    expect(statements.map((s) => s.tokens[0]!.value)).to.deep.equal(['ELSE', 'IF']);
  });
  it('no une una declaración con la sentencia anterior', () => {
    expect(readStatements('DISPLAY A\n01 B PIC 9').statements).to.have.length(2);
  });
});
