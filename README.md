# Legacy2Modern

Motor que migra código COBOL a Node.js, con interfaz web en Angular y un reporte de lo que se migró y lo que necesita revisión humana.

## Cómo ejecutarlo

Requiere Node.js 24.

```bash
npm install
npm run setup   # genera llaves y contraseña locales en .env
npm start       # API en el puerto 3000 y web en el 4300
```

Abra http://localhost:4300. El usuario y la contraseña están en `.env` (`DEMO_USER` y `DEMO_PASSWORD`).

Para contribuir, active la protección contra secretos: `brew install git-secrets && sh scripts/setup-git-secrets.sh`.

## Arquitectura

### Flujo

```mermaid
flowchart LR
  U[Usuario] --> F[Frontend Angular]
  F -- "JWT + código cifrado (JWE)" --> A[API: Express o Lambda]
  A --> M[Motor de migración]
  M --> O[Código Node.js y reporte]
  O -- "respuesta cifrada (JWE)" --> F
```

### Hexágono

El dominio no conoce Express, AWS ni el cifrado. Las dependencias siempre apuntan hacia adentro.

```mermaid
flowchart LR
  subgraph Infraestructura
    E[express-api]
    L[aws-lambda]
    C[api: controlador]
    S[request-security]
    X[encryption]
    K[secrets]
    G[logging]
  end
  subgraph Aplicación
    P([ports])
    UC[use-cases: migrar código]
  end
  subgraph Dominio
    R[cobol-reader]
    MR[migration-rules]
    CG[code-generators]
    RP[migration-report]
  end
  E --> C
  L --> C
  C --> S
  C --> P
  X -. implementa .-> P
  K -. implementa .-> P
  G -. implementa .-> P
  UC -. implementa .-> P
  UC --> R
  UC --> CG
  UC --> RP
  R --> MR
```

`composition-root.ts` es el único lugar donde se conectan las piezas. El mismo controlador sirve a Express (local y on-premise) y a Lambda (AWS).

### SOLID

| Principio | Dónde se aplica |
|---|---|
| Responsabilidad única | Una clase por regla; lector, generador y reporte separados |
| Abierto/cerrado | `RuleRegistry` y `GeneratorRegistry`: una regla o un lenguaje nuevo es una clase nueva |
| Sustitución de Liskov | El caso de uso funciona con cualquier `CodeGenerator` |
| Segregación de interfaces | `Rule` para todas las reglas; `BlockRule` solo para las que abren bloques |
| Inversión de dependencias | El caso de uso recibe puertos, no implementaciones |

## Diseño del motor

```mermaid
flowchart LR
  A[Código COBOL] --> B[Tokenizer] --> C[Parser con pila] --> D[AST] --> E[Generador Node]
  D --> F[Reporte]
```

1. **Tokenizer:** lee carácter por carácter y clasifica cada palabra.
2. **Parser con pila:** un `IF` o un `PERFORM UNTIL` entra a la pila y su `END` lo saca. Así se resuelven los anidados.
3. **Generador:** recorre el AST, que no depende del lenguaje destino, y escribe el código.

| Regla | COBOL | Node.js |
|---|---|---|
| R1 Condicionales | `IF A > 0 … ELSE … END-IF` | `if (a > 0) {…} else {…}` |
| R2 Loops | `PERFORM UNTIL A > 5 … END-PERFORM` | `while (!(a > 5)) {…}` |
| R3 Asignación | `MOVE X TO Y`, `01 A PIC 9(5).` | `y = x;`, `let a = 0;` |
| R4 Operaciones | `ADD`, `SUBTRACT`, `MULTIPLY`, `DIVIDE`, `COMPUTE` | `x = x + 1;` |
| R5 Llamadas | `PERFORM PARRAFO`, `CALL 'PROG' USING A` | `parrafo();`, `prog(a);` |

