# CuarTech — Frontend Web (`tunuevocuarto-frontend`)

Aplicación web progresiva y responsiva de **CuarTech (TuNuevoCuarto)** para administrar propiedades por pisos, inquilinos, contratos de alquiler, historial real de pagos y cobranza automatizada por **WhatsApp**, diseñada con estética **Proptech Moderno** (Verde Esmeralda + Slate) y soporte completo para **Modo Claro y Modo Oscuro**.

---

## Stack Tecnológico

- **Framework:** Angular 21 (Standalone Components + Signals)
- **Estilos:** Tailwind CSS v4 (`@tailwindcss/postcss`) en enfoque híbrido con **Angular Material 21** (Material 3 para Datepicker, Dialogs, SnackBars, Tooltips, Progress Spinner e Íconos)
- **Tipografía:** Plus Jakarta Sans (títulos) + Inter (cuerpo)
- **Gráficos:** Chart.js 4 (adaptativos en vivo al Modo Claro/Oscuro)
- **Tiempo real y QR:** `socket.io-client` + `qrcode`
- **Pruebas:** Vitest (`ng test`)

---

## Pantallas y Funcionalidades

1. **Bienvenida e Inicio de Sesión (`/welcome`)**
   - Acceso con Google OAuth 2.0 y selector de tema Claro/Oscuro.
   - Protección automática de sesión: canjea el código temporal de un solo uso (`?code=`) vía `POST /auth/exchange`, valida expiración del JWT (`exp`) y redirige automáticamente ante respuestas `401 Unauthorized`.
2. **Panel de Control (`/dashboard`)**
   - Indicador en vivo del estado de WhatsApp (`WhatsApp en línea` / `Desconectado`).
   - 4 KPIs operativos: ocupación (con barra visual), recaudado este mes, pagos en espera e inquilinos activos.
   - Gráficos interactivos de estado del inventario (dona) e historial real de recaudación mensual (barras), con colores sincronizados automáticamente al cambiar entre Modo Claro y Oscuro.
   - Acciones directas desde **Pagos Pendientes**: confirmar pago en 1 clic (`Pagó`) o abrir el chat de WhatsApp del inquilino.
   - Feed de actividad reciente (`Check-In` / `Check-Out`).
3. **Propiedades (`/properties`) y Diseñador (`/property-designer`)**
   - Tarjetas de edificios con resumen instantáneo de ocupación (`X/Y ocupados · Z libres · W mant.`) sin necesidad de expandirlas.
   - Plano interactivo por pisos:
     - Tocar un cuarto **disponible** permite iniciar un contrato (`Alquilar este cuarto`) preseleccionando edificio, piso, cuarto y renta.
     - Tocar un cuarto **ocupado** muestra inquilino, día de pago, estado del recibo, acceso al **Historial** y chat de **WhatsApp**.
   - Modo edición para actualizar precios, alternar mantenimiento y construir pisos nuevos.
   - Diseñador guiado en 3 pasos para registrar edificios nuevos con desglose automático de cuartos, mini-depas y departamentos.
4. **Padrón de Inquilinos (`/tenants`, `/tenants/new`, `/tenants/edit/:id`)**
   - Buscador instantáneo por nombre, apellido, DNI, celular o cuarto.
   - Insignia de habitación actual (o *Sin contrato activo*) y enlace directo al chat de WhatsApp.
   - Validación de DNI peruano (8 dígitos) y celular `+51` (9 dígitos iniciando en 9).
5. **Contratos de Alquiler (`/leases`, `/leases/new`)**
   - Buscador en tiempo real + filtros por propiedad, estado de contrato y estado de recibo.
   - Muestra el **día de pago mensual** de cada contrato.
   - Cambio rápido de estado (`Al día` ↔ `Pendiente`), **reenvío dedicado de recordatorio por WhatsApp**, modal de **Historial de Pagos** mes a mes, finalización y eliminación con diálogos de confirmación Material.
   - Formulario en cascada con preselección desde Propiedades y `MatDatepicker`.
