import Foundation
import NuToriCore
import SwiftUI
import UIKit

struct MealScreen: View {
    let card: MealCard
    let sentText: SentText?
    let rejectedLines: [RejectedLine]
    let now: () -> Date
    let capture: (ClientUsageEvent) async -> Void
    let actions: MealActions
    let performEdit: (UserEdit) async -> Void
    let returnToTimeline: () -> Void
    let openPaywall: () -> Void

    var body: some View {
        List {
            if !card.meal.photoIds.isEmpty {
                Section {
                    photos
                        .listRowInsets(EdgeInsets())
                }
            } else if let sentText {
                Section {
                    Text(sentText.body)
                        .font(.body)
                        .accessibilityIdentifier("meal-sent-text")
                }
            }
            Section {
                VStack(alignment: .leading, spacing: 4) {
                    eatenTimePicker
                    RejectedMealLinesText(lines: screenList.belowEatenAt)
                }
            }
            Section {
                totals
            }
            dishList
                .onChange(of: card.contents.dishes.count) { _, _ in
                    confirmsLastDishDeletion = false
                }
            if card.dishListNote == .awaitingSubscription {
                Section {
                    Button(SubscriptionNotice.subscriptionButtonTitle, action: openPaywall)
                        .accessibilityIdentifier("meal-open-paywall")
                }
            }
            addDishSection
            if card.contents.showsNutrientCitation {
                Section {
                    NavigationLink("栄養の出典") {
                        NutrientCitationScreen(capture: capture)
                    }
                    .accessibilityIdentifier("nutrient-citation")
                }
            }
            deletionSection
        }
        .navigationTitle("食事")
        .navigationBarTitleDisplayMode(.inline)
        .modifier(
            MealPhotosLoading(
                photoIds: card.meal.photoIds, state: card.state, images: $images,
                loadPhoto: { photoId in await actions.loadPhoto(card.meal.id, photoId) })
        )
        .onAppear {
            Task { await capture(.screen(.meal)) }
        }
    }

    init(
        card: MealCard,
        now: @escaping () -> Date,
        capture: @escaping (ClientUsageEvent) async -> Void,
        actions: MealActions,
        performEdit: @escaping (UserEdit) async -> Void,
        returnToTimeline: @escaping () -> Void,
        openPaywall: @escaping () -> Void,
        rejectedLines: [RejectedLine],
        confirmsDeletion: Bool,
        confirmsLastDishDeletion: Bool,
        addingDish: Bool,
        sentText: SentText?
    ) {
        self.card = card
        self.sentText = sentText
        self.rejectedLines = rejectedLines
        self.now = now
        self.capture = capture
        self.actions = actions
        self.performEdit = performEdit
        self.returnToTimeline = returnToTimeline
        self.openPaywall = openPaywall
        _confirmsDeletion = State(initialValue: confirmsDeletion)
        _confirmsLastDishDeletion = State(initialValue: confirmsLastDishDeletion)
        _addingDish = State(initialValue: addingDish)
        _eatenAt = State(initialValue: card.meal.eatenAt)
    }

    @State private var confirmsDeletion: Bool
    @State private var confirmsLastDishDeletion: Bool
    @State private var addingDish: Bool
    @State private var newDishName = ""
    @FocusState private var focusesNewDishName: Bool
    @State private var eatenAt: Date
    @State private var images: [UUID: UIImage] = [:]

    private var offer: MealEditOffer {
        MealEditOffer(card: card)
    }

    private var screenList: MealScreenList {
        MealScreenList(card: card, rejectedLines: rejectedLines)
    }

    private func deleteMealAndReturn() {
        Self.deleteMealAndReturn(
            card, now: now, returnToTimeline: returnToTimeline, performEdit: performEdit)
    }

    private var deletionSection: some View {
        Section {
            Button("食事を削除", role: .destructive) {
                confirmsDeletion = true
            }
            .accessibilityIdentifier("meal-delete")
            .confirmationDialog(
                "この食事と料理がすべて削除されます。ヘルスケアに書き出した分も削除します。",
                isPresented: $confirmsDeletion, titleVisibility: .visible
            ) {
                Button("食事を削除", role: .destructive, action: deleteMealAndReturn)
                Button("キャンセル", role: .cancel) {}
            }
        }
    }

