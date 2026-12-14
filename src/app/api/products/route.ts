import { NextResponse } from "next/server";
import { connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { checkUserMaintenance } from "@/lib/platform-settings";
import { validateSession } from "@/lib/session";

// GET: Users can only see published products.
export async function GET() {
  await connection();

  const auth = await validateSession();

  if (!auth) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 }
    );
  }

  const maintenanceResponse = await checkUserMaintenance(auth.user.role);
  if (maintenanceResponse) return maintenanceResponse;

  if (auth.user.role !== "USER") {
    return NextResponse.json(
      { error: "User account access required." },
      { status: 403 }
    );
  }

  try {
    const products = await prisma.product.findMany({
      where: { status: "PUBLISHED" },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        description: true,
        price: true,
        imageUrl: true,
        category: true,
        createdAt: true,
      },
    });

    return NextResponse.json({
      products: products.map((product) => ({
        ...product,
        price: product.price.toString(),
      })),
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to load the product catalogue." },
      { status: 500 }
    );
  }
}