6. **Vincular WhatsApp (`/whatsapp`)**
   - Generación y renderizado de QR en tiempo real por WebSocket autenticado (con marco blanco fijo para escaneo confiable incluso en Modo Oscuro).
   - Muestra el número de teléfono vinculado cuando está conectado, formulario para **enviar mensaje de prueba** y cierre remoto de sesión.
7. **Mi Perfil (`/profile`)**
   - Configuración de número **Yape** y cuenta **BCP** (opcional) con **vista previa en vivo** del mensaje exacto que recibirán los inquilinos por WhatsApp.
8. **Navegación Adaptativa y Modo Oscuro**
   - Sidebar fija en escritorio, menú deslizable y **barra de navegación inferior tipo app móvil** en pantallas pequeñas.
   - Botón persistente para alternar **Modo Claro / Modo Oscuro** (`localStorage` + detección inicial del sistema sin parpadeo).

---

## Arquitectura del Proyecto

```text
src/
├── app/
│   ├── components/
│   │   ├── dashboard/            # KPIs, gráficos Chart.js, alertas accionables y actividad
│   │   ├── lease-form/           # Formulario de contrato en cascada con preselección
│   │   ├── lease-list/           # Listado, filtros, buscador, reenvío y estados de pago
│   │   ├── main-layout/          # Shell principal (sidebar, topbar, tema y barra inferior móvil)
│   │   ├── profile/              # Datos bancarios (Yape/BCP) + vista previa en vivo WhatsApp
│   │   ├── property-designer/    # Asistente de creación de edificios en 3 pasos
│   │   ├── property-list/        # Tarjetas con ocupación, cuartos interactivos y edición inline
│   │   ├── shared/
│   │   │   ├── confirm-dialog/         # Diálogo reutilizable de confirmación Material
│   │   │   └── lease-payments-dialog/  # Modal con historial mensual de pagos por contrato
│   │   ├── tenant-form/          # Registro y edición de inquilinos
│   │   ├── tenant-list/          # Padrón con buscador, habitación actual y enlace WhatsApp
│   │   ├── welcome/              # Pantalla de acceso con Google OAuth
│   │   └── whatsapp-connect/     # Vinculación QR en vivo, número conectado y envío de prueba
│   ├── core/
│   │   ├── guards/               # authGuard (canje ?code= y validación de expiración JWT)
│   │   ├── interceptors/         # authInterceptor (Bearer JWT + redirección global ante 401)
│   │   ├── services/             # ThemeService (Modo Claro / Oscuro)
│   │   └── utils/                # jwt.util.ts (Base64URL seguro) y error.util.ts
│   ├── models/                   # Interfaces TypeScript (Property, Tenant, Lease, LeasePayment, User)
│   └── services/                 # Clientes HTTP y Socket.IO hacia el backend
├── environments/
│   ├── environment.ts             # Producción (Vercel -> API en nube)
│   └── environment.development.ts # Desarrollo local (ng serve -> http://localhost:3000)
├── material-theme.scss            # Tema Angular Material 3 (claro y oscuro)
└── styles.css                     # Tailwind CSS v4 + personalización de componentes flotantes
```

---

## Instalación y Uso en Local

### Requisitos
- **Node.js 20+**
- Backend de `tunuevocuarto-backend` ejecutándose en `http://localhost:3000`

### Comandos
```bash
# Instalar dependencias
npm install

# Servidor de desarrollo (usa automáticamente environment.development.ts -> localhost:3000)
npm start

# Compilar para producción (usa automáticamente environment.ts -> API en producción)
npm run build

# Ejecutar pruebas unitarias con Vitest
npm test -- --watch=false
```

---

## Despliegue en Producción (Vercel)

El archivo `angular.json` mantiene `src/environments/environment.ts` para producción y reemplaza automáticamente por `src/environments/environment.development.ts` únicamente en desarrollo (`ng serve`). Al hacer `git push` a `main`, Vercel ejecuta `ng build` conectándose directo al backend en producción sin necesidad de editar URLs manualmente.
