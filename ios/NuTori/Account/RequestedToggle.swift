import NuToriCore
import SwiftUI

struct RequestedToggle: View {
    let title: LocalizedStringKey
    let isOn: Bool
    let requested: RequestedValue<Bool>
    let request: @MainActor (Bool) async -> Void

    var body: some View {
        Toggle(title, isOn: shown)
    }

    private var shown: Binding<Bool> {
        Binding(
            get: { requested.latest ?? isOn },
            set: { requested.request($0, send: request) }
        )
    }
}
