import { Redirect, useLocalSearchParams } from "expo-router";

export default function CustomerLoginScreen() {
  const { checkEmail } = useLocalSearchParams<{ checkEmail?: string }>();

  return (
    <Redirect
      href={
        checkEmail
          ? { pathname: "/login", params: { checkEmail: String(checkEmail) } }
          : "/login"
      }
    />
  );
}