**Degradación elegante.** El motor no se cae ni inventa código: lo que no entiende queda como `// TODO: migración manual` con su warning, y lo demás se migra. Si no entiende la condición de un bloque, conserva el bloque completo como comentario, porque migrar solo su contenido lo ejecutaría sin condición.

**Por qué sin librería de parsing.** El alcance es acotado, y un motor propio es predecible y no agrega dependencias. Para cubrir COBOL completo, la evolución natural sería ANTLR.

## Despliegue

### Opción A: on-premise

```mermaid
flowchart LR
  U[Usuario] -- HTTPS --> N[Nginx: balanceador y frontend]
  N --> A1[Contenedor Node 1]
  N --> A2[Contenedor Node 2]
  A1 & A2 -- logs --> E[ELK]
  A1 & A2 -. futuro .-> M[MinIO o NFS]
```

- Nginx termina TLS, sirve el frontend y reparte la carga. El API usa `TRUSTED_PROXIES=1` para ver la IP real.
- El API no guarda estado, así que escala agregando contenedores. El límite de peticiones se cuenta por contenedor; para uno global haría falta Redis.
- Los secretos llegan como variables de entorno.

### Opción B: AWS

```mermaid
flowchart LR
  U[Usuario] -- HTTPS --> W[WAF] --> CF[CloudFront]
  CF --> S3[S3: frontend]
  CF --> G[API Gateway] --> L[Lambda]
  L --> SM[Secrets Manager]
  L --> CW[CloudWatch]
  L -. futuro .-> B[S3 con KMS: código y reportes]
```

- Sin servidores: escala sola y casi no cuesta sin uso.
- WAF va en CloudFront porque no se puede asociar a un HTTP API.
- `infra/` contiene el API en Terraform: Lambda, API Gateway, secreto, permisos mínimos y alerta de presupuesto. El frontend, WAF y Cognito están solo en el diseño.

```bash
npm run build:lambda -w backend
cd infra && terraform init && terraform plan
```

| | On-premise | AWS |
|---|---|---|
| Control de los datos | Total | Compartido con el proveedor |
| Escalado | Manual | Automático |
| Costo | Fijo | Por uso |
| Operación | Equipo propio | Mayormente del proveedor |

## Seguridad

| Riesgo | Mitigación |
|---|---|
| Ejecución de código malicioso | La entrada se trata solo como texto: nunca se evalúa ni se compila |
| Inyección en el código generado | Se escapan textos y comentarios, incluidos saltos de línea Unicode |
| Robo del código legacy | JWE de ida (RSA-OAEP-256) y vuelta (ECDH-ES), con A256GCM. Complementa a TLS, no lo reemplaza |
| Acceso no autorizado | JWT de una hora, guardado solo en memoria del navegador. En AWS lo reemplazaría Cognito |
| Denegación de servicio y ReDoS | Máximo 100 KB y 5000 líneas, tiempo límite, tokenizer sin expresiones regulares y límite de peticiones |
| XSS | El resultado se muestra con interpolación de Angular, nunca como HTML |
| Fuga en errores y logs | Mensajes genéricos al cliente; los logs nunca incluyen el código |
| Secretos en el repositorio | `.env` ignorado y `git-secrets` antes de cada commit |

## Pruebas

```bash
npm test           # backend y frontend
npm run coverage   # cobertura del backend
```

Se trabajó con TDD, de adentro hacia afuera del hexágono. Además de los casos por regla, una prueba genera 400 programas al azar y verifica que el resultado siempre tenga sintaxis válida.

## Limitaciones y trabajo futuro

- El código generado es un punto de partida: supone que existe un `logger` y requiere revisión humana.
- Los párrafos no se convierten en funciones todavía.
- Los `IF` que se cierran con punto, sin `END-IF`, se conservan como comentario.
- Siguientes reglas: `EVALUATE`, `PERFORM VARYING` y `MOVE` con varios destinos.
- Otros lenguajes destino, como Java y Python, con un nuevo generador.
- Apoyo de IA para lo no soportado, siempre con revisión humana.
