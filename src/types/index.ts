import { 
  User as PrismaUser, 
  Tenant as PrismaTenant, 
  Subscription as PrismaSubscription, 
  Product as PrismaProduct,
  Sale as PrismaSale,
  SaleItem as PrismaSaleItem,
  Category as PrismaCategory,
  ProductStatus,
  UserRole,
  PaymentMethod,
  SaleStatus
} from "@prisma/client";

export type { UserRole, PlanName, SubscriptionStatus, ProductStatus, PaymentMethod, SaleStatus } from "@prisma/client";

export interface User extends PrismaUser {
  tenant?: Tenant;
}

export interface Tenant extends PrismaTenant {
  subscription?: PrismaSubscription | null;
  _count?: {
    users: number;
    products: number;
    sales: number;
  };
}

export interface RecipeLineView {
  ingredientId: string;
  quantity: number;
  amount: number | null;
  unit: string | null;
  ingredient: { name: string; unit: string; stockQuantity?: number };
}

export interface ProductWithCategory extends Omit<PrismaProduct, 'costPrice' | 'salePrice' | 'profitMargin'> {
  category?: Partial<PrismaCategory> | null;
  /** Ficha técnica (matéria-prima por unidade vendida). */
  recipe?: RecipeLineView[];
  /** Foto do item (endereço da imagem) ou null. */
  imageUrl: string | null;
  /** Itens do cardápio com ficha: quantas unidades dá para vender com o estoque atual. */
  available?: number | null;
  /** Fornecedor habitual do produto. */
  supplier?: { id: string; name: string } | null;
  /** Última entrada de estoque (compra) deste produto. */
  lastPurchase?: { date: string; quantity: number; unitCost: number; supplier: string | null } | null;
  costPrice: number;
  salePrice: number;
  profitMargin: number;
}

export interface ProductFilters {
  search?: string;
  category?: string;
  lowStock?: boolean;
  status?: ProductStatus;
  /** "menu" = itens do cardápio (preparados na hora); "stock" = produtos que controlam estoque. */
  kind?: "menu" | "stock";
  page?: number;
  limit?: number;
}

export interface CreateProductInput {
  name: string;
  /** false = preparado na hora, sem controle de estoque (padrão: true). */
  trackStock?: boolean;
  /** Ficha técnica: só vale para produto preparado na hora. */
  ingredients?: Array<{ ingredientId: string; amount: number; unit: string }>;
  categoryId?: string;
  description?: string;
  costPrice: number;
  salePrice: number;
  stockQuantity?: number;
  minStockLevel?: number;
  unit?: string;
  supplierId?: string | null;
  /** Foto como data URL (JPG/PNG/WebP); null remove a foto. */
  imageData?: string | null;
}

export interface CreateSaleInput {
  /** Obrigatória, exceto em venda em aberto (status PENDING). */
  paymentMethod?: PaymentMethod;
  label: string;
  /** Gorjeta em % sobre o consumo (já sem desconto). */
  tipPercent?: number;
  externalOrderId?: string;
  customerId?: string;
  customerName?: string;
  customerEmail?: string;
  items: Array<{
    productId: string;
    quantity: number;
    unitPrice: number;
  }>;
  discount?: number;
  shippingCost?: number;
  notes?: string;
  saleDate?: Date;
  status?: SaleStatus;
}

export interface SaleWithItems extends Omit<PrismaSale, 'subtotal' | 'discount' | 'shippingCost' | 'totalAmount' | 'totalCost' | 'profit' | 'tipAmount' | 'tipPercent'> {
  tipAmount: number;
  tipPercent: number | null;
  customer?: { phone: string | null; email: string | null } | null;
  items: Array<Omit<PrismaSaleItem, 'unitPrice' | 'unitCost' | 'totalPrice' | 'profit'> & { 
    product: { id: string; name: string };
    unitPrice: number;
    unitCost: number;
    totalPrice: number;
    profit: number;
  }>;
  subtotal: number;
  discount: number;
  shippingCost: number;
  totalAmount: number;
  totalCost: number;
  profit: number;
}

export interface AuthenticatedUser {
  id: string;
  email: string;
  name?: string | null;
  tenantId: string;
  role: string;
}

/**
 * Shape do `session.user` depois dos callbacks do NextAuth.
 * Exportado para os componentes/rotas que precisam refinar o tipo
 * sem repetir a interface.
 */
export interface SessionUser {
  id: string;
  email?: string | null;
  name?: string | null;
  image?: string | null;
  tenantId: string;
  role: UserRole;
}

/**
 * Input para criar uma entrada de estoque.
 */
export interface StockEntryInput {
  productId: string;
  quantity: number;
  unitCost: number;
  supplier?: string;
  supplierId?: string;
  notes?: string;
  entryDate?: Date;
}

/**
 * Filtros aceitos pelo `ReportService.getSalesReport`.
 */
export interface SaleReportFilters {
  from?: string;
  to?: string;
  paymentMethod?: PaymentMethod | string;
  status?: SaleStatus | string;
}

/**
 * Item retornado pelo `ReportService.getTopProducts`.
 */
export interface TopProduct {
  productId: string;
  productName: string;
  totalQuantity: number;
  totalRevenue: number;
}
