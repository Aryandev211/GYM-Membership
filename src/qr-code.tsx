import qrcode from "qrcode-generator";
import { useMemo } from "react";
import { StyleSheet, View } from "react-native";

type DarkRun = {
  dark: boolean;
  length: number;
};

export function QrCode({
  value,
  size = 220,
}: {
  value: string;
  size?: number;
}) {
  const rows = useMemo(() => {
    const qr = qrcode(0, "M");
    qr.addData(value);
    qr.make();
    const moduleCount = qr.getModuleCount();

    return Array.from({ length: moduleCount }, (_, row) => {
      const runs: DarkRun[] = [];
      for (let column = 0; column < moduleCount; column += 1) {
        const dark = qr.isDark(row, column);
        const previous = runs[runs.length - 1];
        if (previous?.dark === dark) {
          previous.length += 1;
        } else {
          runs.push({ dark, length: 1 });
        }
      }
      return runs;
    });
  }, [value]);

  const quietZone = size * 0.09;
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel="Live member check-in QR code"
      style={[
        styles.code,
        { width: size, height: size, padding: quietZone },
      ]}
    >
      {rows.map((row, rowIndex) => (
        <View key={rowIndex} style={styles.row}>
          {row.map((run, runIndex) => (
            <View
              key={runIndex}
              style={[
                styles.run,
                {
                  flexGrow: run.length,
                  backgroundColor: run.dark ? "#101828" : "#FFFFFF",
                },
              ]}
            />
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  code: {
    backgroundColor: "#FFFFFF",
  },
  row: {
    flex: 1,
    flexDirection: "row",
  },
  run: {
    flexBasis: 0,
  },
});
