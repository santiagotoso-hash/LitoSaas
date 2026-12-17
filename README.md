# LitoSaas — Controle de Estoque e Vendas

![Dashboard do LitoSaas](docs/screenshots/dashboard.png)

Um sistema SaaS moderno para pequenos vendedores e empreendedores focado no controle de estoque e vendas.

## 🎯 O problema

Quem vende produtos físicos costuma controlar estoque em planilha e descobrir tarde que um produto acabou ou que vendeu sem ter. O LitoSaas centraliza produtos, entradas e vendas, baixa o estoque automaticamente a cada venda e avisa quando algo está acabando.

> Projeto pessoal de portfólio.

## 📸 Telas

| Produtos | Vendas | Relatórios |
|---|---|---|
| ![Produtos](docs/screenshots/products.png) | ![Vendas](docs/screenshots/sales.png) | ![Relatórios](docs/screenshots/reports.png) |
| **Notificações** | | |
| ![Notificações](docs/screenshots/notifications.png) | | |

## ✨ Funcionalidades Principais

- **Multi-tenant isolado**: Cada loja ou usuário tem seus próprios dados compartimentados via `tenantId`.
- **Controle Rigoroso de Estoque**: Registros de entradas (com cálculo de Custo Médio Ponderado) e saídas (baixas manuais ou por vendas automáticas).
- **Notificações em Tempo Real**: Alertas sobre vendas recém processadas, estoque baixo e ruptura de estoque (produtos zerados).
- **Relatórios**: Filtros de vendas e relatórios de métricas do estoque (produtos mais vendidos, margem de lucro), com exportação para CSV e Excel.
- **Autenticação Segura**: Login por credenciais clássicas. Arquitetura pronta para incluir o Google OAuth no NextAuth.

## 🛠️ Stack Tecnológica

- **Frontend / Framework**: Next.js 14 (App Router)
- **Estilização**: Tailwind CSS + shadcn/ui
- **Estado e Requisições**: Zustand (Notificações Globais), TanStack Query (Estado de Servidor)
- **Banco de Dados**: PostgreSQL com Prisma ORM
- **Autenticação**: NextAuth v4
- **Gráficos e Estruturação**: Recharts, Lucide React

## 🚀 Como Executar o Projeto

### Pré-requisitos
- Node.js (versão 18+)
- Banco de Dados PostgreSQL (rodando localmente, pelo Docker, ou banco cloud como Supabase / Railway)

### 1. Clonar o repositório
```bash
git clone https://github.com/santiagotoso-hash/LitoSaas.git
cd LitoSaas
```

### 2. Instalar dependências
```bash
npm install
# ou
yarn install
# ou
pnpm install
```

### 3. Configurar variáveis de ambiente
Crie um arquivo `.env` na raiz. O mínimo para rodar localmente:
```bash
DATABASE_URL="postgresql://usuario:senha@localhost:5432/stockflow"
NEXTAUTH_SECRET="gere-um-valor-aleatorio"
NEXTAUTH_URL="http://localhost:3000"
NEXT_PUBLIC_APP_URL="http://localhost:3000"
```
_Opcionais: `RESEND_API_KEY` + `EMAIL_FROM` (link de recuperação de senha por email; sem eles, o pedido é feito pelo WhatsApp), `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET`, `STRIPE_*`/`MERCADOPAGO_WEBHOOK_SECRET` (planos) e `WHATSAPP_PROVIDER`/`EVOLUTION_*`/`CALLMEBOT_API_KEY` (alertas por WhatsApp). Nunca faça commit do `.env`._

### 4. Configurar e Semear o Banco de Dados
A aplicação utiliza Prisma como ORM. Siga os comandos abaixo para criar as tabelas e povoar informações iniciais de demonstração.

```bash
npx prisma generate
npx prisma db push
npx prisma db seed
```
> O arquivo de *seed* criará dados para apresentar no Dashboard (Usuário, Produtos, Entradas de Estoque, Vendas, Notificações, etc.) utilizando **demo@stockflow.com** com a senha **demo123456**.

### 5. Iniciar o servidor de desenvolvimento
```bash
npm run dev
```
Acesse [http://localhost:3000](http://localhost:3000) no seu navegador. O acesso inicial pedirá login.

## 🧪 Qualidade

```bash
npm run ci   # lint + typecheck + testes (Vitest) + build
```

## 👤 Autor

Feito por **Santiago Toso** — [GitHub](https://github.com/santiagotoso-hash) · [santiagotoso@gmail.com](mailto:santiagotoso@gmail.com)

### Créditos

O LitoSaas é baseado no [StockFlow](https://github.com/Estevamjd/stockflow), projeto criado originalmente por [Estevam Juliano](https://github.com/Estevamjd).

_Construído para escalar pequenos varejos do mundo físico e digital._
