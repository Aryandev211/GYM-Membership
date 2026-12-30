import { useLocalSearchParams } from "expo-router";
import { PulseWaveAuthScreen } from "../../src/pulse-wave-auth";

export default function CustomerLoginScreen() {
  const { checkEmail } = useLocalSearchParams<{ checkEmail?: string }>();
  return (
    <PulseWaveAuthScreen
      initialMode="login"
      variant="customer"
      playSplashOnMount
      checkEmail={Boolean(checkEmail)}
    />
  );
}
