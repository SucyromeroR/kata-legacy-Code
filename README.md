# Motor de Migración de COBOL a Node.js

Este proyecto cuenta con un motor que migra código COBOL a Node.js. Tiene un frontend en Angular y un backend en Node.js.

Su mayor característica, además del motor en sí, es que identifica qué código se migró y cuál no se logró transcribir y necesita validación o transcripción manual.

## Cómo ejecutarlo

Requiere Node.js 24.

```bash
npm install
npm run setup   # generación de llaves y contraseña locales en .env
npm start       # API en el puerto 3000 y web en el 4300
```

Abra http://localhost:4300. El usuario y la contraseña están en `.env` (`DEMO_USER` y `DEMO_PASSWORD`).

Para contribuir, active la protección contra secretos: `brew install git-secrets && sh scripts/setup-git-secrets.sh`.

## Arquitectura general

La arquitectura propuesta para esta solución es la siguiente:

![Arquitectura general](docs/arquitectura.png)

El usuario ingresa el código COBOL en el frontend, que lo envía cifrado al API. El API se lo entrega al motor, que devuelve el código en Node.js y el reporte de la migración.

### Arquitectura interna del backend

Para el backend se usó arquitectura hexagonal, así el motor no depende de AWS ni de otras tecnologías.

- **Dominio:** el motor, con el lector de COBOL, las reglas y el generador de código.
- **Aplicación:** el caso de uso de migrar código y los puertos.
- **Infraestructura:** el controlador, la Lambda, el cifrado y los secretos.

## Diseño del motor

Reglas de migración:

1. Condicionales
2. Loops
3. Asignación de variables
4. Operaciones de variables
5. Llamar a un método

Diagrama de diseño del motor:

![Diseño del motor](docs/motor.png)

## Despliegue

El despliegue propuesto es en AWS, como se ve en la arquitectura general:

1. **Backend:** se empaqueta con esbuild y se publica como Lambda detrás de API Gateway, usando Terraform (`infra/`).
2. **Secretos:** las llaves se cargan en Secrets Manager, fuera del repositorio.
3. **Frontend:** se compila Angular y se sube a S3, con CloudFront para entregarlo y WAF para protegerlo.
4. **Monitoreo:** los logs quedan en CloudWatch.

```bash
npm run build:lambda -w backend
terraform -chdir=infra init && terraform -chdir=infra apply
npm run build -w frontend
```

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
