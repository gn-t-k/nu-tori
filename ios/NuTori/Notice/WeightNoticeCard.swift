import NuToriCore
import SwiftUI

struct WeightNoticeCard: View {
    let card: NoticeCard
    let records: [WeightRecord]
    let today: CalendarDay
    let now: () -> Date
    let timeZone: () -> TimeZone
    let capture: (ClientUsageEvent) async -> Void
    let onRecord: (WeightEntry.Write) -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            VStack(alignment: .leading, spacing: 4) {
                Text(title)
                    .font(.subheadline.weight(.semibold))
                Text(card.body)
                    .font(.footnote)
                    .foregroundStyle(.secondary)
                    .monospacedDigit()
                    .fixedSize(horizontal: false, vertical: true)
            }
            switch card.form {
            case .awaitingAnswer:
                NoticeWeightEntry(
                    records: records, today: today, now: now, timeZone: timeZone, capture: capture,
                    onRecord: onRecord
                )
                .id(WeightEntry(weightRecords: records, today: today).initialValue)
            case .unansweredPastDay:
                EmptyView()
            }
        }
        .padding()
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(
            Color(.secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: 12)
        )
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("weight-notice")
    }

    private var title: String {
        switch card.form {
        case .awaitingAnswer: "今日の体重"
        case .unansweredPastDay(let targetDay): "\(TimelineDayText.label(for: targetDay))の体重"
        }
    }
}

private struct NoticeWeightEntry: View {
    var body: some View {
        VStack(alignment: .trailing, spacing: 12) {
            WeightEntryControls(
                entry: entry,
                draft: $draft,
                observation: $observation,
                typing: $typing,
                startsTyping: false
            )
            .frame(maxWidth: .infinity)
            Button("記録", action: record)
                .buttonStyle(.borderedProminent)
                .disabled(!canRecord)
                .accessibilityIdentifier("weight-notice-record")
        }
    }

    @State private var draft: WeightDraft
    @State private var entry: WeightEntry
    @State private var observation: WeightEntryObservation
    @FocusState private var typing: Bool
    private let now: () -> Date
    private let timeZone: () -> TimeZone
    private let capture: (ClientUsageEvent) async -> Void
    private let onRecord: (WeightEntry.Write) -> Void

    init(
        records: [WeightRecord],
        today: CalendarDay,
        now: @escaping () -> Date,
        timeZone: @escaping () -> TimeZone,
        capture: @escaping (ClientUsageEvent) async -> Void,
        onRecord: @escaping (WeightEntry.Write) -> Void
    ) {
        let entry = WeightEntry(weightRecords: records, today: today)
        self.now = now
        self.timeZone = timeZone
        self.capture = capture
        self.onRecord = onRecord
        _entry = State(initialValue: entry)
        _draft = State(initialValue: WeightDraft(entry))
        _observation = State(initialValue: .inNotice(shownAt: now()))
    }

    private var canRecord: Bool {
        guard let kilograms = draft.kilograms else { return false }
        return entry.canRecord(kilograms)
    }

    private func record() {
        guard let kilograms = draft.kilograms else { return }
        typing = false
        let recordedAt = now()
        let event = observation.recordedEvent(at: recordedAt)
        onRecord(entry.write(recording: kilograms, at: recordedAt, in: timeZone()))
        Task { await capture(event) }
    }
}
