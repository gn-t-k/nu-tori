import SwiftUI
import WidgetKit

struct StartWeightEntryControl: ControlWidget {
    var body: some ControlWidgetConfiguration {
        StaticControlConfiguration(kind: "StartWeightEntry") {
            ControlWidgetButton(action: StartWeightEntryIntent()) {
                Label("体重", image: "WeightScaleSymbol")
            }
        }
        .displayName("体重")
    }
}
