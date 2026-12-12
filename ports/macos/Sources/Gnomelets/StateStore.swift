import Foundation

/// Persists character positions between launches — the counterpart to the
/// original's ~/.cache/gnomelets-state.json.
enum StateStore {
    private static var fileURL: URL? {
        let base = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first
        return base?
            .appendingPathComponent("Gnomelets", isDirectory: true)
            .appendingPathComponent("state.json")
    }

    static func save(_ snapshots: [Gnomelet.Snapshot]) {
        guard let url = fileURL else { return }
        do {
            try FileManager.default.createDirectory(
                at: url.deletingLastPathComponent(),
                withIntermediateDirectories: true
            )
            let data = try JSONEncoder().encode(snapshots)
            try data.write(to: url, options: .atomic)
        } catch {
            NSLog("Gnomelets: failed to save state — \(error)")
        }
    }

    static func load() -> [Gnomelet.Snapshot] {
        guard let url = fileURL,
              let data = try? Data(contentsOf: url),
              let snapshots = try? JSONDecoder().decode([Gnomelet.Snapshot].self, from: data)
        else { return [] }
        return snapshots
    }
}
