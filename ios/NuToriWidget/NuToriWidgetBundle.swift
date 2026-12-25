import SwiftUI
import WidgetKit

@main
struct NuToriWidgetBundle: WidgetBundle {
    var body: some Widget {
        TodayWidget()
        StartCameraControl()
        StartWeightEntryControl()
    }
}
