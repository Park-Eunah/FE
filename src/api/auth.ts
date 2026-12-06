import { saveAuth } from "../auth/storage";
import { ApiError, request } from "./client";
import type { LoginData, LoginRequest, Role } from "./types";

export async function signInForRole(
  credentials: LoginRequest,
  role: Extract<Role, "PROFESSOR" | "ADMIN">,
  persist: boolean,
) {
  const { accessToken, user } = await request<LoginData>("/auth/login", {
    method: "POST",
    body: JSON.stringify(credentials),
    skipAuth: true,
  });

  if (user?.role !== role) {
    const message = role === "ADMIN"
      ? "관리자 계정으로 로그인해주세요."
      : "교수 계정으로 로그인해주세요.";
    throw new ApiError("ROLE_MISMATCH", message, 403);
  }
  if (!accessToken) throw new ApiError("INVALID_LOGIN_RESPONSE", "로그인 응답을 확인해주세요.", 0);

  saveAuth(accessToken, user, persist);
}

export function describeLoginError(error: unknown): {
  fields: { email?: string; password?: string };
  form?: string;
} {
  if (error instanceof ApiError) {
    if (error.code === "COMMON-400" && error.errors) {
      const fields: { email?: string; password?: string } = {};
      for (const { field, reason } of error.errors) {
        if (field === "email" || field === "password") fields[field] = reason;
      }
      return Object.keys(fields).length ? { fields } : { fields, form: error.message };
    }
    if (error.code === "NETWORK") {
      return { fields: {}, form: "서버에 연결할 수 없어요. 잠시 후 다시 시도해주세요." };
    }
    return { fields: {}, form: error.message };
  }
  return { fields: {}, form: "잠시 후 다시 시도해주세요." };
}
