// Mod versions of the release index: the newest numbered release ("0.5.2 Beta") and the order to show them in.
import type { ModRelease } from './data';

const num = (name: string) => (name.match(/^(\d+(?:\.\d+)*)/)?.[1] ?? '').split('.').map(Number);

export function cmpVersion(a: string, b: string): number {
	const x = num(a), y = num(b);
	for (let i = 0; i < Math.max(x.length, y.length); i++) {
		const d = (x[i] ?? 0) - (y[i] ?? 0);
		if (d) return d;
	}
	return 0;
}

/** Numbered releases newest first, then the others (Global War Dev, the base game) in index order. */
export function sortReleases(list: ModRelease[]): ModRelease[] {
	const numbered = list.filter((r) => /^\d/.test(r.name)).sort((a, b) => cmpVersion(b.name, a.name));
	const other = list.filter((r) => !numbered.includes(r));
	return [...other.filter((r) => /dev/i.test(r.name)), ...numbered, ...other.filter((r) => !/dev/i.test(r.name))];
}

export function latestStable(list: ModRelease[]): string {
	return list.map((r) => r.name).filter((n) => /^\d/.test(n)).sort((a, b) => cmpVersion(b, a))[0] ?? '';
}
