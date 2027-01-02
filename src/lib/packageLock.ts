import type { CatererConfig, PackageDefinition } from '../types/menuslip';

export interface PackageLockResolution {
  active: boolean;
  lockedIds: Set<string>;
  lockedCount: number;
  fallbackPackage: PackageDefinition | undefined;
}

export function resolvePackageGuestLock(
  config: CatererConfig,
  guestCount: number,
  showGuestCount: boolean
): PackageLockResolution {
  const packages = config.packages ?? [];
  if (!config.strictPackageMinGuests || !showGuestCount || packages.length === 0) {
    return {
      active: false,
      lockedIds: new Set<string>(),
      lockedCount: 0,
      fallbackPackage: packages[0],
    };
  }

  const normalizedGuests = Math.max(1, Math.round(guestCount || 1));
  const unlocked = packages.filter(
    (p) => normalizedGuests >= Math.max(1, p.minGuests || 1)
  );

  let unlockedSet: Set<string>;
  if (unlocked.length > 0) {
    unlockedSet = new Set(unlocked.map((p) => p.id));
  } else {
    // Guarantee at least the lowest-minGuests (or Custom) package remains selectable
    const minReq = Math.min(...packages.map((p) => Math.max(1, p.minGuests || 1)));
    unlockedSet = new Set(
      packages
        .filter((p) => Math.max(1, p.minGuests || 1) === minReq)
        .map((p) => p.id)
    );
  }

  const lockedIds = new Set<string>();
  for (const p of packages) {
    if (!unlockedSet.has(p.id)) {
      lockedIds.add(p.id);
    }
  }

  const unlockedList = packages.filter((p) => !lockedIds.has(p.id));
  const fallbackPackage =
    unlockedList.find((p) => /custom/i.test(p.name)) ??
    unlockedList[unlockedList.length - 1] ??
    packages[0];

  return {
    active: true,
    lockedIds,
    lockedCount: lockedIds.size,
    fallbackPackage,
  };
}
