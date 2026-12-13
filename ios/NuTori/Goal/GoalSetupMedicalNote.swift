import SwiftUI

// 審査の 5.1.1(ix) と 1.4.1 を避けるため、目標を決めるページに医療の一文と出し方のリンクを添える（仕様 #613）
struct GoalSetupMedicalNote: View {
    let isDeciding: Bool

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(Self.medicalNote)
                .font(.footnote)
                .foregroundStyle(.secondary)
                .fixedSize(horizontal: false, vertical: true)
                .accessibilityIdentifier("goal-setup-medical-note")
            DailyGuideExplanationLink()
            DailyGuideCitationLink()
        }
        .dimmedWhileDeciding(isDeciding)
    }

    // swiftlint:disable:next ui_forbidden_words - アプリでなく医師への相談を勧める文
    static let medicalNote = "医療の助言ではありません。持病のある方は、医師に相談してください。"
}