    private var eatenTimePicker: some View {
        DatePicker(
            selection: $eatenAt, in: ...max(now(), card.meal.eatenAt),
            displayedComponents: [.date, .hourAndMinute]
        ) {
            Text("時刻")
            if card.meal.entry.isPhoto {
                Text("撮った時刻")
            }
        }
        // DESIGN.md の色（その場で直せる値は Primary）に従わないのは、compact には押す前の文字の色を変える口が無く、Primary にするには標準の見た目と動き（カレンダーのアプリと同じ）を捨てて自前のボタンに替えることになるため
        .datePickerStyle(.compact)
        .environment(\.timeZone, card.meal.eatenTimeZone)
        .accessibilityIdentifier("meal-time")
        .onChange(of: eatenAt) { _, chosen in
            guard chosen != card.meal.eatenAt else { return }
            Task { await performEdit(.correctMealTime(card, eatenAt: chosen)) }
        }
        .onChange(of: card.meal.eatenAt) { _, synced in
            eatenAt = synced
        }
    }

    private var photos: some View {
        TabView {
            ForEach(card.meal.photoIds, id: \.self) { photoId in
                Color(.tertiarySystemFill)
                    .overlay {
                        if let image = images[photoId] {
                            Image(uiImage: image)
                                .resizable()
                                .scaledToFit()
                        } else {
                            ProgressView()
                        }
                    }
                    .accessibilityHidden(true)
            }
        }
        .tabViewStyle(.page(indexDisplayMode: card.meal.photoIds.count > 1 ? .always : .never))
        .indexViewStyle(.page(backgroundDisplayMode: .always))
        .aspectRatio(4 / 3, contentMode: .fit)
    }

