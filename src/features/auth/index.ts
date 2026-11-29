/**
 * Ponto de entrada da feature de autenticação.
 * Exemplo: import { AuthProvider, useAuth, RequireAuth, LoginPage } from "./features/auth";
 */

export { AuthProvider } from "./AuthProvider";
export { useAuth } from "./useAuth";
export { RequireAuth } from "./RequireAuth";
export { RequireSuperadmin } from "./RequireSuperadmin";
export { GuestOnly } from "./GuestOnly";
export { getPostLoginPath } from "./routing";
export { AuthLayout } from "./AuthLayout";
export { translateAuthError } from "./authErrors";
export { LoginPage } from "./LoginPage";
export { SignupPage } from "./SignupPage";
export { ForgotPasswordPage } from "./ForgotPasswordPage";
export { ResetPasswordPage } from "./ResetPasswordPage";
export type { AuthContextValue, AuthResult, SignUpParams, SignUpResult } from "./authContext";
