import { NextResponse } from "next/server";
import { connection } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { validateSession } from "@/lib/session";
import { hasJsonContentType, hasValidOrigin } from "@/lib/security/request";

const productFields = {
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().min(10).max(5000),
  price: z.coerce.number().finite().min(0).max(1000000),
  imageUrl: z
  .string()
  .trim()
  .refine(
    (value) => {
      if (value === "") return true;

      try {
        const url = new URL(value);
        return url.protocol === "http:" || url.protocol === "https:";
      } catch {
        return false;
      }
    },
    {
      message: "Image URL must be a valid HTTP or HTTPS URL.",
    }
  )
  .optional(),
  category: z.string().trim().max(60).optional(),
};

const createProductSchema = z.object(productFields);

const updateProductSchema = z
  .object({
    id: z.string().min(1),
    name: productFields.name.optional(),
    description: productFields.description.optional(),
    price: productFields.price.optional(),
    imageUrl: productFields.imageUrl,
    category: productFields.category,
    status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]).optional(),
  })
  .refine(
    (data) => Object.keys(data).some((key) => key !== "id"),
    { message: "Provide at least one field to update." }
  );

async function getAdmin() {
  const auth = await validateSession();

  if (!auth) {
    return {
      error: NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      ),
    };
  }

  if (auth.user.role !== "ADMIN") {
    return {
      error: NextResponse.json(
        { error: "Administrator access required." },
        { status: 403 }
      ),
    };
  }

  return { auth };
}

// GET: List all products for administrators.
export async function GET() {
  await connection();

  const access = await getAdmin();

  if ("error" in access) {
    return access.error;
  }

  try {
    const products = await prisma.product.findMany({
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({
      products: products.map((product) => ({
        ...product,
        price: product.price.toString(),
      })),
    });
      } catch (error) {
    console.error("[Admin Products GET] Error:", error);

    return NextResponse.json(
      { error: "Unable to load products." },
      { status: 500 }
    );
  }
}


// POST: Create a product as a draft.
export async function POST(request: Request) {
  if (!hasValidOrigin(request)) {
    return NextResponse.json(
      { error: "Invalid request origin." },
      { status: 403 }
    );
  }

  if (!hasJsonContentType(request)) {
    return NextResponse.json(
      { error: "Content-Type must be application/json." },
      { status: 415 }
    );
  }


  const access = await getAdmin();

  if ("error" in access) {
    return access.error;
  }

  try {
    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 }
      );
    }
    const parsed = createProductSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Please check the product information.",
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const product = await prisma.product.create({
      data: {
        name: parsed.data.name,
        description: parsed.data.description,
        price: parsed.data.price,
        imageUrl: parsed.data.imageUrl || null,
        category: parsed.data.category || null,
        status: "DRAFT",
      },
    });

    return NextResponse.json(
      {
        message: "Product created successfully as a draft.",
        product: {
          ...product,
          price: product.price.toString(),
        },
      },
      { status: 201 }
    );
    } catch (error) {
    console.error("[Admin Products POST] Error:", error);

    return NextResponse.json(
      {
        error:
          process.env.NODE_ENV === "development" &&
          error instanceof Error
            ? error.message
            : "Unable to create the product.",
      },
      { status: 500 }
    );
  }
}

// PATCH: Edit, publish, or archive a product.
export async function PATCH(request: Request) {
  if (!hasValidOrigin(request)) {
    return NextResponse.json(
      { error: "Invalid request origin." },
      { status: 403 }
    );
  }

  if (!hasJsonContentType(request)) {
    return NextResponse.json(
      { error: "Content-Type must be application/json." },
      { status: 415 }
    );
  }


  const access = await getAdmin();

  if ("error" in access) {
    return access.error;
  }

  try {
    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 }
      );
    }
    const parsed = updateProductSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid product update." },
        { status: 400 }
      );
    }

    const { id, ...updates } = parsed.data;

    const existing = await prisma.product.findUnique({
      where: { id },
      select: { id: true, status: true },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Product not found." },
        { status: 404 }
      );
    }

    if (existing.status === "ARCHIVED") {
      return NextResponse.json(
        { error: "Archived products cannot be changed." },
        { status: 409 }
      );
    }

    const data = {
      ...updates,
      ...(updates.imageUrl !== undefined
        ? { imageUrl: updates.imageUrl || null }
        : {}),
      ...(updates.category !== undefined
        ? { category: updates.category || null }
        : {}),
    };

    const product = await prisma.product.update({
      where: { id },
      data,
    });

    return NextResponse.json({
      message: "Product updated successfully.",
      product: {
        ...product,
        price: product.price.toString(),
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to update the product." },
      { status: 500 }
    );
  }
}
