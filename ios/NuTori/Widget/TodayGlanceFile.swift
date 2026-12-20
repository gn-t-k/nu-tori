import Foundation
import NuToriCore
import WidgetKit

nonisolated enum TodayGlanceFile {
    @Sendable static func put(_ glance: TodayGlance) async {
        guard let file = TodayGlance.sharedFile else { return }
        let encoder = JSONEncoder()
        encoder.outputFormatting = .sortedKeys
        guard let data = try? encoder.encode(glance), (try? Data(contentsOf: file)) != data,
            (try? data.write(to: file, options: .atomic)) != nil
        else { return }
        WidgetCenter.shared.reloadTimelines(ofKind: TodayGlance.widgetKind)
    }

    @Sendable static func clear() async {
        guard let file = TodayGlance.sharedFile,
            (try? FileManager.default.removeItem(at: file)) != nil
        else { return }
        WidgetCenter.shared.reloadTimelines(ofKind: TodayGlance.widgetKind)
    }
}
