// "Last updated" of a wiki article. Articles moved from the old GitLab wiki keep the date of their last edit there
// in the frontmatter field `importedUpdated`; the move itself is one commit of this repo. When an article has more
// commits than that (it was edited here) or has no `importedUpdated` (a new article), the date of its newest commit
// is used. Needs the full git history (the deploy workflow checks out with fetch-depth: 0); without git the
// frontmatter date is used.
import { execFileSync } from 'node:child_process';

interface GitInfo { date: Date; commits: number }
let gitMap: Map<string, GitInfo> | null = null;

function history(): Map<string, GitInfo> {
	if (gitMap) return gitMap;
	gitMap = new Map();
	try {
		const out = execFileSync('git', ['-c', 'core.quotepath=off', 'log', '--format=@%cI', '--name-only', '--', 'src/content/docs/wiki', 'src/content/docs/en/wiki'], {
			encoding: 'utf-8',
			maxBuffer: 64 * 1024 * 1024,
			stdio: ['ignore', 'pipe', 'ignore'],
		});
		let cur: Date | null = null;
		for (const raw of out.split('\n')) {
			const line = raw.trim();
			if (line.startsWith('@')) cur = new Date(line.slice(1));
			else if (line && cur) {
				const e = gitMap.get(line);
				if (e) e.commits++;
				else gitMap.set(line, { date: cur, commits: 1 });
			}
		}
	} catch {
		// not a git checkout: frontmatter dates only
	}
	return gitMap;
}

export function wikiUpdated(entry: { filePath?: string; data: { importedUpdated?: Date } }): Date | undefined {
	const git = entry.filePath ? history().get(entry.filePath.replace(/\\/g, '/')) : undefined;
	const imported = entry.data.importedUpdated;
	if (git && (git.commits > 1 || !imported)) return git.date;
	return imported;
}
