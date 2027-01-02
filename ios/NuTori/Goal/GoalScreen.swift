import NuToriAPI
import NuToriCore
import SwiftUI

struct GoalScreen: View {
    let overview: GoalOverview?
    let entry: ClientUsageEvent.GoalScreenEntry
    let goalSetupFlow: GoalSetupNoticeCard.Flow
    let ease: GoalEaseInteraction
    let timeZone: () -> TimeZone
    let recapTitle: (CalendarDay) -> String?
    let capture: (ClientUsageEvent) async -> Void
    let openGoalSetup: (GoalSetupObservation.Entry) -> Void
    let openWeeklyReview: (CalendarDay) -> Void
    let openWeightScreen: () -> Void

    var body: some View {
        Group {
            if let overview {
                content(overview)
            } else {
                Color(.systemGroupedBackground)
                    .onAppear { dismiss() }
            }
        }
        .navigationTitle("目標")
        .navigationBarTitleDisplayMode(.inline)
        .background(Color(.systemGroupedBackground))
        .task {
            guard !hasCapturedOpening, let overview,
                let status = ClientUsageEvent.GoalScreenStatus(overview.status)
            else { return }
            hasCapturedOpening = true
            await capture(.goalScreenOpened(entry: entry, status: status))
        }
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("goal-screen")
    }