    private var totals: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack(alignment: .firstTextBaseline, spacing: 4) {
                Text(kilocalories.number)
                    .font(.title2)
                    .fontWeight(.semibold)
                    .monospacedDigit()
                    .contentTransition(.numericText())
                Text(kilocalories.unit)
                    .font(.subheadline)
                    .foregroundStyle(.secondary)
            }
            if case .estimated(let mealTotals) = card.nutrition {
                HStack(spacing: 8) {
                    ForEach(PFC.allCases, id: \.self) { pfc in
                        HStack(spacing: 4) {
                            pfc.key
                            Text(
                                "\(pfc.letter) \(NutritionText.amount(mealTotals[pfc.nutrient], of: pfc.nutrient))"
                            )
                            .monospacedDigit()
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
                    }
                }
                .font(.footnote)
                if let line = card.contents.nutrientSourceLine {
                    Text(NutritionText.sourceLine(line))
                        .font(.footnote)
                        .foregroundStyle(.secondary)
                }
            }
        }
        .padding(.vertical, 4)
        .accessibilityElement(children: .combine)
        .accessibilityIdentifier("meal-totals")
    }

    private var kilocalories: (number: String, unit: String) {
        switch card.nutrition {
        case .pending:
            ("—", "kcal")
        case .noFood:
            (NutritionText.number(.exactly(0), of: .energyKcal), "kcal")
        case .estimated(let totals):
            (
                NutritionText.number(totals[.energyKcal], of: .energyKcal),
                NutritionText.unit(totals[.energyKcal], of: .energyKcal)
            )
        }
    }

    @ViewBuilder private var dishList: some View {
        let note = card.dishListNote
        let items = screenList.dishes
        if note != nil || !items.isEmpty {
            Section {
                if let note {
                    dishListNote(note)
                }
                ForEach(items, id: \.rowId) { item in
                    switch item {
                    case .record(let contents, let below):
                        NavigationLink(
                            value: TimelineNavigation.Route.dish(
                                mealId: card.meal.id, dishId: contents.dish.id)
                        ) {
                            dishRow(contents, rejected: below)
                        }
                        .accessibilityIdentifier("meal-dish")
                        .swipeActions(edge: .trailing) {
                            dishDeletionButton(contents)
                        }
                        // 左へ送って出るボタンには付けられないので、行に付け、行のそばに出す
                        .modifier(
                            LastDishDeletionConfirmation(
                                isPresented: lastDishDeletionPresented(contents),
                                deleteMeal: deleteMealAndReturn))
                    case .rejected(let line):
                        RejectedMealLinesText(lines: [line])
                    }
                }
            }
        }
    }

    @ViewBuilder private func dishListNote(_ note: MealCard.DishListNote) -> some View {
        switch note {
        case .estimating:
            HStack(spacing: 8) {
                ProgressView()
                Text(note.title)
                    .foregroundStyle(.secondary)
            }
        case .retrying:
            VStack(spacing: 12) {
                HStack(spacing: 8) {
                    ProgressView()
                    Text(note.title)
                        .foregroundStyle(.secondary)
                }
                retryButton
                    .disabled(true)
            }
            .frame(maxWidth: .infinity)
            .padding(.vertical, 12)
        case .failedRetryable:
            VStack(spacing: 12) {
                dishListNoteText(note)
                retryButton
                RejectedMealLinesText(lines: screenList.belowEstimationRetry)
            }
            .multilineTextAlignment(.center)
            .frame(maxWidth: .infinity)
            .padding(.vertical, 12)
        case .deferredToNextDay, .awaitingSubscription, .noDishes, .failed:
            dishListNoteText(note)
                .multilineTextAlignment(.center)
                .frame(maxWidth: .infinity)
                .padding(.vertical, 12)
        }
    }

    private func dishListNoteText(_ note: MealCard.DishListNote) -> some View {
        VStack(spacing: 6) {
            Text(note.title)
                .fontWeight(.semibold)
            ForEach([note.detail, note.addDishHint].compactMap(\.self), id: \.self) { line in
                Text(line)
                    .font(.footnote)
                    .foregroundStyle(.secondary)
            }
        }
        .accessibilityElement(children: .combine)
    }

    private var retryButton: some View {
        Button("推定をやり直す") {
            Task { await performEdit(.retryMealEstimation(card)) }
        }
        .buttonStyle(.bordered)
        .accessibilityIdentifier("meal-retry-estimation")
    }

    @ViewBuilder private func dishDeletionButton(_ contents: DishContents) -> some View {
        switch offer.rowDeletion(of: contents.dish.id) {
        case .hidden:
            EmptyView()
        case .dish:
            Button(role: .destructive) {
                Task { await performEdit(.deleteDish(contents.dish)) }
            } label: {
                Label("削除", systemImage: "trash")
            }
        case .mealAfterConfirmation:
            // 破壊的な役割のボタンは、押すと行を消す動きをする。確かめて料理を残すこともあるので、役割を付けず色だけ付ける
            Button {
                confirmsLastDishDeletion = true
            } label: {
                Label("削除", systemImage: "trash")
            }
            .tint(.red)
        }
    }

    private func lastDishDeletionPresented(_ contents: DishContents) -> Binding<Bool> {
        switch offer.rowDeletion(of: contents.dish.id) {
        case .mealAfterConfirmation: $confirmsLastDishDeletion
        case .hidden, .dish: .constant(false)
        }
    }

    private var addDishSection: some View {
        Section {
            if addingDish {
                TextField("料理の名前", text: $newDishName)
                    // 改行のキーの文字は iOS の決まった種類からしか選べず、仕様の「足す」は無い。いちばん近い「完了」にする
                    .submitLabel(.done)
                    .focused($focusesNewDishName)
                    .accessibilityIdentifier("meal-add-dish-name")
                    .onSubmit(finishAddingDish)
                    .onAppear {
                        focusesNewDishName = true
                    }
                    .dishNameLimit(typed: newDishName) { newDishName = $0 }
                    .onChange(of: focusesNewDishName) { _, focused in
                        if !focused {
                            finishAddingDish()
                        }
                    }
            } else {
                Button("料理を足す") {
                    addingDish = true
                }
                .disabled(offer.addDishWaitNote != nil)
                .accessibilityIdentifier("meal-add-dish")
            }
        } footer: {
            if let addDishWaitNote = offer.addDishWaitNote {
                Text(addDishWaitNote)
                    .accessibilityIdentifier("meal-add-dish-wait")
            }
        }
    }

    private func finishAddingDish() {
        guard addingDish else { return }
        addingDish = false
        let typed = newDishName
        newDishName = ""
        Task { await performEdit(.addDish(named: typed, to: card)) }
    }

    private func dishRow(_ contents: DishContents, rejected: [RejectedMealLine]) -> some View {
        let row = contents.row
        let name = Text(contents.dish.name)
            .fontWeight(.semibold)
        let quantity = Text(row.quantity)
            .monospacedDigit()
        let dishKilocalories = Text(row.kilocalories)
            .font(.subheadline)
            .foregroundStyle(.secondary)
            .monospacedDigit()
        return VStack(alignment: .leading, spacing: 4) {
            ViewThatFits(in: .horizontal) {
                HStack(alignment: .firstTextBaseline, spacing: 8) {
                    name.fixedSize()
                    quantity.fixedSize()
                    if row.showsEstimateBadge {
                        OutlinedBadge.estimate.fixedSize()
                    }
                    Spacer(minLength: 0)
                    dishKilocalories.fixedSize()
                }
                ItemWrappingLayout(spacing: 8, lineSpacing: 2) {
                    name
                    quantity
                    if row.showsEstimateBadge {
                        OutlinedBadge.estimate
                    }
                    dishKilocalories
                }
            }
            if let note = row.note {
                DishProgressNoteText(note: note)
            }
            RejectedMealLinesText(lines: rejected)
        }
        .accessibilityElement(children: .combine)
    }
}

extension MealScreen {
    static func deleteMealAndReturn(
        _ card: MealCard, now: () -> Date, returnToTimeline: () -> Void,
        performEdit: @escaping (UserEdit) async -> Void
    ) {
        let deletedAt = now()
        returnToTimeline()
        Task { await performEdit(.deleteMeal(card, deletedAt: deletedAt)) }
    }
}
