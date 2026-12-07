export interface Example {
  readonly name: string;
  readonly source: string;
}

export const EXAMPLES: readonly Example[] = [
  {
    name: 'Caso feliz',
    source: `IF AMOUNT > 0
   DISPLAY "VALID"
ELSE
   DISPLAY "INVALID"
END-IF`,
  },
  {
    name: 'Con riesgo',
    source: `01 SALDO PIC 9(7)V99 VALUE 1500.00.
01 MES   PIC 9(2) VALUE 1.

PERFORM UNTIL MES > 12
   COMPUTE SALDO = SALDO * 1.05
   ADD 1 TO MES
END-PERFORM
DISPLAY "SALDO FINAL: " SALDO`,
  },
  {
    name: 'No soportado',
    source: `01 TOTAL PIC 9(5) VALUE 100.
01 TOTAL-TXT REDEFINES TOTAL PIC X(5).

CALL 'VALIDAR' USING TOTAL
IF TOTAL > 50
   SUBTRACT 10 FROM TOTAL
END-IF
EVALUATE TOTAL
   WHEN 90
      DISPLAY "NOVENTA"
END-EVALUATE
GO TO FIN.
DISPLAY TOTAL`,
  },
];
