import { NextRequest, NextResponse } from "next/server";
import { jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function PUT(
    req: Request,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id } = await params; // ✅ important fix

    const body = await req.json();

    let updateData: any = {
        name: body.name,
        phone: body.phone,
        role: body.role,
    };

    if (body.password) {
        const hashed = await bcrypt.hash(body.password, 10);
        updateData.password = hashed;
    }

    const { error } = await supabase
        .from("users")
        .update(updateData)
        .eq("id", id);

    if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ message: "Updated" });
}

export async function DELETE(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        // 1. Check login token
        const token = req.cookies.get("token")?.value;

        if (!token) {
            return NextResponse.json(
                { error: "Unauthorized" },
                { status: 401 }
            );
        }

        // 2. Verify JWT
        const secret = new TextEncoder().encode(process.env.JWT_SECRET!);
        const { payload } = await jwtVerify(token, secret);

        // 3. Verify current role from database
        const { data: admin, error: adminError } = await supabase
            .from("users")
            .select("id, role")
            .eq("id", payload.id)
            .single();

        if (adminError || !admin || admin.role !== "admin") {
            return NextResponse.json(
                { error: "Admin access only" },
                { status: 403 }
            );
        }

        // 4. Get target user ID
        const { id } = await params;

        // Prevent deleting own account
        if (String(admin.id) === String(id)) {
            return NextResponse.json(
                { error: "You cannot delete your own account" },
                { status: 400 }
            );
        }

        // 5. Delete user
        const { error } = await supabase
            .from("users")
            .delete()
            .eq("id", id);

        if (error) {
            return NextResponse.json(
                { error: error.message },
                { status: 500 }
            );
        }

        return NextResponse.json({ message: "User deleted successfully" });

    } catch (err) {
        return NextResponse.json(
            { error: "Invalid or expired token" },
            { status: 401 }
        );
    }
}