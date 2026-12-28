import SwiftUI

struct RetryMealEstimationOffer: View {
    let notBefore: Date?
    let now: () -> Date
    let retry: () -> Void

    @State private var passed: Date?

    var body: some View {
        VStack(spacing: 8) {
            RetryMealEstimationButton(isDisabled: isWaiting, retry: retry)
            if isWaiting {
                Text("少し時間をおいてもう一度お試しください。")
                    .font(.footnote)
                    .foregroundStyle(.secondary)
                    .accessibilityIdentifier("meal-retry-estimation-wait")
            }
        }
        .task(id: notBefore) {
            guard let notBefore, isWaiting else { return }
            do {
                try await Task.sleep(for: .seconds(notBefore.timeIntervalSince(now())))
            } catch {
                return
            }
            passed = notBefore
        }
    }

    private var isWaiting: Bool {
        guard let notBefore, passed != notBefore else { return false }
        return now() < notBefore
    }
}

struct RetryMealEstimationButton: View {
    let isDisabled: Bool
    let retry: () -> Void

    var body: some View {
        Button("推定をやり直す", action: retry)
            .buttonStyle(.bordered)
            .disabled(isDisabled)
            .accessibilityIdentifier("meal-retry-estimation")
    }
}
