import AsyncStorage from "@react-native-async-storage/async-storage";

const CACHE_PREFIX = "pulse-club-cache:";

export type CachedValue<T> = {
  value: T;
  savedAt: string;
};

function cacheKey(key: string) {
  return `${CACHE_PREFIX}${key}`;
}

export async function readLocalCache<T>(
  key: string,
  maxAgeMs?: number,
): Promise<CachedValue<T> | null> {
  const raw = await AsyncStorage.getItem(cacheKey(key));
  if (!raw) return null;

  let cached: CachedValue<T>;
  try {
    cached = JSON.parse(raw) as CachedValue<T>;
  } catch {
    await AsyncStorage.removeItem(cacheKey(key));
    return null;
  }
  const savedAt = Date.parse(cached.savedAt);
  const ageMs = Date.now() - savedAt;
  if (
    !Number.isFinite(savedAt) ||
    ageMs < -5 * 60 * 1000 ||
    (maxAgeMs !== undefined && ageMs > maxAgeMs)
  ) {
    await AsyncStorage.removeItem(cacheKey(key));
    return null;
  }
  return cached;
}

export async function writeLocalCache<T>(key: string, value: T): Promise<string> {
  const savedAt = new Date().toISOString();
  await AsyncStorage.setItem(cacheKey(key), JSON.stringify({ value, savedAt }));
  return savedAt;
}

export async function clearLocalCaches(): Promise<void> {
  const keys = await AsyncStorage.getAllKeys();
  const cacheKeys = keys.filter((key) => key.startsWith(CACHE_PREFIX));
  if (cacheKeys.length) await AsyncStorage.multiRemove(cacheKeys);
}
