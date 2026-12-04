import { Suspense } from "react";
import LoginView from "@/components/workspace/login-view";

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="cc-auth-shell" />}>
      <LoginView />
    </Suspense>
  );
}
