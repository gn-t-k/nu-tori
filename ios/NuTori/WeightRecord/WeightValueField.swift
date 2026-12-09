import SwiftUI

struct WeightValueField: View {
    let shownText: String
    @Binding var text: String
    /// 欄にしているか。フォーカスは欄が出てから当てる（欄が無いうちに当てると、すぐ外れて欄が出ない）
    @Binding var showsField: Bool
    let typing: FocusState<Bool>.Binding
    let fieldLabel: String
    let shownLabel: String
    let shownValue: String?
    let beginTyping: () -> Void
    let textChanged: (_ previous: String, _ next: String) -> Void
    let endTyping: () -> Void

    var body: some View {
        if showsField {
            TextField("", text: $text)
                .keyboardType(.decimalPad)
                .font(.title2)
                .monospacedDigit()
                .multilineTextAlignment(.center)
                .focused(typing)
                .frame(minWidth: 88)
                .padding(12)
                .background(Color(.secondarySystemGroupedBackground), in: WeightControlShape())
                .overlay(WeightControlShape().stroke(Color.accentColor))
                .onChange(of: text) { previous, next in
                    textChanged(previous, next)
                }
                .accessibilityLabel(fieldLabel)
                .onAppear { typing.wrappedValue = true }
                .onChange(of: typing.wrappedValue) { _, focused in
                    if !focused {
                        showsField = false
                        endTyping()
                    }
                }
        } else {
            Button {
                beginTyping()
                showsField = true
            } label: {
                HStack(alignment: .firstTextBaseline, spacing: 4) {
                    Text(shownText)
                        .font(.title2)
                        .monospacedDigit()
                        .contentTransition(.numericText())
                    Text("kg")
                        .font(.body)
                        .foregroundStyle(.secondary)
                }
                .frame(minWidth: 88)
                .padding(12)
                .background(Color(.tertiarySystemFill), in: WeightControlShape())
            }
            .buttonStyle(.plain)
            .accessibilityLabel(shownLabel)
            .accessibilityValue(shownValue ?? "")
            .animation(.default, value: shownText)
        }
    }
}
