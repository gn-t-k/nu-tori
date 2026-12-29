import NuToriCore
import SwiftUI

struct MissingMealQuestionCard: View {
    let question: MissingMealQuestion
    let answer: (MissingMealQuestion.Answer) async -> Void

    var body: some View {
        Group {
            if let answeredTitle = question.answeredTitle, let answeredText = question.answeredText,
                !isChanging
            {
                answered(title: answeredTitle, text: answeredText)
                    .transition(.opacity)
            } else {
                asked
                    .transition(.opacity)
            }
        }
        .padding()
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(
            Color(.secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: 12)
        )
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("missing-meal-question")
    }

    @State private var isChanging = false
    @State private var isSending = false
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize

    private var asked: some View {
        VStack(alignment: .leading, spacing: 12) {
            texts(title: question.title, text: question.reasonText)
                .accessibilityIdentifier("missing-meal-question-title")
            ViewThatFits(in: .horizontal) {
                HStack(spacing: 12) { choices }
                VStack(spacing: 12) { choices }
            }
        }
    }

    private var choices: some View {
        ForEach(MissingMealQuestion.Answer.allCases, id: \.self) { choice in
            Button {
                send(choice)
            } label: {
                Text(choice.label)
                    .font(.subheadline)
                    .multilineTextAlignment(.center)
                    .frame(maxWidth: .infinity, minHeight: 32)
            }
            .buttonStyle(.bordered)
            .buttonBorderShape(.roundedRectangle)
            .accessibilityIdentifier("missing-meal-question-choice")
        }
    }

    private func answered(title: String, text: String) -> some View {
        answeredLayout {
            texts(title: title, text: text)
                .frame(maxWidth: .infinity, alignment: .leading)
                .accessibilityIdentifier("missing-meal-question-answered")
            changeButton
        }
    }

    private var answeredLayout: AnyLayout {
        dynamicTypeSize.isAccessibilitySize
            ? AnyLayout(VStackLayout(alignment: .leading, spacing: 0))
            : AnyLayout(HStackLayout(spacing: 12))
    }

    private var changeButton: some View {
        Button {
            withAnimation(TimelineMotion.animation) { isChanging = true }
        } label: {
            Text("変える")
                .font(.subheadline.weight(.semibold))
                .fixedSize()
                .frame(minHeight: 44)
                .contentShape(Rectangle())
        }
        .accessibilityIdentifier("missing-meal-question-change")
    }

    private func texts(title: String, text: String) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(title)
                .font(.subheadline.weight(.semibold))
            Text(text)
                .font(.footnote)
                .foregroundStyle(.secondary)
                .monospacedDigit()
        }
        .fixedSize(horizontal: false, vertical: true)
        .accessibilityElement(children: .combine)
    }

    private func send(_ chosen: MissingMealQuestion.Answer) {
        guard !isSending else { return }
        isSending = true
        Task {
            await answer(chosen)
            withAnimation(TimelineMotion.animation) { isChanging = false }
            isSending = false
        }
    }
}
