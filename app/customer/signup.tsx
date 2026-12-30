import { useLocalSearchParams } from "expo-router";
import { PulseWaveAuthScreen } from "../../src/pulse-wave-auth";

export default function CustomerSignupScreen() {
  const { planTermId } = useLocalSearchParams<{ planTermId?: string }>();
  return (
    <PulseWaveAuthScreen
      initialMode="signup"
      variant="customer"
      planTermId={typeof planTermId === "string" ? planTermId : undefined}
    />
  );
}
