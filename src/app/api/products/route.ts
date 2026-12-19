import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { ProductService } from "@/services/product.service";
import { requireTenant } from "@/lib/tenant";
import { handleApiError, requireCan } from "@/lib/guards";
import { z } from "zod";
import { recipeLineSchema } from "@/lib/validations";

const createProductSchema = z.object({
  name: z.string().min(1, "Nome é obrigatório"),
  categoryId: z.string().optional(),
  description: z.string().optional(),
  costPrice: z.number().min(0),
  salePrice: z.number().min(0),
  trackStock: z.boolean().optional(),
  ingredients: z.array(recipeLineSchema).max(40).optional(),
  stockQuantity: z.number().int().min(0).optional(),
  minStockLevel: z.number().int().min(0).optional(),
  unit: z.string().optional(),
  supplierId: z.string().min(1).nullish(),
  imageData: z.string().max(450_000, "Foto muito grande").nullish(),
});

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    const tenantId = requireTenant(session);
    requireCan(session, "product", "read");
    const { searchParams } = req.nextUrl;

    const filters = {
      search: searchParams.get("search") ?? undefined,
      category: searchParams.get("category") ?? undefined,
      lowStock: searchParams.get("lowStock") === "true",
      status: (searchParams.get("status") as "ACTIVE" | "INACTIVE") || undefined,
      kind: (["menu", "stock"].includes(searchParams.get("kind") ?? "") ? searchParams.get("kind") : undefined) as "menu" | "stock" | undefined,
      page: parseInt(searchParams.get("page") ?? "1"),
      limit: parseInt(searchParams.get("limit") ?? "20"),
    };

    const result = await ProductService.getProducts(filters, tenantId);

    return NextResponse.json({
      success: true,
      data: result.products,
      meta: { total: result.total, page: filters.page, limit: filters.limit },
    });
  } catch (err) {
    const { status, message, code } = handleApiError(err);
    return NextResponse.json({ success: false, error: message, code }, { status });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    const tenantId = requireTenant(session);
    requireCan(session, "product", "create");
    const userId = (session?.user as { id?: string })?.id;

    // Teste vencido e limite do plano são verificados em ProductService.createProduct.
    const body = await req.json();
    const parsed = createProductSchema.parse(body);

    const product = await ProductService.createProduct(parsed, tenantId, userId);
    return NextResponse.json({ success: true, data: product }, { status: 201 });
  } catch (err) {
    const { status, message, code } = handleApiError(err);
    return NextResponse.json({ success: false, error: message, code }, { status });
  }
}
