import NuToriCore
import SwiftUI

struct MealFeedbackView: View {
    let feedback: MealFeedbackItem
    let answer: (MealFeedbackAnswer) async -> Void
    let writeInterest: () -> Void
    let openAccount: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            AiMessageText(
                text: feedback.body, shownCount: nil, isMenuEnabled: true,
                identifier: "meal-feedback"
            )
            .aiMessageWidth()
            switch feedback.prompt {
            case .question:
                question
                    .transition(.opacity)
            case .answered(let shows):
                answered(shows: shows)
                    .transition(.opacity)
            case nil:
                EmptyView()
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    @State private var isAnswering = false

    private var question: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("食事のあとに、どんなことを知りたいですか？")
                .font(.subheadline)
                .fixedSize(horizontal: false, vertical: true)
            interestButton("どれくらい食べていいか", identifier: "meal-feedback-answer-energy") {
                send(.interest(.energy))
            }
            interestButton("たんぱく質・脂質・炭水化物のバランス", identifier: "meal-feedback-answer-balance") {
                send(.interest(.balance))
            }
            interestButton(
                "体調や腸活、ビタミンなど細かい栄養", identifier: "meal-feedback-answer-micronutrients"
            ) {
                send(.interest(.micronutrients))
            }
            interestButton(
                "自分で書く", identifier: "meal-feedback-answer-write", action: writeInterest)
            nothingButton
        }
        .padding()
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(
            Color(.secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: 12)
        )
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("meal-feedback-question")
    }

    private func interestButton(
        _ title: String, identifier: String, action: @escaping () -> Void
    ) -> some View {
        Button(action: action) {
            choiceLabel(title)
        }
        .buttonStyle(.bordered)
        .buttonBorderShape(.roundedRectangle)
        .controlSize(.large)
        .accessibilityIdentifier(identifier)
    }

    private var nothingButton: some View {
        Button {
            send(.nothing)
        } label: {
            choiceLabel("何も出さない")
                .frame(minHeight: 44)
                .contentShape(Rectangle())
        }
        .accessibilityIdentifier("meal-feedback-answer-nothing")
    }

    private func choiceLabel(_ title: String) -> some View {
        Text(title)
            .font(.subheadline)
            .multilineTextAlignment(.center)
            .fixedSize(horizontal: false, vertical: true)
            .frame(maxWidth: .infinity)
    }

    private func send(_ chosen: MealFeedbackAnswer) {
        guard !isAnswering else { return }
        isAnswering = true
        Task {
            await answer(chosen)
            isAnswering = false
        }
    }

    private func answered(shows: Bool) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(
                shows
                    ? "知りたいことに合わせて出します。「短めがいい」「詳しく知りたい」なども、いつでも話しかけてください。"
                    : "これからは、食事のあとのフィードバックを出しません。アカウント画面でいつでも変えられます。"
            )
            .foregroundStyle(.secondary)
            .fixedSize(horizontal: false, vertical: true)
            .accessibilityIdentifier("meal-feedback-answered")
            Button(action: openAccount) {
                Text("アカウントを開く")
                    .fontWeight(.semibold)
                    .frame(minHeight: 44)
                    .contentShape(Rectangle())
            }
            .accessibilityIdentifier("meal-feedback-open-account")
        }
        .font(.subheadline)
    }
}