    @State private var hasCapturedOpening = false
    @Environment(\.dismiss) private var dismiss
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    private func content(_ overview: GoalOverview) -> some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 12) {
                currentGoal(overview)
                if let goal = overview.status.goal {
                    GoalScreenCard(title: overview.weightChart.title) {
                        if let progress = overview.weightChart.progress {
                            weightProgress(progress)
                        }
                        GoalWeightChartView(chart: overview.weightChart, goal: goal)
                    } footer: {
                        weightRecordRow
                    }
                    .accessibilityIdentifier("goal-weight-chart")
                }
                if let dailyGuide = overview.currentDailyGuide {
                    dailyGuideCard(
                        dailyGuide, since: overview.currentDailyGuideSince,
                        note: overview.currentDailyGuideNote,
                        energyChart: overview.energyChart)
                }
                if let recapTitle = recapTitle(overview.recapWeekMonday) {
                    weeklyReviewRow(recapTitle, monday: overview.recapWeekMonday)
                }
                if !overview.pastGoals.isEmpty {
                    pastGoals(overview.pastGoals)
                }
            }
            .padding()
            .animation(reduceMotion ? nil : .default, value: goalSetupFlow.expandedPage)
            .animation(reduceMotion ? nil : .default, value: ease.stage)
            .animation(reduceMotion ? nil : .default, value: overview.card)
            .onChange(of: overview.ease) { _, easing in
                if easing != .offered { ease.close() }
            }
        }
    }

    @ViewBuilder private func currentGoal(_ overview: GoalOverview) -> some View {
        if case .expanded(let content, let actions) = goalSetupFlow {
            VStack(alignment: .leading, spacing: 8) {
                GoalSetupFlowCard(content: content, actions: actions, timeZone: timeZone)
                Text(overview.card.continuingNote)
                    .font(.footnote)
                    .foregroundStyle(.secondary)
                    .monospacedDigit()
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(.horizontal)
                    .accessibilityIdentifier("goal-switch-continuing-note")
            }
            .transition(.opacity)
        } else if overview.ease == .offered, ease.stage != .closed {
            GoalEaseCard(ease: ease)
                .transition(.opacity)
        } else {
            GoalOverviewCardView(card: overview.card, easing: overview.ease, ease: ease) { action in
                openGoalSetup(Self.setupEntry(of: action))
            }
            .transition(.opacity)
        }
    }

    private static func setupEntry(of action: GoalOverview.Card.Action)
        -> GoalSetupObservation.Entry
    {
        switch action {
        case .switchGoal: .switchGoal
        case .chooseNextGoal: .chooseNextGoal
        case .setNextGoal: .setNextGoal
        }
    }

    private func weightProgress(_ progress: GoalOverview.WeightChart.Progress) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            if let remainingKilograms = progress.remainingKilograms {
                ViewThatFits(in: .horizontal) {
                    HStack(alignment: .firstTextBaseline) {
                        remainingKilogramsText(remainingKilograms)
                        Spacer(minLength: 8)
                        remainingDaysText(progress.remainingDays)
                    }
                    VStack(alignment: .leading, spacing: 2) {
                        remainingKilogramsText(remainingKilograms)
                        remainingDaysText(progress.remainingDays)
                    }
                }
            } else {
                remainingDaysText(progress.remainingDays)
            }
            if let pace = progress.pace {
                Text(pace)
                    .font(.footnote)
                    .foregroundStyle(.secondary)
                    .monospacedDigit()
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
        .accessibilityElement(children: .combine)
        .accessibilityIdentifier("goal-weight-progress")
    }

    private var weightRecordRow: some View {
        VStack(spacing: 0) {
            Divider()
            Button(action: openWeightScreen) {
                WeightRecordLinkLabel()
                    .padding(.horizontal)
                    .frame(minHeight: 44)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityIdentifier("goal-weight-record-link")
        }
    }

    private func remainingKilogramsText(_ text: String) -> some View {
        Text(text)
            .font(.title2)
            .monospacedDigit()
    }

    private func remainingDaysText(_ text: String) -> some View {
        Text(text)
            .font(.footnote)
            .foregroundStyle(.secondary)
            .monospacedDigit()
    }

    private func dailyGuideCard(
        _ dailyGuide: DailyGuidePlan, since: String?, note: String?,
        energyChart: GoalOverview.EnergyChart?
    ) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            ViewThatFits(in: .horizontal) {
                HStack(alignment: .firstTextBaseline) {
                    dailyGuideHeading
                    Spacer(minLength: 8)
                    dailyGuideSince(since)
                }
                VStack(alignment: .leading, spacing: 2) {
                    dailyGuideHeading
                    dailyGuideSince(since)
                }
            }
            // 下に並べる推定消費カロリーより目立たせ、この画面の調整の主役にするため、Title（28）の semibold にする（#744 の解決コメント）
            Text(NutritionText.kilocalories(dailyGuide.energyKilocalories))
                .font(.title.weight(.semibold))
                .monospacedDigit()
            ViewThatFits(in: .horizontal) {
                HStack(spacing: 14) { pfcGuides(dailyGuide) }
                VStack(alignment: .leading, spacing: 4) { pfcGuides(dailyGuide) }
            }
            .font(.footnote)
            .foregroundStyle(.secondary)
            .monospacedDigit()
            if let note {
                Text(note)
                    .font(.footnote)
                    .foregroundStyle(.secondary)
                    .fixedSize(horizontal: false, vertical: true)
                    .accessibilityIdentifier("goal-daily-guide-note")
            }
            if let energyChart {
                GoalEnergyChartView(chart: energyChart)
                DailyGuideExplanationLink()
            }
            // 1日の目安と P・F・C を出すあいだは、グラフが無いときも出典の入口を出す（審査の 1.4.1。#900）
            DailyGuideCitationLink()
        }
        .padding()
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(
            Color(.secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: 12)
        )
        .accessibilityElement(children: .contain)
        .accessibilityIdentifier("goal-daily-guide")
    }

    private var dailyGuideHeading: some View {
        Text("今の1日の目安")
            .font(.headline)
    }

    @ViewBuilder private func dailyGuideSince(_ since: String?) -> some View {
        if let since {
            Text(since)
                .font(.footnote)
                .foregroundStyle(.secondary)
                .monospacedDigit()
        }
    }

    private func pfcGuides(_ dailyGuide: DailyGuidePlan) -> some View {
        ForEach(PFC.allCases, id: \.self) { pfc in
            HStack(alignment: .firstTextBaseline, spacing: 6) {
                pfc.key
                Text(
                    "\(pfc.letter) \(NutritionText.amount(.exactly(Double(pfc.grams(in: dailyGuide))), of: pfc.nutrient))"
                )
            }
        }
    }

    private func weeklyReviewRow(_ title: String, monday: CalendarDay) -> some View {
        Button {
            openWeeklyReview(monday)
        } label: {
            HStack(spacing: 12) {
                ViewThatFits(in: .horizontal) {
                    HStack(spacing: 12) {
                        weeklyReviewName
                        Spacer(minLength: 0)
                        weeklyReviewTitle(title)
                    }
                    VStack(alignment: .leading, spacing: 2) {
                        weeklyReviewName
                        weeklyReviewTitle(title)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(.vertical, 10)
                }
                Image(systemName: "chevron.right")
                    .font(.footnote.weight(.semibold))
                    .foregroundStyle(Color(.tertiaryLabel))
            }
            .padding(.horizontal)
            .frame(minHeight: 44)
            .background(
                Color(.secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: 10)
            )
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(.isButton)
        .accessibilityIdentifier("goal-weekly-review")
    }

    private var weeklyReviewName: some View {
        Text("週の振り返り")
            .foregroundStyle(Color.primary)
    }

    private func weeklyReviewTitle(_ title: String) -> some View {
        Text(title)
            .foregroundStyle(Color(.secondaryLabel))
            .monospacedDigit()
    }

    private func pastGoals(_ goals: [GoalOverview.PastGoal]) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("過去の目標")
                .font(.footnote)
                .foregroundStyle(.secondary)
                .padding(.horizontal)
            VStack(spacing: 0) {
                ForEach(Array(goals.enumerated()), id: \.element.goal.id) { index, past in
                    if index > 0 {
                        Divider()
                            .padding(.leading)
                    }
                    pastGoalPeriod(past)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .monospacedDigit()
                        .padding(.horizontal)
                        .padding(.vertical, 10)
                        .frame(minHeight: 44)
                        .accessibilityElement(children: .combine)
                }
            }
            .background(
                Color(.secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: 10)
            )
        }
    }

    private func pastGoalPeriod(_ past: GoalOverview.PastGoal) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(past.summary)
            if let weights = past.weightsText {
                Text(weights)
                    .font(.footnote)
                    .foregroundStyle(.secondary)
            }
        }
    }
}

extension GoalStatus {
    fileprivate var goal: Goal? {
        switch self {
        case .noGoal: nil
        case .inProgress(let goal), .achievedBeforeDeadline(let goal), .deadlineReached(let goal),
            .maintainingAfterDeadline(let goal, _):
            goal
        }
    }
}

private struct GoalScreenCard<Content: View, Footer: View>: View {
    let title: String
    @ViewBuilder let content: Content
    @ViewBuilder let footer: Footer

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            VStack(alignment: .leading, spacing: 8) {
                Text(title)
                    .font(.headline)
                content
            }
            .padding()
            footer
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(
            Color(.secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: 12)
        )
        .accessibilityElement(children: .contain)
    }
}
