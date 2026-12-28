import NuToriCore
import SwiftUI

struct AmountQuestionView: View {
    let item: AmountQuestionItem
    let answer: (_ grams: Double) async -> Void
    let forget: (PersonalNote) async -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            if let answeredText = item.answeredText, !asksAgain {
                answered(answeredText)
                    .transition(.opacity)
            } else if let currentAmountText = item.currentAmountText {
                question(currentAmountText)
                    .transition(.opacity)
            }
            if let note = item.rememberedNote {
                remembered(note)
                    .transition(.opacity)
            }
        }
        .padding([.horizontal, .bottom])
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("amount-question")
    }

    @State private var isChanging = false
    @State private var isTyping = false
    @State private var typedText = ""
    @State private var isSending = false
    @FocusState private var isFieldFocused: Bool
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize

    private var asksAgain: Bool { isChanging && item.offersChange }

    private func question(_ currentAmountText: String) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            VStack(alignment: .leading, spacing: 2) {
                Text(item.title)
                    .font(.subheadline)
                Text(currentAmountText)
                    .font(.footnote)
                    .foregroundStyle(.secondary)
                    .monospacedDigit()
            }
            .fixedSize(horizontal: false, vertical: true)
            .accessibilityElement(children: .combine)
            .accessibilityIdentifier("amount-question-title")
            ViewThatFits(in: .horizontal) {
                HStack(spacing: 12) { choices }
                VStack(spacing: 12) { choices }
            }
            if isTyping {
                numberEntry
                    .transition(.opacity)
            } else {
                textButton("数字で入れる", identifier: "amount-question-type") {
                    withAnimation(TimelineMotion.animation) { isTyping = true }
                }
                .transition(.opacity)
            }
        }
    }

    private var choices: some View {
        ForEach(item.question.choices, id: \.self) { choice in
            Button {
                send(choice.grams)
            } label: {
                VStack(spacing: 2) {
                    Text(choice.label)
                        .font(.subheadline)
                    Text(NutritionText.quantity(choice.grams, unit: "g"))
                        .font(.caption)
                        .monospacedDigit()
                }
                .multilineTextAlignment(.center)
                .frame(maxWidth: .infinity, minHeight: 44)
            }
            .buttonStyle(.bordered)
            .buttonBorderShape(.roundedRectangle)
            .accessibilityIdentifier("amount-question-choice")
        }
    }

    private var numberEntry: some View {
        numberEntryLayout {
            HStack(alignment: .firstTextBaseline, spacing: 8) {
                TextField("", text: $typedText)
                    .keyboardType(.decimalPad)
                    .multilineTextAlignment(.trailing)
                    .monospacedDigit()
                    .foregroundStyle(Color.accentColor)
                    .focused($isFieldFocused)
                    .onAppear { isFieldFocused = true }
                    .accessibilityLabel("\(item.question.subject)の量")
                    .accessibilityIdentifier("amount-question-grams")
                Text("g")
                    .foregroundStyle(.secondary)
            }
            .padding(12)
            .background(
                Color(.secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: 10))
            Button {
                guard let typedGrams else { return }
                send(typedGrams)
            } label: {
                Text("記録")
                    .frame(minHeight: 32)
            }
            .buttonStyle(.borderedProminent)
            .disabled(typedGrams == nil)
            .accessibilityIdentifier("amount-question-record")
        }
    }

    private var numberEntryLayout: AnyLayout {
        dynamicTypeSize.isAccessibilitySize
            ? AnyLayout(VStackLayout(alignment: .leading, spacing: 12))
            : AnyLayout(HStackLayout(spacing: 12))
    }

    private var typedGrams: Double? { item.acceptedGrams(typed: typedText) }

    private func answered(_ text: String) -> some View {
        line(text, identifier: "amount-question-answered") {
            if item.offersChange {
                textButton("変える", identifier: "amount-question-change") {
                    withAnimation(TimelineMotion.animation) { isChanging = true }
                }
            }
        }
    }

    private func remembered(_ note: PersonalNote) -> some View {
        line("覚えました：\(note.body)", identifier: "amount-question-remembered") {
            textButton("元に戻す", identifier: "amount-question-undo") {
                Task { await forget(note) }
            }
        }
    }

    private func line(
        _ text: String, identifier: String, @ViewBuilder action: () -> some View
    ) -> some View {
        ItemWrappingLayout(spacing: 16, lineSpacing: 0) {
            Text(text)
                .font(.subheadline)
                .monospacedDigit()
                .fixedSize(horizontal: false, vertical: true)
                .frame(minHeight: 44)
                .accessibilityIdentifier(identifier)
            action()
        }
    }

    private func textButton(
        _ title: String, identifier: String, action: @escaping () -> Void
    ) -> some View {
        Button(action: action) {
            Text(title)
                .font(.subheadline)
                .fontWeight(.semibold)
                .frame(minHeight: 44)
                .contentShape(Rectangle())
        }
        .accessibilityIdentifier(identifier)
    }

    private func send(_ grams: Double) {
        guard !isSending else { return }
        isSending = true
        Task {
            await answer(grams)
            withAnimation(TimelineMotion.animation) {
                isChanging = false
                isTyping = false
            }
            typedText = ""
            isSending = false
        }
    }
}
