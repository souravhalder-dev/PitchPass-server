import bcrypt from "bcryptjs";
import { OAuth2Client } from "google-auth-library";
import { prisma } from "../../lib/prisma";
import { env } from "../../config/env";
import { AppError } from "../../lib/errors";
import { signAuthToken } from "../../utils/jwt";
import type { GoogleLoginInput, LoginInput, RegisterInput, UpdateProfileInput } from "./auth.schema";

const googleClient = new OAuth2Client(env.GOOGLE_CLIENT_ID || undefined);

const publicUserSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  avatarUrl: true,
  phone: true,
  isBlocked: true,
  createdAt: true,
} as const;

export async function registerUser(input: RegisterInput) {
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) {
    throw new AppError(409, "An account with this email already exists.", "EMAIL_IN_USE");
  }

  const passwordHash = await bcrypt.hash(input.password, 12);

  // Never allow self-registration as ADMIN.
  const safeRole = input.role === "OWNER" ? "OWNER" : "PLAYER";

  const user = await prisma.user.create({
    data: {
      name: input.name,
      email: input.email,
      passwordHash,
      phone: input.phone || null,
      role: safeRole,
    },
    select: publicUserSelect,
  });

  const token = signAuthToken({ sub: user.id, email: user.email, role: user.role });
  return { user, token };
}

export async function loginUser(input: LoginInput) {
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  if (!user || !user.passwordHash) {
    throw new AppError(401, "Invalid email or password.", "INVALID_CREDENTIALS");
  }

  const matches = await bcrypt.compare(input.password, user.passwordHash);
  if (!matches) {
    throw new AppError(401, "Invalid email or password.", "INVALID_CREDENTIALS");
  }

  if (user.isBlocked) {
    throw new AppError(
      403,
      "Your account has been blocked by an administrator.",
      "ACCOUNT_BLOCKED"
    );
  }

  const token = signAuthToken({ sub: user.id, email: user.email, role: user.role });
  const { passwordHash: _passwordHash, ...safeUser } = user;
  void _passwordHash;

  return {
    user: {
      id: safeUser.id,
      name: safeUser.name,
      email: safeUser.email,
      role: safeUser.role,
      avatarUrl: safeUser.avatarUrl,
      phone: safeUser.phone,
      isBlocked: safeUser.isBlocked,
      createdAt: safeUser.createdAt,
    },
    token,
  };
}

export async function loginWithGoogle(input: GoogleLoginInput) {
  if (!env.GOOGLE_CLIENT_ID) {
    throw new AppError(
      503,
      "Google Sign-In is not configured on the server yet.",
      "GOOGLE_NOT_CONFIGURED"
    );
  }

  let payload;
  try {
    const ticket = await googleClient.verifyIdToken({
      idToken: input.idToken,
      audience: env.GOOGLE_CLIENT_ID,
    });
    payload = ticket.getPayload();
  } catch {
    throw new AppError(401, "Invalid Google authentication token.", "INVALID_GOOGLE_TOKEN");
  }

  if (!payload?.email || !payload.sub) {
    throw new AppError(401, "Google token is missing required account details.", "INVALID_GOOGLE_TOKEN");
  }

  const email = payload.email.toLowerCase();
  let user = await prisma.user.findUnique({ where: { email } });

  if (user) {
    if (user.isBlocked) {
      throw new AppError(
        403,
        "Your account has been blocked by an administrator.",
        "ACCOUNT_BLOCKED"
      );
    }

    if (!user.googleId) {
      user = await prisma.user.update({
        where: { id: user.id },
        data: {
          googleId: payload.sub,
          avatarUrl: user.avatarUrl ?? payload.picture ?? null,
        },
      });
    }
  } else {
    user = await prisma.user.create({
      data: {
        name: payload.name || email.split("@")[0],
        email,
        googleId: payload.sub,
        avatarUrl: payload.picture ?? null,
        role: "PLAYER",
      },
    });
  }

  const token = signAuthToken({ sub: user.id, email: user.email, role: user.role });

  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      avatarUrl: user.avatarUrl,
      phone: user.phone,
      isBlocked: user.isBlocked,
      createdAt: user.createdAt,
    },
    token,
  };
}

export async function getUserProfile(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: publicUserSelect,
  });
  if (!user) {
    throw new AppError(404, "User not found.", "USER_NOT_FOUND");
  }
  return user;
}

export async function updateUserProfile(userId: string, input: UpdateProfileInput) {
  return prisma.user.update({
    where: { id: userId },
    data: {
      ...(input.name ? { name: input.name } : {}),
      ...(input.phone !== undefined ? { phone: input.phone || null } : {}),
    },
    select: publicUserSelect,
  });
}
