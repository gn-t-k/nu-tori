import NuToriCore
import SwiftUI

struct MealFeedbackView: View {
    let feedback: MealFeedbackItem
    let answer: (_ showsMealFeedback: Bool) -> Void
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

    private var question: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("食事を記録するたびに、こうしたひとことを出しますか？")
                .font(.subheadline)
                .fixedSize(horizontal: false, vertical: true)
            HStack(spacing: 12) {
                answerButton("出さない", shows: false)
                answerButton("出す", shows: true)
            }
        }
        .padding()
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(
            Color(.secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: 12)
        )
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("meal-feedback-question")
    }

    private func answerButton(_ title: String, shows: Bool) -> some View {
        Button {
            answer(shows)
        } label: {
            Text(title)
                .frame(maxWidth: .infinity)
        }
        .buttonStyle(.bordered)
        .controlSize(.large)
        .accessibilityIdentifier(
            shows ? "meal-feedback-answer-show" : "meal-feedback-answer-hide")
    }

    private func answered(shows: Bool) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(
                shows
                    ? "これからも、食事のあとにフィードバックを出します。アカウント画面でいつでも変えられます。"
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
