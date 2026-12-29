import SwiftUI

struct RequestedToggle: View {
    let title: LocalizedStringKey
    let isOn: Bool
    @Binding var requested: Bool?
    let request: (Bool) async -> Void

    var body: some View {
        Toggle(title, isOn: shown)
            .disabled(requested != nil)
    }

    private var shown: Binding<Bool> {
        Binding(
            get: { requested ?? isOn },
            set: { value in
                requested = value
                Task {
                    await request(value)
                    requested = nil
                }
            }
        )
    }
}
