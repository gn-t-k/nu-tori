import SwiftUI
import WidgetKit

struct StartCameraControl: ControlWidget {
    var body: some ControlWidgetConfiguration {
        StaticControlConfiguration(kind: "StartCamera") {
            ControlWidgetButton(action: StartCameraIntent()) {
                Label("撮る", systemImage: "camera")
            }
        }
        .displayName("撮る")
    }
}
